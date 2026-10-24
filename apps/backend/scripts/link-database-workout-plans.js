const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Blueprint definition of exercises for routines that were missing WorkoutPlan links
const ROUTINE_BLUEPRINTS = {
  'full body muscle building': {
    programName: 'Muscle & Hypertrophy Program',
    exercises: [
      { name: 'Dumbbell Lateral Raises', sets: 3, reps: 15, targetWeight: '5-10 kg', restSecs: 60 },
      { name: 'Bulgarian Split Squats', sets: 3, reps: 12, targetWeight: null, restSecs: 60 },
      { name: 'Bodyweight Push-Ups', sets: 3, reps: 12, targetWeight: null, restSecs: 60 },
      { name: 'Dumbbell Pullover', sets: 3, reps: 12, targetWeight: '8-12 kg', restSecs: 60 },
      { name: 'Dumbbell Bicep Curls', sets: 3, reps: 12, targetWeight: '6-12 kg', restSecs: 60 },
      { name: 'Bicycle Crunches', sets: 3, reps: 20, targetWeight: null, restSecs: 60 },
    ]
  },
  'bodyweight & dumbbell blast': {
    programName: 'Conditioning & Blast Program',
    exercises: [
      { name: 'Dumbbell Lateral Raises', sets: 4, reps: 12, targetWeight: '5-10 kg', restSecs: 60 },
      { name: 'Bodyweight Push-Ups', sets: 3, reps: 12, targetWeight: null, restSecs: 60 },
      { name: 'Dumbbell Bicep Curls', sets: 3, reps: 12, targetWeight: '6-12 kg', restSecs: 60 },
      { name: 'Mountain Climbers', sets: 3, reps: 20, targetWeight: null, restSecs: 60 },
      { name: 'Plank', sets: 3, reps: 45, targetWeight: null, restSecs: 60 },
    ]
  },
  'full body dumbbell strength': {
    programName: 'Dumbbell Strength Program',
    exercises: [
      { name: 'Dumbbell Bicep Curls', sets: 3, reps: 12, targetWeight: '6-12 kg', restSecs: 60 },
      { name: 'Dumbbell Bench Press', sets: 3, reps: 10, targetWeight: '10-18 kg', restSecs: 60 },
      { name: 'Dumbbell Shoulder Press', sets: 3, reps: 12, targetWeight: '8-14 kg', restSecs: 60 },
      { name: 'Dumbbell Lateral Raises', sets: 3, reps: 15, targetWeight: '5-10 kg', restSecs: 60 },
      { name: 'Bodyweight Push-Ups', sets: 3, reps: 10, targetWeight: null, restSecs: 60 },
    ]
  },
  'leg & core stability': {
    programName: 'Lower Body & Core Program',
    exercises: [
      { name: 'Bodyweight Squats', sets: 3, reps: 15, targetWeight: null, restSecs: 60 },
      { name: 'Bulgarian Split Squats', sets: 3, reps: 10, targetWeight: null, restSecs: 60 },
      { name: 'Plank', sets: 3, reps: 45, targetWeight: null, restSecs: 60 },
      { name: 'Bicycle Crunches', sets: 3, reps: 20, targetWeight: null, restSecs: 60 },
      { name: 'Mountain Climbers', sets: 3, reps: 20, targetWeight: null, restSecs: 60 },
    ]
  },
  'upper body strength & growth - push focus': {
    programName: 'Push Hypertrophy Program',
    exercises: [
      { name: 'Dumbbell Lateral Raises', sets: 3, reps: 15, targetWeight: '5-10 kg', restSecs: 60 },
      { name: 'Bodyweight Push-Ups', sets: 3, reps: 12, targetWeight: null, restSecs: 60 },
      { name: 'Pike Push Ups', sets: 3, reps: 10, targetWeight: null, restSecs: 60 },
      { name: 'Dumbbell Shoulder Press', sets: 3, reps: 10, targetWeight: '8-14 kg', restSecs: 60 },
      { name: 'Plank', sets: 3, reps: 45, targetWeight: null, restSecs: 60 },
    ]
  },
  'upper body strength & growth - pull focus': {
    programName: 'Pull Hypertrophy Program',
    exercises: [
      { name: 'Dumbbell Bicep Curls', sets: 3, reps: 12, targetWeight: '6-12 kg', restSecs: 60 },
      { name: 'Dumbbell Pullover', sets: 3, reps: 10, targetWeight: '8-12 kg', restSecs: 60 },
      { name: 'Dumbbell Lateral Raises', sets: 3, reps: 15, targetWeight: '5-10 kg', restSecs: 60 },
      { name: 'Chin-ups', sets: 3, reps: 6, targetWeight: null, restSecs: 60 },
    ]
  },
  'full body functional & conditioning': {
    programName: 'Functional Athlete Program',
    exercises: [
      { name: 'Dumbbell Lateral Raises', sets: 3, reps: 15, targetWeight: '5-10 kg', restSecs: 60 },
      { name: 'Bodyweight Push-Ups', sets: 3, reps: 12, targetWeight: null, restSecs: 60 },
      { name: 'Mountain Climbers', sets: 3, reps: 20, targetWeight: null, restSecs: 60 },
      { name: 'Kettlebell Russian Twists', sets: 3, reps: 20, targetWeight: null, restSecs: 60 },
    ]
  },
  'quick start: lateral raises': {
    programName: 'Quick Start Session',
    exercises: [
      { name: 'Dumbbell Lateral Raises', sets: 1, reps: 15, targetWeight: '5-10 kg', restSecs: 60 }
    ]
  },
  'quick start: bicep curls': {
    programName: 'Quick Start Session',
    exercises: [
      { name: 'Dumbbell Bicep Curls', sets: 1, reps: 15, targetWeight: '6-12 kg', restSecs: 60 }
    ]
  }
};

