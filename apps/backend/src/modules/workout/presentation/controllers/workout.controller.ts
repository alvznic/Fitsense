import { Controller, Post, Get, UseGuards, Request, Body } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { GeneratePlanUseCase } from '../../application/use-cases/generate-plan.usecase';
import { PrismaService } from '../../../../database/prisma.service';

import { GeneratePlanDto } from '../../application/dto/generate-plan.dto';

@Controller('workouts')
export class WorkoutController {
  constructor(
    private readonly generatePlanUseCase: GeneratePlanUseCase,
    private readonly prisma: PrismaService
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
        (plan as any).programName = plan.programName || customer.currentProgramName || null;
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
          create: exercises?.map((ex: any) => ({
            workoutExerciseId: ex.workoutExerciseId,
            exerciseName: ex.exerciseName || 'Unknown Exercise',
            repsCompleted: ex.repsCompleted || 0,
            accuracyScore: ex.accuracyScore || 0,
          })) || []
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
