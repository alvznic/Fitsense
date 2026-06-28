import { Controller, Post, Get, UseGuards, Request } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { GeneratePlanUseCase } from '../../application/use-cases/generate-plan.usecase';
import { PrismaService } from '../../../../database/prisma.service';

@Controller('workouts')
export class WorkoutController {
  constructor(
    private readonly generatePlanUseCase: GeneratePlanUseCase,
    private readonly prisma: PrismaService
  ) {}

  @UseGuards(AuthGuard('jwt'))
  @Post('generate')
  async generatePlan(@Request() req: any) {
    const plans = await this.generatePlanUseCase.execute(req.user.userId);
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
      orderBy: { id: 'asc' }
    });
    return plans;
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
