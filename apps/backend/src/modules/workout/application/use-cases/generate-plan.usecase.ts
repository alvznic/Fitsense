import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma.service';
import { AiGeneratorService } from '../../infrastructure/services/ai-generator.service';
import { isExerciseCompatibleWithEquipment } from '../utils/equipment-constraints.util';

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
  completedExerciseIds?: Array<number | string>;
  inProgressExerciseNames?: string[];
}

@Injectable()
export class GeneratePlanUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiGeneratorService,
  ) { }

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

    const isCustomerOverload = Boolean(
      customer.currentProgramName && (
        customer.currentProgramName.toLowerCase().includes('overload') ||
        (customer.currentProgramName.toLowerCase().includes('mesocycle') && !customer.currentProgramName.toLowerCase().includes('mesocycle 1'))
      )
    );

    const buildExerciseData = (ex: any, index: number) => {
      const isIsometric = Boolean(
        ex.name && (
          ex.name.toLowerCase().includes('plank') ||
          ex.name.toLowerCase().includes('hollow body hold') ||
          ex.name.toLowerCase().includes('wall sit') ||
          ex.name.toLowerCase().includes('dead hang') ||
          ex.name.toLowerCase().includes('isometric') ||
          ex.name.toLowerCase().includes('static hold')
        ) && !ex.name.toLowerCase().includes('hanging leg raise')
      );

      let finalReps: number | null = ex.reps;
      let finalDurationSecs: number | null = ex.durationSecs;
      let finalNotes: string | null = ex.notes || null;

      if (isIsometric) {
        finalReps = null; // Planks and static holds never use reps!
        const baseDuration = Number(ex.durationSecs) || 45;
        finalDurationSecs = baseDuration;
        if (isCustomerOverload) {
          finalDurationSecs = baseDuration + 15;
          finalNotes = `⚡ Mesocycle Overload: +15s duration overload. Hold for ${finalDurationSecs}s per set.`;
        }
      } else if (isCustomerOverload) {
        const isDynamicCalisthenics = Boolean(
          ex.name && (
            ex.name.toLowerCase().includes('push-up') ||
            ex.name.toLowerCase().includes('crunch') ||
            ex.name.toLowerCase().includes('mountain climber') ||
            ex.name.toLowerCase().includes('burpee')
          )
        );
        const overloadBonus = isDynamicCalisthenics ? 4 : 2;
        const baseReps = ex.reps || 10;
        finalReps = baseReps + overloadBonus;
        finalNotes = `⚡ Mesocycle Overload: +${overloadBonus} reps volume overload. Push for ${finalReps} reps per set.`;
      }

      return {
        name: ex.name,
        sets: ex.sets || 3,
        reps: finalReps,
        durationSecs: finalDurationSecs,
        restSecs: ex.restSecs || 60,
        order: index + 1,
        notes: finalNotes,
        targetWeight: ex.targetWeight || null,
      };
    };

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
    const todayNorm = todayName.toLowerCase();
    const todayIndex = DAY_ORDER[todayNorm] ?? 3;

    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);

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
        include: {
          exercises: true,
        },
        orderBy: { completedAt: 'asc' },
      }),
    ]);

    // 4. Identify today's sessions and in-flight exercise progress
    const todaySessions = weekSessions.filter((s) => {
      if (!s.completedAt) return false;
      const d = new Date(s.completedAt);
      const isCalendarToday = d >= startOfToday && d <= endOfToday;
      const isWeekdayToday = WEEKDAY_NAMES[d.getDay()].toLowerCase() === todayNorm && d >= startOfWeek;
      return isCalendarToday || isWeekdayToday;
    });

    const clientStartedIds = new Set<number>();
    const clientStartedNames = new Set<string>(
      (options?.inProgressExerciseNames || [])
        .filter((n): n is string => typeof n === 'string')
        .map((n) => n.trim().toLowerCase())
        .filter(Boolean)
    );

    for (const item of options?.completedExerciseIds || []) {
      const num = Number(item);
      if (Number.isInteger(num) && num > 0) {
        clientStartedIds.add(num);
      } else if (typeof item === 'string' && item.trim().length > 0) {
        clientStartedNames.add(item.trim().toLowerCase());
      }
    }

    const todayPlan = existingPlans.find((p) => (p.day || '').trim().toLowerCase() === todayNorm);

    const isExerciseStartedToday = (ex: { id: number; name: string }) => {
      if (clientStartedIds.has(ex.id)) return true;
      const cleanName = (ex.name || '').trim().toLowerCase();
      if (clientStartedNames.has(cleanName)) return true;

      return todaySessions.some((s) =>
        (s.exercises || []).some((e) => {
          const eName = (e.exerciseName || '').trim().toLowerCase();
          const matches = (e.workoutExerciseId && e.workoutExerciseId === ex.id) || (eName && eName === cleanName);
          return matches && (e.repsCompleted || 0) > 0;
        })
      );
    };

    const todayStartedExercises = todayPlan ? todayPlan.exercises.filter(isExerciseStartedToday) : [];
    const todayUnstartedExercises = todayPlan ? todayPlan.exercises.filter((ex) => !isExerciseStartedToday(ex)) : [];

    const isTodayFullyCompleted = Boolean(
      todayPlan &&
      todayPlan.exercises.length > 0 &&
      todayStartedExercises.length === todayPlan.exercises.length
    );
    const isTodayInFlight = Boolean(
      todayPlan &&
      todayStartedExercises.length > 0 &&
      !isTodayFullyCompleted
    );

    // Past days or fully completed days are locked to preserve history integrity
    const lockedPlans: typeof existingPlans = [];
    const lockedDays = new Set<string>();

    for (const plan of existingPlans) {
      const planDay = (plan.day || '').trim().toLowerCase();
      const planDayIdx = DAY_ORDER[planDay] ?? 8;

      const isPastDay = planDayIdx < todayIndex;
      const isToday = planDay === todayNorm;

      if (isPastDay) {
        if (!lockedDays.has(planDay)) {
          lockedPlans.push(plan);
          lockedDays.add(planDay);
        }
      } else if (isToday && isTodayFullyCompleted) {
        if (!lockedDays.has(planDay)) {
          lockedPlans.push(plan);
          lockedDays.add(planDay);
        }
      } else if (isToday && isTodayInFlight && !forceRegenerate) {
        if (!lockedDays.has(planDay)) {
          lockedPlans.push(plan);
          lockedDays.add(planDay);
        }
      }
    }

    const lockedPlanIds = new Set(lockedPlans.map((p) => p.id));
    if (isTodayInFlight && todayPlan) {
      // In-flight today's plan must be protected from deletion
      lockedPlanIds.add(todayPlan.id);
    }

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

      // If no remaining future days left this week, check if any available days are unlocked
      if (targetDaysToGenerate.length === 0) {
        targetDaysToGenerate = availableDays.filter((d) => !lockedDays.has(d.trim().toLowerCase()));
      }

      // If all scheduled days are already completed or locked, preserve them completely
      if (targetDaysToGenerate.length === 0) {
        return [...lockedPlans].sort((a, b) => {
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

        if (programName && !isCustomerOverload) {
          await tx.customers.update({
            where: { id: customer.id },
            data: { currentProgramName: programName },
          });
          // Ensure all preserved days for this customer in DB match the new weekly program name
          await tx.workoutPlan.updateMany({
            where: { customerId: customer.id },
            data: { programName: programName },
          });
        } else if (isCustomerOverload && customer.currentProgramName) {
          await tx.workoutPlan.updateMany({
            where: { customerId: customer.id },
            data: { programName: customer.currentProgramName },
          });
        }

        const createdList = [];
        let mergedTodayPlanAdded = false;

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

          const assignedDayNorm = (assignedDay || '').trim().toLowerCase();

          // ===================================================================
          // HYBRID IN-FLIGHT MERGE FOR TODAY
          // Preserve started exercises & replace only unstarted ones safely
          // ===================================================================
          if (assignedDayNorm === todayNorm && isTodayInFlight && todayPlan) {
            // 1. Delete ONLY the unstarted exercises in todayPlan
            const unstartedIds = todayUnstartedExercises.map((e) => e.id);
            if (unstartedIds.length > 0) {
              await tx.workoutExercise.deleteMany({
                where: { id: { in: unstartedIds } },
              });
            }

            // 2. Select safe replacements for unstarted exercises
            const existingStartedNames = new Set(
              todayStartedExercises.map((e) => e.name.trim().toLowerCase())
            );
            const activeInjuriesList = (customer.injuries || [])
              .map((inj: string) => {
                const clean = (inj || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
                if (clean.includes('knee') || clean === 'kness' || clean === 'knes') return 'knees';
                if (clean.includes('elbow') || clean === 'elbo') return 'elbows';
                if (clean.includes('shoulder') || clean.includes('sholder')) return 'shoulders';
                if (clean.includes('wrist') || clean.includes('wirst')) return 'wrists';
                if (clean.includes('lowerback') || (clean.includes('back') && !clean.includes('pull') && !clean.includes('lat'))) return 'lower back';
                if (clean.includes('neck') || clean.includes('cervical')) return 'neck';
                if (clean.includes('hip')) return 'hips';
                if (clean.includes('ankle') || clean.includes('ankel')) return 'ankles';
                if (clean.includes('chest')) return 'chest';
                if (clean === 'abs' || clean === 'ab' || clean.includes('abdominal')) return 'abs';
                if (clean.includes('oblique')) return 'obliques';
                return clean;
              })
              .filter((inj: string) => inj && inj !== 'none');
            const userEquipments = customer.equipment || [];

            const candidateExercises = (routine.exercises || []).filter((ex: any) => {
              const cleanName = (ex.name || '').trim().toLowerCase();
              if (existingStartedNames.has(cleanName)) return false;
              const contra = this.aiService.getExerciseContraindications(ex.name);
              const violatesInjury = activeInjuriesList.some((inj: string) => contra.includes(inj));
              return !violatesInjury;
            });

            // If routine had duplicates or too few safe exercises, fallback to active safe DB catalog
            const replacementCountNeeded = Math.max(1, todayUnstartedExercises.length);
            const selectedReplacements: any[] = [];
            const chosenNames = new Set(existingStartedNames);

            for (const cand of candidateExercises) {
              if (selectedReplacements.length >= replacementCountNeeded) break;
              const cleanName = cand.name.trim().toLowerCase();
              if (!chosenNames.has(cleanName)) {
                chosenNames.add(cleanName);
                selectedReplacements.push(cand);
              }
            }

            if (selectedReplacements.length < replacementCountNeeded) {
              try {
                const dbCatalog = await this.aiService.getActiveDatabaseExercisesStrict();
                const safeCatalog = dbCatalog.filter((dbEx) => {
                  const cleanName = dbEx.name.trim().toLowerCase();
                  if (chosenNames.has(cleanName)) return false;
                  const contra = this.aiService.getExerciseContraindications(dbEx.name);
                  if (activeInjuriesList.some((inj: string) => contra.includes(inj))) return false;
                  return true;
                });

                for (const catEx of safeCatalog) {
                  if (selectedReplacements.length >= replacementCountNeeded) break;
                  const cleanName = catEx.name.trim().toLowerCase();
                  if (!chosenNames.has(cleanName)) {
                    chosenNames.add(cleanName);
                    const targetWeight = this.aiService.calculateTargetWeight(customer, catEx.name);
                    selectedReplacements.push({
                      name: catEx.name,
                      sets: 3,
                      reps: 10,
                      durationSecs: null,
                      restSecs: 60,
                      notes: 'Injury-calibrated alternative',
                      targetWeight: targetWeight || null,
                    });
                  }
                }
              } catch {
                // Ignore catalog fallback errors
              }
            }

            // 3. Insert the new replacement exercises with order continuing after started exercises
            const maxStartedOrder = todayStartedExercises.reduce((max, e) => Math.max(max, e.order), 0);
            for (let rIdx = 0; rIdx < selectedReplacements.length; rIdx++) {
              const rep = selectedReplacements[rIdx];
              await tx.workoutExercise.create({
                data: {
                  workoutPlanId: todayPlan.id,
                  name: rep.name,
                  sets: rep.sets || 3,
                  reps: rep.reps || 10,
                  durationSecs: rep.durationSecs || null,
                  restSecs: rep.restSecs || 60,
                  order: maxStartedOrder + 1 + rIdx,
                  notes: rep.notes || null,
                  targetWeight: rep.targetWeight || null,
                },
              });
            }

            // 4. Update todayPlan metadata
            await tx.workoutPlan.update({
              where: { id: todayPlan.id },
              data: {
                name: routine.name || todayPlan.name,
                programName: programName || customer.currentProgramName || todayPlan.programName,
                description: routine.description || todayPlan.description,
              },
            });

            // 5. Fetch updated todayPlan
            const updatedTodayPlan = await tx.workoutPlan.findUnique({
              where: { id: todayPlan.id },
              include: { exercises: { orderBy: { order: 'asc' } } },
            });
            if (updatedTodayPlan) {
              createdList.push(updatedTodayPlan);
              mergedTodayPlanAdded = true;
            }
            continue;
          }

          const plan = await tx.workoutPlan.create({
            data: {
              customerId: customer.id,
              name: routine.name,
              programName: isCustomerOverload
                ? customer.currentProgramName
                : (programName || customer.currentProgramName || 'Personalized AI Routine'),
              description: routine.description,
              day: assignedDay || 'Monday',
              exercises: {
                create: (routine.exercises || []).map((ex: any, index: number) => buildExerciseData(ex, index)),
              },
            },
            include: { exercises: { orderBy: { order: 'asc' } } },
          });
          createdList.push(plan);
        }

        // If today was in-flight but not in routines, preserve current todayPlan
        if (isTodayInFlight && todayPlan && !mergedTodayPlanAdded) {
          const freshTodayPlan = await tx.workoutPlan.findUnique({
            where: { id: todayPlan.id },
            include: { exercises: { orderBy: { order: 'asc' } } },
          });
          if (freshTodayPlan) {
            createdList.push(freshTodayPlan);
          }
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
              programName: isCustomerOverload
                ? customer.currentProgramName
                : (generatedProgramName || customer.currentProgramName || 'Personalized AI Routine'),
              description: routine.description,
              day: assignedDay || 'Monday',
              exercises: {
                create: (routine.exercises || []).map((ex: any, index: number) => buildExerciseData(ex, index)),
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
