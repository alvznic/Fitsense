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

export interface GeneratePlanOptions {
  forceRegenerate?: boolean;
}

@Injectable()
export class GeneratePlanUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiGeneratorService,
  ) {}

  async execute(userId: number, options?: GeneratePlanOptions): Promise<any> {
    const forceRegenerate = Boolean(options?.forceRegenerate);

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

    const lockedPlanIds = new Set(lockedPlans.map((p) => p.id));

    // =========================================================================
    // BRANCH A: Force Regenerate Mode (Explicitly requested by user or injury changes)
    // =========================================================================
    if (forceRegenerate) {
      let targetDaysToGenerate = availableDays.filter((d) => {
        const norm = d.trim().toLowerCase();
        if (lockedDays.has(norm)) return false;
        const idx = DAY_ORDER[norm] ?? 8;
        return idx >= todayIndex;
      });

      if (targetDaysToGenerate.length === 0 && lockedPlans.length === 0) {
        targetDaysToGenerate = availableDays;
      }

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

      const { programName, routines } = await this.aiService.generateWorkoutPlan({
        ...customer,
        availableDays: targetDaysToGenerate,
      });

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
          // Ensure all preserved days for this customer in DB match the new weekly program name
          await tx.workoutPlan.updateMany({
            where: { customerId: customer.id },
            data: { programName: programName },
          });
        }

        const createdList = [];
        for (let i = 0; i < routines.length; i++) {
          const routine = routines[i];
          let assignedDay = routine.day?.trim();

          const matchedWeekday = VALID_DAYS.find((d) => d.toLowerCase() === (assignedDay || '').toLowerCase());
          if (matchedWeekday) {
            assignedDay = matchedWeekday;
          }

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

    // =========================================================================
    // BRANCH B: Smart Rescheduling Preservation Mode
    // Preserves existing routines for untouched days (e.g. Sunday) 100% as-is.
    // Seamlessly transfers removed days (e.g. Friday) to new days (e.g. Saturday).
    // =========================================================================
    const unlockedExistingPlans = existingPlans.filter((p) => !lockedPlanIds.has(p.id));
    const availableDaysLower = new Set(availableDays.map((d) => d.trim().toLowerCase()));

    const intactDaysSeen = new Set<string>();
    const intactPlans: typeof existingPlans = [];
    const orphanedPlans: typeof existingPlans = [];
    const duplicatePlanIdsToDelete: number[] = [];

    for (const plan of unlockedExistingPlans) {
      const normDay = (plan.day || '').trim().toLowerCase();
      if (availableDaysLower.has(normDay)) {
        if (!intactDaysSeen.has(normDay)) {
          intactDaysSeen.add(normDay);
          intactPlans.push(plan);
        } else {
          duplicatePlanIdsToDelete.push(plan.id);
        }
      } else {
        orphanedPlans.push(plan);
      }
    }

    // Days already satisfied by a locked plan or an intact plan
    const coveredDays = new Set([
      ...Array.from(lockedDays),
      ...Array.from(intactDaysSeen),
    ]);

    // Available days that currently have no routine assigned
    const neededDays = availableDays.filter((d) => !coveredDays.has(d.trim().toLowerCase()));

    // Match orphaned plans 1-to-1 with needed days (e.g. Friday routine moves to Saturday)
    const transferCount = Math.min(orphanedPlans.length, neededDays.length);
    const plansToReassign: { plan: typeof existingPlans[0]; newDay: string }[] = [];

    for (let i = 0; i < transferCount; i++) {
      const orphan = orphanedPlans[i];
      const targetDayRaw = neededDays[i];
      const matchedWeekday = VALID_DAYS.find(
        (vd) => vd.toLowerCase() === targetDayRaw.trim().toLowerCase()
      ) || targetDayRaw;

      plansToReassign.push({ plan: orphan, newDay: matchedWeekday });
    }

    // Leftover orphans that have no corresponding day in the new schedule
    const leftoverOrphans = orphanedPlans.slice(transferCount);
    const orphanIdsToDelete = [
      ...duplicatePlanIdsToDelete,
      ...leftoverOrphans.map((p) => p.id),
    ];

    // Remaining needed days that don't have an orphaned plan to take over
    const daysForAi = neededDays.slice(transferCount);

    let savedNewAiPlans: typeof existingPlans = [];
    let generatedProgramName: string | null = null;

    if (daysForAi.length > 0) {
      const aiResult = await this.aiService.generateWorkoutPlan({
        ...customer,
        availableDays: daysForAi,
      });
      generatedProgramName = aiResult.programName;

      savedNewAiPlans = await this.prisma.$transaction(async (tx) => {
        if (orphanIdsToDelete.length > 0) {
          await tx.workoutPlan.deleteMany({
            where: { id: { in: orphanIdsToDelete } },
          });
        }

        for (const item of plansToReassign) {
          await tx.workoutPlan.update({
            where: { id: item.plan.id },
            data: { day: item.newDay },
          });
          item.plan.day = item.newDay;
        }

        const created: typeof existingPlans = [];
        for (let i = 0; i < aiResult.routines.length; i++) {
          const routine = aiResult.routines[i];
          let assignedDay = routine.day?.trim();

          const matchedWeekday = VALID_DAYS.find((d) => d.toLowerCase() === (assignedDay || '').toLowerCase());
          if (matchedWeekday) {
            assignedDay = matchedWeekday;
          }

          const isTarget = daysForAi.some((d) => d.toLowerCase() === (assignedDay || '').toLowerCase());
          if (!matchedWeekday || (!isTarget && daysForAi.length > 0)) {
            if (daysForAi[i]) {
              assignedDay = daysForAi[i];
            } else if (daysForAi.length > 0) {
              assignedDay = daysForAi[i % daysForAi.length];
            }
          }

          const plan = await tx.workoutPlan.create({
            data: {
              customerId: customer.id,
              name: routine.name,
              programName: generatedProgramName || customer.currentProgramName || 'Personalized AI Routine',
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
          created.push(plan);
        }
        return created;
      });
    } else {
      // No AI needed: perform immediate DB reassignment and prune excess orphaned plans
      await this.prisma.$transaction(async (tx) => {
        if (orphanIdsToDelete.length > 0) {
          await tx.workoutPlan.deleteMany({
            where: { id: { in: orphanIdsToDelete } },
          });
        }

        for (const item of plansToReassign) {
          await tx.workoutPlan.update({
            where: { id: item.plan.id },
            data: { day: item.newDay },
          });
          item.plan.day = item.newDay;
        }
      });
    }

    // 6. Combine locked plans, intact preserved plans, reassigned plans, and new AI plans
    const allCombined = [
      ...lockedPlans,
      ...intactPlans,
      ...plansToReassign.map((p) => p.plan),
      ...savedNewAiPlans,
    ];

    const seenDays = new Set<string>();
    const deduplicatedPlans: typeof existingPlans = [];
    for (const plan of allCombined) {
      const dayKey = (plan.day || '').trim().toLowerCase();
      // Keep only days that belong to availableDays or lockedDays
      if (!availableDaysLower.has(dayKey) && !lockedDays.has(dayKey)) {
        continue;
      }
      if (!seenDays.has(dayKey)) {
        seenDays.add(dayKey);
        deduplicatedPlans.push({
          ...plan,
          programName: plan.programName || generatedProgramName || customer.currentProgramName || 'Personalized AI Routine',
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
