import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AuthModule } from './modules/auth/auth.module';
import { PrismaModule } from './database/prisma.module';
import { WorkoutModule } from './modules/workout/workout.module';
import { SubscriptionModule } from './modules/subscription/subscription.module';
import { ScanModule } from './modules/scan/scan.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    WorkoutModule,
    SubscriptionModule,
    ScanModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
