const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const sessions = await prisma.workoutSession.findMany({
    include: {
      customer: { select: { id: true, firstName: true, lastName: true } },
      exercises: true,
      workoutPlan: {
        include: { exercises: true }
      }
    },
    orderBy: { completedAt: 'desc' }
  });

  console.log(`Total sessions in DB: ${sessions.length}`);
  sessions.forEach((s, idx) => {
    const athleteName = s.customer ? `${s.customer.firstName || ''} ${s.customer.lastName || ''}`.trim() : `User #${s.userId}`;
    console.log(`\n[${idx + 1}] Session #${s.id} | Athlete: ${athleteName} (ID: ${s.userId})`);
    console.log(`    Title: "${s.name}" | Completed: ${s.completedAt.toISOString()}`);
    console.log(`    Plan: "${s.workoutPlan?.name || 'No Plan'}" (PlanId: ${s.workoutPlanId})`);
    console.log(`    Exercises in Session (${s.exercises.length}):`);
    s.exercises.forEach(e => {
      console.log(`      * ${e.exerciseName} - Reps: ${e.repsCompleted}, Accuracy: ${e.accuracyScore}%`);
    });
    if (s.workoutPlan) {
      console.log(`    Prescribed in Plan (${s.workoutPlan.exercises.length}):`);
      s.workoutPlan.exercises.forEach(pe => {
        console.log(`      - ${pe.name} (${pe.sets} sets x ${pe.reps || 'N/A'} reps)`);
      });
    }
  });
}

main().catch(console.error).finally(() => prisma.$disconnect());
