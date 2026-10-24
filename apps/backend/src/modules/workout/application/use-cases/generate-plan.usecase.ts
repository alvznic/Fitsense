import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma.service';
import { AiGeneratorService } from '../../infrastructure/services/ai-generator.service';

const VALID_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const DAY_ORDER: Record<string, number> = {
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
  sunday: 7,
};

@Injectable()
export class GeneratePlanUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiGeneratorService,
  ) {}

  async execute(userId: number): Promise<any> {
    // 1. Fetch user profile
    const customer = await this.prisma.customers.findFirst({
      where: { userid: userId },
    });

    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    const availableDays: string[] = Array.isArray(customer.availableDays) && customer.availableDays.length > 0
      ? customer.availableDays
      : ['Monday', 'Wednesday', 'Friday'];

    // 2. Determine current week bounds (Monday 00:00:00 to Sunday 23:59:59)
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0 is Sunday, 1 is Monday...
    const diffToMonday = (dayOfWeek === 0 ? -6 : 1) - dayOfWeek;
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() + diffToMonday);
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    const todayName = WEEKDAY_NAMES[now.getDay()]; // e.g. "Wednesday"
    const todayIndex = DAY_ORDER[todayName.toLowerCase()] ?? 3;

    // 3. Fetch existing workout plans and this week's completed sessions
    const [existingPlans, weekSessions] = await Promise.all([
      this.prisma.workoutPlan.findMany({
        where: { customerId: customer.id },
        include: { exercises: { orderBy: { order: 'asc' } } },
      }),
      this.prisma.workoutSession.findMany({
        where: {
          customerId: customer.id,
          completedAt: { gte: startOfWeek, lte: endOfWeek },
        },
        select: { workoutPlanId: true, completedAt: true },
      }),
    ]);

    // 4. Identify which days are locked:
    // Any day that has ALREADY PASSED this week (before today) OR has completed sessions is LOCKED.
    // Past workouts cannot be changed, deleted, or duplicated.
    const completedPlanIds = new Set<number>();
    const completedDays = new Set<string>();

    for (const s of weekSessions) {
      if (s.workoutPlanId) completedPlanIds.add(s.workoutPlanId);
      const sessionDay = WEEKDAY_NAMES[s.completedAt.getDay()].toLowerCase();
      completedDays.add(sessionDay);
    }

    const lockedPlans: typeof existingPlans = [];
    const lockedDays = new Set<string>();

    for (const plan of existingPlans) {
      const planDay = (plan.day || '').trim().toLowerCase();
      const planDayIdx = DAY_ORDER[planDay] ?? 8;
      
      const isPastDay = planDayIdx < todayIndex;
      const isCompleted = completedPlanIds.has(plan.id) || completedDays.has(planDay);

      // Lock plans for past days or completed days to protect history data integrity
      if (isPastDay || isCompleted) {
        if (!lockedDays.has(planDay)) {
          lockedPlans.push(plan);
          lockedDays.add(planDay);
        }
      }
    }

    // 5. Determine which days need generation:
    // Rescheduling is ONLY allowed on the remaining days (today and upcoming days).
    // Locked past days and already-completed days cannot be regenerated.
    let targetDaysToGenerate: string[] = [];

    if (lockedPlans.length === 0) {
      targetDaysToGenerate = availableDays;
    } else {
      targetDaysToGenerate = availableDays.filter((d) => {
        const norm = d.trim().toLowerCase();
        // If locked (past day or completed), do not regenerate
        if (lockedDays.has(norm)) return false;

        const idx = DAY_ORDER[norm] ?? 8;
        // Eligible only if it is today (not yet completed) or an upcoming day this week
        return idx >= todayIndex;
      });
    }

    // If all available days for the week are already locked (past/completed), return existing locked plans
    if (targetDaysToGenerate.length === 0 && lockedPlans.length > 0) {
      return lockedPlans.map((p) => ({
        ...p,
        programName: p.programName || customer.currentProgramName || 'Personalized AI Routine',
      })).sort((a, b) => {
        const idxA = DAY_ORDER[(a.day || '').toLowerCase()] ?? 8;
        const idxB = DAY_ORDER[(b.day || '').toLowerCase()] ?? 8;
        return idxA - idxB;
      });
    }

    // 6. Call Gemini AI with the updated profile specifically targeting the remaining days
    const profileForAi = {
      ...customer,
      availableDays: targetDaysToGenerate,
    };
    const { programName, routines } = await this.aiService.generateWorkoutPlan(profileForAi);

    // 7. Atomic transaction: delete uncompleted / obsolete plans and insert new routines
    const lockedPlanIds = new Set(lockedPlans.map((p) => p.id));
    const plansToDelete = existingPlans.filter((p) => !lockedPlanIds.has(p.id)).map((p) => p.id);

    const savedNewPlans = await this.prisma.$transaction(async (tx) => {
      if (plansToDelete.length > 0) {
        await tx.workoutPlan.deleteMany({
          where: { id: { in: plansToDelete } },
        });
      }

      if (programName) {
        await tx.customers.update({
          where: { id: customer.id },
          data: { currentProgramName: programName },
        });
      }

      const createdList = [];
      for (let i = 0; i < routines.length; i++) {
        const routine = routines[i];
        let assignedDay = routine.day?.trim();

        // Normalize valid weekday casing if matched
        const matchedWeekday = VALID_DAYS.find((d) => d.toLowerCase() === (assignedDay || '').toLowerCase());
        if (matchedWeekday) {
          assignedDay = matchedWeekday;
        }

        // Align to targetDaysToGenerate
        const isTarget = targetDaysToGenerate.some((d) => d.toLowerCase() === (assignedDay || '').toLowerCase());
        if (!matchedWeekday || (!isTarget && targetDaysToGenerate.length > 0)) {
          if (targetDaysToGenerate[i]) {
            assignedDay = targetDaysToGenerate[i];
          } else if (targetDaysToGenerate.length > 0) {
            assignedDay = targetDaysToGenerate[i % targetDaysToGenerate.length];
          }
        }

        const plan = await tx.workoutPlan.create({
          data: {
            customerId: customer.id,
            name: routine.name,
            programName: programName || customer.currentProgramName || 'Personalized AI Routine',
            description: routine.description,
            day: assignedDay || 'Monday',
            exercises: {
              create: (routine.exercises || []).map((ex: any, index: number) => ({
                name: ex.name,
                sets: ex.sets,
                reps: ex.reps,
                durationSecs: ex.durationSecs,
                restSecs: ex.restSecs,
                order: index + 1,
                notes: ex.notes,
                targetWeight: ex.targetWeight,
              })),
            },
          },
          include: { exercises: { orderBy: { order: 'asc' } } },
        });
        createdList.push(plan);
      }
      return createdList;
    });

    // 8. Combine locked plans and new plans, strictly deduplicated by weekday name
    const seenDays = new Set<string>();
    const deduplicatedPlans: typeof existingPlans = [];
    for (const plan of [...lockedPlans, ...savedNewPlans]) {
      const dayKey = (plan.day || '').trim().toLowerCase();
      if (!seenDays.has(dayKey)) {
        seenDays.add(dayKey);
        deduplicatedPlans.push({
          ...plan,
          programName: plan.programName || programName || customer.currentProgramName || 'Personalized AI Routine',
        });
      }
    }

    return deduplicatedPlans.sort((a, b) => {
      const idxA = DAY_ORDER[(a.day || '').toLowerCase()] ?? 8;
      const idxB = DAY_ORDER[(b.day || '').toLowerCase()] ?? 8;
      return idxA - idxB;
    });
  }
}
