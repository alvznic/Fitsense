import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database/prisma.module';
import { WorkoutController } from './presentation/controllers/workout.controller';
import { AdminController } from './presentation/controllers/admin.controller';
import { DatasetController } from './presentation/controllers/dataset.controller';
import { GeneratePlanUseCase } from './application/use-cases/generate-plan.usecase';
import { AiGeneratorService } from './infrastructure/services/ai-generator.service';

@Module({
  imports: [PrismaModule],
  controllers: [WorkoutController, AdminController, DatasetController],
  providers: [GeneratePlanUseCase, AiGeneratorService],
})
export class WorkoutModule {}