async function main() {
  console.log('--- LINKING WORKOUT SESSIONS TO DATABASE WORKOUT PLANS ---');

  const unlinkedSessions = await prisma.workoutSession.findMany({
    where: { workoutPlanId: null },
    include: {
      customer: true,
      exercises: true,
    },
    orderBy: { id: 'asc' }
  });

  console.log(`Found ${unlinkedSessions.length} sessions without a linked WorkoutPlan in the DB.`);

  for (const session of unlinkedSessions) {
    const rawName = session.name.trim();
    const lowerKey = rawName.toLowerCase();
    const dayOfWeek = WEEKDAY_NAMES[session.completedAt.getDay()];

    const blueprint =
      ROUTINE_BLUEPRINTS[lowerKey] ||
      ROUTINE_BLUEPRINTS[lowerKey.replace(/^quick start:\s*/i, '')] ||
      {
        programName: 'On-Demand Routine',
        exercises: session.exercises.map((e, idx) => ({
          name: e.exerciseName,
          sets: 1,
          reps: e.repsCompleted || 10,
          targetWeight: null,
          restSecs: 60
        }))
      };

    // Check if an existing plan matching this name & customer already exists
    let plan = await prisma.workoutPlan.findFirst({
      where: {
        customerId: session.customerId,
        name: rawName,
      },
      include: { exercises: true }
    });

    if (!plan) {
      // Create the WorkoutPlan in PostgreSQL
      plan = await prisma.workoutPlan.create({
        data: {
          customerId: session.customerId,
          name: rawName,
          day: dayOfWeek,
          programName: blueprint.programName,
          description: `Custom ${rawName} program prescribed for athlete.`,
          exercises: {
            create: blueprint.exercises.map((ex, idx) => ({
              name: ex.name,
              sets: ex.sets,
              reps: ex.reps,
              targetWeight: ex.targetWeight || null,
              restSecs: ex.restSecs || 60,
              order: idx + 1,
            }))
          }
        },
        include: { exercises: true }
      });
      console.log(`[Created Plan] ID #${plan.id}: "${plan.name}" for customer ID ${session.customerId} with ${plan.exercises.length} prescribed exercises.`);
    } else {
      console.log(`[Reusing Plan] ID #${plan.id}: "${plan.name}" for customer ID ${session.customerId}`);
    }

    // Link session to plan
    await prisma.workoutSession.update({
      where: { id: session.id },
      data: { workoutPlanId: plan.id }
    });

    // Link each exerciseSession to the corresponding workoutExercise if name matches
    for (const exSession of session.exercises) {
      const match = plan.exercises.find(
        (pe) => pe.name.toLowerCase().trim() === exSession.exerciseName.toLowerCase().trim()
      );
      if (match) {
        await prisma.exerciseSession.update({
          where: { id: exSession.id },
          data: { workoutExerciseId: match.id }
        });
      }
    }

    console.log(`  -> Linked Session #${session.id} ("${session.name}") to Plan #${plan.id}`);
  }

  // Verification check
  const totalSessions = await prisma.workoutSession.count();
  const nullPlanSessions = await prisma.workoutSession.count({ where: { workoutPlanId: null } });
  const totalPlans = await prisma.workoutPlan.count();
  const totalExercises = await prisma.workoutExercise.count();
  const totalExerciseSessions = await prisma.exerciseSession.count();

  console.log('\n=== DATABASE INTEGRITY VERIFICATION ===');
  console.log(`Total Workout Sessions: ${totalSessions}`);
  console.log(`Sessions with NULL workoutPlanId: ${nullPlanSessions} (must be 0)`);
  console.log(`Total Workout Plans in DB: ${totalPlans}`);
  console.log(`Total Prescribed Workout Exercises in DB: ${totalExercises}`);
  console.log(`Total Performed Exercise Sessions in DB: ${totalExerciseSessions}`);
}

main()
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
