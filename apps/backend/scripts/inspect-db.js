const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const sessions = await prisma.workoutSession.findMany({
    include: {
      exercises: true,
      workoutPlan: {
        include: { exercises: true }
      }
    }
  });

  console.log('=== WORKOUT SESSIONS IN DB ===');
  console.log('Total sessions:', sessions.length);

  const withExercises = sessions.filter(s => s.exercises && s.exercises.length > 0);
  const withoutExercises = sessions.filter(s => !s.exercises || s.exercises.length === 0);

  console.log('Sessions WITH exercises in DB:', withExercises.length);
  console.log('Sessions WITHOUT exercises in DB:', withoutExercises.length);

  console.log('\n--- Sessions WITHOUT exercises: ---');
  withoutExercises.forEach(s => {
    console.log(`ID: ${s.id}, Name: "${s.name}", PlanId: ${s.workoutPlanId}, PlanName: "${s.workoutPlan?.name || 'None'}", Date: ${s.completedAt.toISOString().split('T')[0]}`);
  });

  console.log('\n--- Sample Sessions WITH exercises: ---');
  withExercises.slice(0, 5).forEach(s => {
    console.log(`ID: ${s.id}, Name: "${s.name}", Exercises count: ${s.exercises.length}`);
    s.exercises.forEach(e => {
      console.log(`   -> Exercise: "${e.exerciseName}", Reps: ${e.repsCompleted}, Accuracy: ${e.accuracyScore}`);
    });
  });

  const workoutPlans = await prisma.workoutPlan.findMany({
    include: { exercises: true }
  });
  console.log('\n=== WORKOUT PLANS IN DB ===');
  console.log('Total plans:', workoutPlans.length);
  workoutPlans.forEach(p => {
    console.log(`Plan ID: ${p.id}, Day: "${p.day}", Name: "${p.name}", Exercises: ${p.exercises.length}`);
    p.exercises.forEach(e => {
      console.log(`   -> [Order ${e.order}] ${e.name} (${e.sets} sets x ${e.reps} reps)`);
    });
  });
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
