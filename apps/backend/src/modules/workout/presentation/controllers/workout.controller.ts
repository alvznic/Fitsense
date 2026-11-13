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
  ) {}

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
      userEquipment,
      activeInjuries,
      somatotype: customer.somatotype,
      dislikes: customer.dislikes || [],
      environment: customer.environment,
      fitnessLevel: customer.fitnessLevel,
      getContraindications: (name) => this.aiGeneratorService.getExerciseContraindications(name),
      getTargetWeight: (name) => this.aiGeneratorService.calculateTargetWeight(customer, name),
      limit: 10,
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
    if (!isExerciseCompatibleWithEquipment(canonicalName, dbExercise.equipment, customer.equipment || [])) {
      throw new BadRequestException(
        `Exercise "${canonicalName}" requires equipment (${dbExercise.equipment}) not included in your profile.`,
      );
    }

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
