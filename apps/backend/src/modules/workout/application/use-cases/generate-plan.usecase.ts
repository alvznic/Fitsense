import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma.service';
import { AiGeneratorService } from '../../infrastructure/services/ai-generator.service';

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

    // 2. Clear old plans for this customer
    await this.prisma.workoutPlan.deleteMany({
      where: { customerId: customer.id },
    });

    // 3. Call Gemini to generate the new plans
    const routines = await this.aiService.generateWorkoutPlan(customer);

    // 4. Save the generated plans to PostgreSQL
    const savedPlans = [];

    for (const routine of routines) {
      const plan = await this.prisma.workoutPlan.create({
        data: {
          customerId: customer.id,
          name: routine.name,
          description: routine.description,
          day: routine.day,
          exercises: {
            create: routine.exercises.map((ex: any, index: number) => ({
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
        include: { exercises: true },
      });
      savedPlans.push(plan);
    }

    return savedPlans;
  }
}
