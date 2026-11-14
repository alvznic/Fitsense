const { PrismaClient } = require('../../backend/node_modules/@prisma/client');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

async function main() {
  const exercises = await prisma.exercise.findMany({
    select: {
      id: true,
      name: true,
      category: true,
      difficulty: true,
      equipment: true
    },
    orderBy: { name: 'asc' }
  });

  const outPath = path.join(__dirname, '..', 'data', 'db_exercises.json');
  fs.writeFileSync(outPath, JSON.stringify(exercises, null, 2));
  console.log(`Successfully exported ${exercises.length} exercises to ${outPath}`);
  await prisma.$disconnect();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

