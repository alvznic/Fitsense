import { NestFactory } from '@nestjs/core';
import { AppModule } from './src/app.module';
import { GeneratePlanUseCase } from './src/modules/workout/application/use-cases/generate-plan.usecase';
import { AiGeneratorService } from './src/modules/workout/infrastructure/services/ai-generator.service';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  
  try {
    const { PrismaService } = require('./src/database/prisma.service');
    const prisma = app.get(PrismaService);
    const customer = await prisma.customers.findFirst();
    if (!customer) throw new Error("No customer found");
    
    console.log('Customer Profile:', JSON.stringify(customer, null, 2));

    const ai = app.get(AiGeneratorService);
    console.log('Calling AI...');
    const routines = await ai.generateWorkoutPlan(customer);
    console.log('Routines raw output:', JSON.stringify(routines, null, 2));
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await app.close();
  }
}
bootstrap();
