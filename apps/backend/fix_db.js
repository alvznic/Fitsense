const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  await prisma.workoutExercise.updateMany({
    where: { name: 'Bicep Curls' },
    data: { name: 'Bicep Curl' }
  });
  await prisma.exerciseSession.updateMany({
    where: { exerciseName: 'Bicep Curls' },
    data: { exerciseName: 'Bicep Curl' }
  });
  console.log('Fixed Bicep Curls');
}

main().finally(() => prisma.$disconnect());
