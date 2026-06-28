const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  try {
    console.log('Creating WorkoutPlan table...');
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "WorkoutPlan" (
          "id" SERIAL NOT NULL,
          "customerId" INTEGER NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "name" TEXT NOT NULL,
          "description" TEXT,
          "day" TEXT,
          CONSTRAINT "WorkoutPlan_pkey" PRIMARY KEY ("id")
      );
    `);
    
    console.log('Creating WorkoutExercise table...');
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "WorkoutExercise" (
          "id" SERIAL NOT NULL,
          "workoutPlanId" INTEGER NOT NULL,
          "name" TEXT NOT NULL,
          "sets" INTEGER NOT NULL,
          "reps" INTEGER,
          "durationSecs" INTEGER,
          "restSecs" INTEGER NOT NULL,
          "order" INTEGER NOT NULL,
          "notes" TEXT,
          CONSTRAINT "WorkoutExercise_pkey" PRIMARY KEY ("id")
      );
    `);

    console.log('Adding Foreign Keys...');
    try {
      await prisma.$executeRawUnsafe(`
        ALTER TABLE "WorkoutPlan" ADD CONSTRAINT "WorkoutPlan_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
      `);
    } catch(e) { console.log('Foreign key WorkoutPlan already exists or error:', e.message); }

    try {
      await prisma.$executeRawUnsafe(`
        ALTER TABLE "WorkoutExercise" ADD CONSTRAINT "WorkoutExercise_workoutPlanId_fkey" FOREIGN KEY ("workoutPlanId") REFERENCES "WorkoutPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
      `);
    } catch(e) { console.log('Foreign key WorkoutExercise already exists or error:', e.message); }
    
    console.log('Database updated successfully!');
  } catch (error) {
    console.error('Error updating database:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
