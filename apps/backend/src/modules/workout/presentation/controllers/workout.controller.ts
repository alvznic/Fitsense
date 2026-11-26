import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Request,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { GeneratePlanUseCase } from '../../application/use-cases/generate-plan.usecase';
import { PrismaService } from '../../../../database/prisma.service';
import { GeneratePlanDto } from '../../application/dto/generate-plan.dto';
import { SwapExerciseDto } from '../../application/dto/swap-exercise.dto';
import { RecalibrateMesocycleDto } from '../../application/dto/recalibrate-mesocycle.dto';
import { selectSwapAlternatives } from '../../application/utils/exercise-swap.util';
import {
  calibrateExerciseTargetWeight,
  isExerciseCompatibleWithEquipment,
} from '../../application/utils/equipment-constraints.util';
import { AiGeneratorService } from '../../infrastructure/services/ai-generator.service';

@Controller('workouts')
export class WorkoutController {
  constructor(
    private readonly generatePlanUseCase: GeneratePlanUseCase,
    private readonly prisma: PrismaService,
    private readonly aiGeneratorService: AiGeneratorService,
  ) { }

  @UseGuards(AuthGuard('jwt'))
  @Post('generate')
  async generatePlan(@Request() req: any, @Body() body?: GeneratePlanDto) {
    const plans = await this.generatePlanUseCase.execute(req.user.userId, body);
    return { message: 'Workout plan generated successfully', data: plans };
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async getPlans(@Request() req: any) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: req.user.userId },
    });

    if (!customer) return [];

    const plans = await this.prisma.workoutPlan.findMany({
      where: { customerId: customer.id },
      include: { exercises: { orderBy: { order: 'asc' } } },
      orderBy: { id: 'desc' }
    });

    const userDays = Array.isArray(customer.availableDays) && customer.availableDays.length > 0
      ? new Set(customer.availableDays.map((d: string) => d.trim().toLowerCase()))
      : null;

    // Deduplicate by day name and filter by availableDays
    const seen = new Set<string>();
    const uniquePlans = [];
    for (const plan of plans) {
      const dayKey = (plan.day || '').trim().toLowerCase();
      if (userDays && !userDays.has(dayKey)) {
        continue;
      }
      if (!seen.has(dayKey)) {
        seen.add(dayKey);
        (plan as any).programName = customer.currentProgramName || plan.programName || null;
        uniquePlans.push(plan);
      }
    }
    const DAY_ORDER: Record<string, number> = {
      monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6, sunday: 7
    };
    return uniquePlans.sort((a, b) => {
      const idxA = DAY_ORDER[(a.day || '').toLowerCase()] ?? 8;
      const idxB = DAY_ORDER[(b.day || '').toLowerCase()] ?? 8;
      return idxA - idxB;
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('sessions')
  async createSession(@Request() req: any, @Body() body: any) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: req.user.userId },
    });
    if (!customer) return null;

    const { workoutPlanId, name, durationSecs, energyKcal, averageAccuracy, completedAt, exercises } = body;

    // Sanitize exercises and enforce strict 80% completion threshold
    const sanitizedExercises: any[] = [];
    for (const ex of (exercises || [])) {
      let cappedReps = ex.repsCompleted || 0;
      let minReps = 1;
      if (ex.workoutExerciseId) {
        const wEx = await this.prisma.workoutExercise.findUnique({
          where: { id: ex.workoutExerciseId },
        });
        if (wEx && wEx.reps) {
          minReps = Math.max(1, Math.ceil(wEx.reps * 0.8));
          if (wEx.sets) {
            const maxReps = wEx.sets * wEx.reps;
            if (cappedReps > maxReps) {
              cappedReps = maxReps;
            }
          }
        }
      }

      // Do not record incomplete exercise sets (< 80% of target reps)
      if (cappedReps < minReps) {
        continue;
      }

      const sanitizedViolations = Array.isArray(ex.violations)
        ? ex.violations
          .filter((v: any) => v && (v.key || v.title))
          .slice(0, 20)
          .map((v: any) => ({
            key: String(v.key || '')
              .toLowerCase()
              .trim()
              .slice(0, 80),
            title: String(v.title || v.key || 'Form Violation').slice(0, 120),
            count: Math.max(1, Math.round(Number(v.count) || 1)),
            feedback: String(v.feedback || '').slice(0, 240),
          }))
        : undefined;

      sanitizedExercises.push({
        workoutExerciseId: ex.workoutExerciseId,
        exerciseName: ex.exerciseName || 'Unknown Exercise',
        repsCompleted: cappedReps,
        accuracyScore: ex.accuracyScore || 0,
        durationSecs: ex.durationSecs !== undefined && ex.durationSecs !== null ? Number(ex.durationSecs) : null,
        ...(sanitizedViolations !== undefined ? { violations: sanitizedViolations } : {}),
      });
    }

    // Do NOT create empty sessions if no exercise reached the 80% threshold
    if (sanitizedExercises.length === 0) {
      return { message: 'Session skipped: no exercise reached 80% completion threshold', data: null };
    }

    const session = await this.prisma.workoutSession.create({
      data: {
        customerId: customer.id,
        workoutPlanId,
        name: name || 'Freestyle Workout',
        durationSecs: durationSecs || 0,
        energyKcal: energyKcal || 0,
        averageAccuracy: averageAccuracy || 0,
        completedAt: completedAt ? new Date(completedAt) : new Date(),
        exercises: {
          create: sanitizedExercises
        }
      },
      include: { exercises: true }
    });

    return { message: 'Workout session saved', data: session };
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('sessions')
  async getSessions(@Request() req: any) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: req.user.userId },
    });
    if (!customer) return [];

    const sessions = await this.prisma.workoutSession.findMany({
      where: { customerId: customer.id },
      include: {
        exercises: true,
        workoutPlan: {
          include: { exercises: true }
        }
      },
      orderBy: { completedAt: 'desc' }
    });

    return sessions;
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('catalog')
  async getExerciseCatalog() {
    try {
      const exercises = await this.aiGeneratorService.getActiveDatabaseExercisesStrict();
      return {
        source: 'database',
        count: exercises.length,
        exercises,
      };
    } catch {
      throw new ServiceUnavailableException('Unable to load exercise catalog from database.');
    }
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('exercises/:exerciseId/alternatives')
  async getExerciseAlternatives(@Request() req: any, @Param('exerciseId') exerciseIdParam: string) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: req.user.userId },
    });
    if (!customer) throw new NotFoundException('Customer profile not found');

    const exerciseId = parseInt(exerciseIdParam, 10);
    const exercise = await this.prisma.workoutExercise.findUnique({
      where: { id: exerciseId },
      include: {
        workoutPlan: {
          include: { exercises: true },
        },
      },
    });

    if (!exercise || exercise.workoutPlan.customerId !== customer.id) {
      throw new NotFoundException('Exercise not found in user plan');
    }

    const currentPlan = exercise.workoutPlan;
    const existingExerciseNames = new Set(
      currentPlan.exercises.map((e) => e.name.trim().toLowerCase())
    );

    const activeInjuries = (customer.injuries || [])
      .map((i: string) => i.trim().toLowerCase())
      .filter((i: string) => i && i !== 'none');

    const userEquipment = (customer.equipment || []).map((e: string) => e.trim().toLowerCase());

    let catalog;
    try {
      catalog = await this.aiGeneratorService.getActiveDatabaseExercisesStrict();
    } catch {
      throw new ServiceUnavailableException('Unable to verify exercise catalog from database.');
    }

    const currentClean = exercise.name.trim().toLowerCase();
    const currentCatalogItem = catalog.find(
      (item) => item.name.trim().toLowerCase() === currentClean
    );

    const selection = selectSwapAlternatives({
      currentExercise: {
        name: exercise.name,
        primaryMuscles: currentCatalogItem?.primaryMuscles,
        category: currentCatalogItem?.category,
      },
      catalog,
      existingExerciseNames,
      userEquipment: [],
      activeInjuries,
      somatotype: customer.somatotype,
      dislikes: customer.dislikes || [],
      environment: customer.environment,
      fitnessLevel: customer.fitnessLevel,
      getContraindications: (name) => this.aiGeneratorService.getExerciseContraindications(name),
      getTargetWeight: (name) => this.aiGeneratorService.calculateTargetWeight(customer, name),
      limit: 50,
    });

    return {
      source: 'database',
      currentExercise: {
        id: exercise.id,
        name: exercise.name,
        targetWeight: exercise.targetWeight,
        category: currentCatalogItem?.category || selection.currentMuscleLabel,
        muscleGroup: selection.currentMuscleGroup,
        muscleGroupLabel: selection.currentMuscleLabel,
      },
      somatotype: selection.somatotypeLabel,
      matchMode: 'muscle_scoped_v1',
      hasStrictMatches: selection.hasStrictMatches,
      alternatives: selection.alternatives,
    };
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('exercises/:exerciseId/swap')
  async swapExercise(
    @Request() req: any,
    @Param('exerciseId') exerciseIdParam: string,
    @Body() body: SwapExerciseDto
  ) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: req.user.userId },
    });
    if (!customer) throw new NotFoundException('Customer profile not found');

    const exerciseId = parseInt(exerciseIdParam, 10);
    const exercise = await this.prisma.workoutExercise.findUnique({
      where: { id: exerciseId },
      include: { workoutPlan: true },
    });

    if (!exercise || exercise.workoutPlan.customerId !== customer.id) {
      throw new NotFoundException('Exercise not found in user plan');
    }

    const requestedName = (body?.newExerciseName || '').trim();
    if (!requestedName) {
      throw new BadRequestException('Replacement exercise name is required.');
    }

    const dbExercise = await this.aiGeneratorService.findActiveDatabaseExerciseByName(requestedName);
    if (!dbExercise) {
      throw new BadRequestException(
        `Exercise "${requestedName}" does not exist or is inactive in the exercise database.`,
      );
    }

    const canonicalName = dbExercise.name;

    const calibratedWeight = calibrateExerciseTargetWeight(
      customer,
      canonicalName,
      body.targetWeight,
    );

    await this.prisma.workoutExercise.update({
      where: { id: exerciseId },
      data: {
        name: canonicalName,
        targetWeight: calibratedWeight,
      },
    });

    const updatedPlan = await this.prisma.workoutPlan.findUnique({
      where: { id: exercise.workoutPlanId },
      include: { exercises: { orderBy: { order: 'asc' } } },
    });

    if (updatedPlan) {
      (updatedPlan as any).programName = customer.currentProgramName || updatedPlan.programName || null;
    }

    return {
      message: 'Exercise swapped successfully',
      data: updatedPlan,
    };
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('mesocycle-status')
  async getMesocycleStatus(@Request() req: any) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: req.user.userId },
    });
    if (!customer) return { isMilestoneDue: false, daysElapsed: 0, daysTarget: 28 };

    const scans = await this.prisma.bodyScan.findMany({
      where: { customerId: customer.id },
      orderBy: { scannedAt: 'asc' },
    });

    if (scans.length === 0) {
      return {
        isMilestoneDue: false,
        scansCount: 0,
        daysElapsed: 0,
        daysTarget: 28,
        customerWeight: customer.weight,
        customerWeightUnit: customer.weightUnit || 'kg',
        currentFitnessLevel: customer.fitnessLevel || 2,
        currentProgramName: customer.currentProgramName || 'Mesocycle 1: Foundations',
      };
    }

    const baselineScan = scans[0];
    const latestScan = scans[scans.length - 1];

    const now = new Date();
    const baselineDate = new Date(baselineScan.scannedAt);
    const diffMs = now.getTime() - baselineDate.getTime();
    const daysElapsed = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    const isMilestoneDue = daysElapsed >= 28;

    const sessionsCount = await this.prisma.workoutSession.count({
      where: {
        customerId: customer.id,
        completedAt: { gte: baselineDate },
      },
    });

    return {
      isMilestoneDue,
      daysElapsed,
      daysTarget: 28,
      scansCount: scans.length,
      sessionsCount,
      baselineScanDate: baselineScan.scannedAt,
      latestScanDate: latestScan.scannedAt,
      customerWeight: customer.weight,
      customerWeightUnit: customer.weightUnit || 'kg',
      currentFitnessLevel: customer.fitnessLevel || 2,
      currentProgramName: customer.currentProgramName || 'Mesocycle 1: Foundations',
    };
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('recalibrate')
  async recalibrateMesocycle(@Request() req: any, @Body() body: RecalibrateMesocycleDto) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: req.user.userId },
    });
    if (!customer) throw new NotFoundException('Customer profile not found');

    const updateData: any = {};
    if (typeof body.weight === 'number' && body.weight > 0) {
      updateData.weight = body.weight;
    }
    if (body.weightUnit) {
      updateData.weightUnit = body.weightUnit;
    }
    if (Array.isArray(body.injuries)) {
      updateData.injuries = body.injuries;
    }
    if (Array.isArray(body.equipment) && body.equipment.length > 0) {
      updateData.equipment = body.equipment;
    }

    const decision = body.progressionDecision || 'apply_overload';
    let nextProgramName = customer.currentProgramName || 'Mesocycle 1: Foundations';

    if (decision === 'apply_overload') {
      const currentLevel = customer.fitnessLevel || 2;
      const nextLevel = Math.min(5, currentLevel + 1);
      updateData.fitnessLevel = nextLevel;

      const match = (customer.currentProgramName || '').match(/Mesocycle\s*(\d+)/i);
      const nextNum = match ? parseInt(match[1], 10) + 1 : 2;
      nextProgramName = `Mesocycle ${nextNum}: Progressive Overload (Phase ${nextNum})`;
      updateData.currentProgramName = nextProgramName;
    } else if (decision === 'deload') {
      nextProgramName = 'Mesocycle Active Recovery: Deload Week';
      updateData.currentProgramName = nextProgramName;
    } else if (decision === 'swap_variations') {
      nextProgramName = `${customer.currentProgramName || 'Mesocycle'}: Angle Variation Block`;
      updateData.currentProgramName = nextProgramName;
    } else {
      nextProgramName = customer.currentProgramName || 'Mesocycle Consolidation Phase';
      updateData.currentProgramName = nextProgramName;
    }

    const updatedCustomer = await this.prisma.customers.update({
      where: { id: customer.id },
      data: updateData,
    });

    // Clear old plans so the new 28-day cycle generates cleanly
    await this.prisma.workoutPlan.deleteMany({
      where: { customerId: customer.id },
    });

    const generatedPlans = await this.generatePlanUseCase.execute(req.user.userId, {
      forceRegenerate: true,
    });

    // Ensure the Mesocycle Program Name is preserved (generatePlanUseCase may set AI generic name)
    await this.prisma.customers.update({
      where: { id: customer.id },
      data: { currentProgramName: nextProgramName },
    });
    await this.prisma.workoutPlan.updateMany({
      where: { customerId: customer.id },
      data: { programName: nextProgramName },
    });

    // Progressive Overload adjustments: Volume progression (+2 to +4 reps) when plate weights are capped
    const customerPlans = await this.prisma.workoutPlan.findMany({
      where: { customerId: customer.id },
      include: { exercises: true },
    });

    if (decision === 'apply_overload') {
      for (const plan of customerPlans) {
        for (const ex of (plan.exercises || [])) {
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

          if (isIsometric) {
            const currentDuration = ex.durationSecs || 45;
            const newDuration = currentDuration + 15;
            const note = `⚡ Mesocycle Overload: +15s duration overload. Hold for ${newDuration}s per set.`;

            await this.prisma.workoutExercise.update({
              where: { id: ex.id },
              data: {
                reps: null,
                durationSecs: newDuration,
                notes: note,
              },
            }).catch(() => { });
          } else {
            const currentReps = ex.reps || 10;
            const isCalisthenics = Boolean(
              ex.name && (
                ex.name.toLowerCase().includes('push-up') ||
                ex.name.toLowerCase().includes('crunch') ||
                ex.name.toLowerCase().includes('mountain climber') ||
                ex.name.toLowerCase().includes('burpee')
              )
            );
            const increment = isCalisthenics ? 4 : 2;
            const newReps = currentReps + increment;
            const note = `⚡ Mesocycle Overload: +${increment} reps volume overload. Push for ${newReps} reps per set.`;

            await this.prisma.workoutExercise.update({
              where: { id: ex.id },
              data: {
                reps: newReps,
                notes: note,
              },
            }).catch(() => { });
          }
        }
      }
    }

    // Deload adjustments: scale back target weight by 30% and sets to 2
    if (decision === 'deload') {
      for (const plan of customerPlans) {
        for (const ex of (plan.exercises || [])) {
          let newWeightStr = ex.targetWeight;
          if (ex.targetWeight) {
            const wMatch = ex.targetWeight.match(/(\d+(?:\.\d+)?)\s*kg/i);
            if (wMatch) {
              const val = parseFloat(wMatch[1]);
              const reduced = Math.max(2, Math.round((val * 0.7) / 2) * 2);
              newWeightStr = `${reduced} kg`;
            }
          }
          await this.prisma.workoutExercise.update({
            where: { id: ex.id },
            data: {
              sets: Math.min(2, ex.sets || 2),
              targetWeight: newWeightStr,
              notes: 'Deload week: Light recovery tempo, 3 reps in reserve.',
            },
          }).catch(() => { });
        }
      }
    }

    const refreshedPlans = await this.prisma.workoutPlan.findMany({
      where: { customerId: customer.id },
      include: { exercises: { orderBy: { order: 'asc' } } },
      orderBy: { id: 'asc' },
    });

    return {
      message: 'Workout plan recalibrated successfully',
      decision,
      programName: nextProgramName,
      customer: {
        weight: updatedCustomer.weight,
        weightUnit: updatedCustomer.weightUnit,
        fitnessLevel: updatedCustomer.fitnessLevel,
        currentProgramName: updatedCustomer.currentProgramName,
      },
      data: refreshedPlans,
    };
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getPlanById(@Request() req: any) {
    const customer = await this.prisma.customers.findFirst({
      where: { userid: req.user.userId },
    });

    if (!customer) return null;

    const planId = parseInt(req.params.id);
    const plan = await this.prisma.workoutPlan.findFirst({
      where: { id: planId, customerId: customer.id },
      include: { exercises: { orderBy: { order: 'asc' } } }
    });
    return plan;
  }


}
