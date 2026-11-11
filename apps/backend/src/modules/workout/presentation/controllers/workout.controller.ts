import { Controller, Post, Get, UseGuards, Request, Body, Param, NotFoundException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { GeneratePlanUseCase } from '../../application/use-cases/generate-plan.usecase';
import { PrismaService } from '../../../../database/prisma.service';
import { GeneratePlanDto } from '../../application/dto/generate-plan.dto';
import { SwapExerciseDto } from '../../application/dto/swap-exercise.dto';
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

    // Sanitize exercises to ensure no exceeding reps are recorded if workoutExercise target exists
    const sanitizedExercises = await Promise.all(
      (exercises || []).map(async (ex: any) => {
        let cappedReps = ex.repsCompleted || 0;
        if (ex.workoutExerciseId) {
          const wEx = await this.prisma.workoutExercise.findUnique({
            where: { id: ex.workoutExerciseId },
          });
          if (wEx && wEx.sets && wEx.reps) {
            const maxReps = wEx.sets * wEx.reps;
            if (cappedReps > maxReps) {
              cappedReps = maxReps;
            }
          }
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

        return {
          workoutExerciseId: ex.workoutExerciseId,
          exerciseName: ex.exerciseName || 'Unknown Exercise',
          repsCompleted: cappedReps,
          accuracyScore: ex.accuracyScore || 0,
          durationSecs: ex.durationSecs !== undefined && ex.durationSecs !== null ? Number(ex.durationSecs) : null,
          ...(sanitizedViolations !== undefined ? { violations: sanitizedViolations } : {}),
        };
      })
    );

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
    const isFullGym = userEquipment.length === 0 || userEquipment.some((e: string) => e.includes('gym') || e.includes('all'));

    const catalog = await this.aiGeneratorService.getDatabaseExercises();

    // Determine current exercise movement characteristics
    const currentClean = exercise.name.toLowerCase();
    const isCurrentLower = currentClean.includes('squat') || currentClean.includes('lunge') || currentClean.includes('deadlift') || currentClean.includes('bridge') || currentClean.includes('calf');
    const isCurrentCore = currentClean.includes('crunch') || currentClean.includes('twist') || currentClean.includes('plank') || currentClean.includes('leg raise');
    const isCurrentCardio = currentClean.includes('burpee') || currentClean.includes('jack') || currentClean.includes('high knee') || currentClean.includes('climber');
    const currentCategory = isCurrentCardio ? 'Cardio' : isCurrentCore ? 'Core' : isCurrentLower ? 'Lower Body' : 'Upper Body';

    const safeAlternatives = catalog.filter((candidate) => {
      const candidateClean = candidate.name.toLowerCase();
      // Skip if it's the exact same exercise
      if (candidateClean === currentClean) return false;
      // Skip if already in the routine
      if (existingExerciseNames.has(candidateClean)) return false;

      // Contraindication check
      const candidateContra = this.aiGeneratorService.getExerciseContraindications(candidate.name);
      if (activeInjuries.some((inj: string) => candidateContra.includes(inj))) {
        return false;
      }

      // Equipment check
      if (!isFullGym) {
        const eqClean = candidate.equipment.toLowerCase();
        if (eqClean === 'barbell' && !userEquipment.some((e: string) => e.includes('barbell'))) return false;
        if (eqClean === 'dumbbells' && !userEquipment.some((e: string) => e.includes('dumbbell'))) return false;
        if (eqClean === 'kettlebell' && !userEquipment.some((e: string) => e.includes('kettlebell'))) return false;
        if (eqClean === 'resistance bands' && !userEquipment.some((e: string) => e.includes('band'))) return false;
        if (eqClean.includes('pull-up') && !userEquipment.some((e: string) => e.includes('pull-up') || e.includes('bar'))) return false;
      }

      return true;
    });

    // Infer current exercise equipment & biomechanical movement pattern
    const isCurrentDumbbell = currentClean.includes('dumbbell') || currentClean.includes('bulgarian');
    const isCurrentBarbell = currentClean.includes('barbell');
    const isCurrentKettlebell = currentClean.includes('kettlebell') || currentClean.includes('goblet');
    const isCurrentBand = currentClean.includes('band');

    const isCurrentPull =
      currentClean.includes('row') ||
      currentClean.includes('shrug') ||
      currentClean.includes('pull') ||
      currentClean.includes('chin') ||
      currentClean.includes('lat') ||
      currentClean.includes('curl');
    const isCurrentPush =
      currentClean.includes('bench') ||
      currentClean.includes('press') ||
      currentClean.includes('push') ||
      currentClean.includes('raise') ||
      currentClean.includes('dip');

    // Score and rank alternatives:
    // 1. Same anatomical category (Upper with Upper, Lower with Lower) - Split Integrity! (+10)
    // 2. Same movement pattern (Pull/Back with Pull/Back/Traps, Push with Push) (+15)
    // 3. Same equipment preference (+5)
    const ranked = safeAlternatives.map((candidate) => {
      const candidateClean = candidate.name.toLowerCase();
      let score = 0;
      if (candidate.category === currentCategory) score += 10;

      const isCandidatePull =
        candidateClean.includes('row') ||
        candidateClean.includes('shrug') ||
        candidateClean.includes('pull') ||
        candidateClean.includes('chin') ||
        candidateClean.includes('lat') ||
        candidateClean.includes('curl');
      const isCandidatePush =
        candidateClean.includes('bench') ||
        candidateClean.includes('press') ||
        candidateClean.includes('push') ||
        candidateClean.includes('raise') ||
        candidateClean.includes('dip');

      if (isCurrentPull && isCandidatePull) score += 15;
      if (isCurrentPush && isCandidatePush) score += 15;

      const candEq = candidate.equipment.toLowerCase();
      if (isCurrentDumbbell && candEq.includes('dumbbell')) score += 5;
      else if (isCurrentBarbell && candEq.includes('barbell')) score += 5;
      else if (isCurrentKettlebell && candEq.includes('kettlebell')) score += 5;
      else if (isCurrentBand && candEq.includes('band')) score += 5;

      const targetWeight = this.aiGeneratorService.calculateTargetWeight(customer, candidate.name);
      const isJointSafe = activeInjuries.length > 0;

      return {
        name: candidate.name,
        category: candidate.category,
        equipment: candidate.equipment,
        movementType: candidate.movementType,
        primaryMuscles: candidate.primaryMuscles || candidate.category,
        targetWeight,
        reason: isJointSafe ? `🛡️ Joint-safe for ${activeInjuries.join(', ')}` : `Matches ${candidate.equipment}`,
        score,
      };
    });

    ranked.sort((a, b) => b.score - a.score);

    return {
      currentExercise: {
        id: exercise.id,
        name: exercise.name,
        targetWeight: exercise.targetWeight,
        category: currentCategory,
      },
      alternatives: ranked.slice(0, 10),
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

    const calculatedWeight = this.aiGeneratorService.calculateTargetWeight(customer, body.newExerciseName);

    await this.prisma.workoutExercise.update({
      where: { id: exerciseId },
      data: {
        name: body.newExerciseName,
        targetWeight: body.targetWeight || calculatedWeight,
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
