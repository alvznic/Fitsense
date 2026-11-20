import { GeneratePlanUseCase } from './generate-plan.usecase';

describe('GeneratePlanUseCase - Hybrid In-Flight Merge', () => {
  let useCase: GeneratePlanUseCase;
  let mockPrisma: any;
  let mockAiService: any;

  const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayName = WEEKDAY_NAMES[new Date().getDay()];

  beforeEach(() => {
    mockPrisma = {
      customers: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      workoutPlan: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      workoutExercise: {
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
      workoutSession: {
        findMany: jest.fn(),
      },
      $transaction: jest.fn((callback) => callback(mockPrisma)),
    };

    mockAiService = {
      generateWorkoutPlan: jest.fn(),
      getExerciseContraindications: jest.fn().mockReturnValue([]),
      getActiveDatabaseExercisesStrict: jest.fn().mockResolvedValue([]),
      calculateTargetWeight: jest.fn().mockReturnValue(null),
    };

    useCase = new GeneratePlanUseCase(mockPrisma, mockAiService);
  });

  it('preserves started exercises and replaces unstarted exercises during hybrid in-flight recalibration', async () => {
    const customer = {
      id: 101,
      userid: 1,
      availableDays: [todayName, 'Friday'],
      injuries: ['Knees'],
      equipment: ['Bodyweight only'],
      currentProgramName: 'Strength Program',
    };
    mockPrisma.customers.findFirst.mockResolvedValue(customer);

    const existingTodayPlan = {
      id: 50,
      customerId: 101,
      name: 'Upper & Core',
      day: todayName,
      programName: 'Strength Program',
      exercises: [
        { id: 1001, workoutPlanId: 50, name: 'Bodyweight Push-Ups', sets: 3, reps: 10, order: 1 },
        { id: 1002, workoutPlanId: 50, name: 'Plank', sets: 3, reps: null, durationSecs: 60, order: 2 },
        { id: 1003, workoutPlanId: 50, name: 'Bodyweight Squats', sets: 3, reps: 10, order: 3 }, // unstarted, violates knees injury
      ],
    };

    mockPrisma.workoutPlan.findMany.mockResolvedValue([existingTodayPlan]);

    // Session exists for today with Push-Ups and Plank completed
    mockPrisma.workoutSession.findMany.mockResolvedValue([
      {
        id: 77,
        workoutPlanId: 50,
        completedAt: new Date(),
        exercises: [
          { workoutExerciseId: 1001, exerciseName: 'Bodyweight Push-Ups', repsCompleted: 10 },
          { workoutExerciseId: 1002, exerciseName: 'Plank', repsCompleted: 1 },
        ],
      },
    ]);

    // AI returns a routine for today
    mockAiService.generateWorkoutPlan.mockResolvedValue({
      programName: 'Adapted Safe Routine',
      routines: [
        {
          name: 'Calibrated Upper Body',
          day: todayName,
          description: 'Safe routine',
          exercises: [
            { name: 'Bodyweight Push-Ups', sets: 3, reps: 10 }, // duplicate of started, should be skipped
            { name: 'Glute Bridges', sets: 3, reps: 12 }, // safe replacement
          ],
        },
      ],
    });

    const updatedMergedPlan = {
      ...existingTodayPlan,
      name: 'Calibrated Upper Body',
      programName: 'Adapted Safe Routine',
      exercises: [
        { id: 1001, workoutPlanId: 50, name: 'Bodyweight Push-Ups', sets: 3, reps: 10, order: 1 },
        { id: 1002, workoutPlanId: 50, name: 'Plank', sets: 3, reps: null, durationSecs: 60, order: 2 },
        { id: 2001, workoutPlanId: 50, name: 'Glute Bridges', sets: 3, reps: 12, order: 3 },
      ],
    };
    mockPrisma.workoutPlan.findUnique.mockResolvedValue(updatedMergedPlan);

    const result = await useCase.execute(1, { forceRegenerate: true });

    // Assert todayPlan was NOT deleted
    expect(mockPrisma.workoutPlan.deleteMany).not.toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: expect.arrayContaining([50]) } } })
    );

    // Assert ONLY unstarted exercise 1003 was deleted
    expect(mockPrisma.workoutExercise.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: [1003] } },
    });

    // Assert new replacement was created
    expect(mockPrisma.workoutExercise.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          workoutPlanId: 50,
          name: 'Glute Bridges',
        }),
      })
    );

    expect(result).toBeDefined();
    expect(result.some((p: any) => p.id === 50)).toBe(true);
  });

  it('recognizes in-flight progress from client-passed checklist parameters', async () => {
    const customer = {
      id: 102,
      userid: 2,
      availableDays: [todayName, 'Friday'],
      injuries: ['None'],
      equipment: ['Bodyweight only'],
    };
    mockPrisma.customers.findFirst.mockResolvedValue(customer);

    const existingTodayPlan = {
      id: 55,
      customerId: 102,
      name: 'Morning Routine',
      day: todayName,
      exercises: [
        { id: 2001, workoutPlanId: 55, name: 'Push-Ups', sets: 3, reps: 10, order: 1 },
        { id: 2002, workoutPlanId: 55, name: 'Jumping Jacks', sets: 3, reps: 20, order: 2 },
      ],
    };

    mockPrisma.workoutPlan.findMany.mockResolvedValue([existingTodayPlan]);
    // No backend session saved yet, but user passed completedExerciseIds from local checklist
    mockPrisma.workoutSession.findMany.mockResolvedValue([]);

    mockAiService.generateWorkoutPlan.mockResolvedValue({
      programName: 'Refreshed Plan',
      routines: [
        {
          name: 'Refreshed Plan',
          day: todayName,
          exercises: [{ name: 'High Knees', sets: 3, reps: 20 }],
        },
      ],
    });

    mockPrisma.workoutPlan.findUnique.mockResolvedValue({
      ...existingTodayPlan,
      exercises: [
        { id: 2001, workoutPlanId: 55, name: 'Push-Ups', sets: 3, reps: 10, order: 1 },
        { id: 3001, workoutPlanId: 55, name: 'High Knees', sets: 3, reps: 20, order: 2 },
      ],
    });

    await useCase.execute(2, {
      forceRegenerate: true,
      completedExerciseIds: [2001],
      inProgressExerciseNames: ['Push-Ups'],
    });

    // Exercise 2001 (Push-Ups) must be protected, only 2002 deleted
    expect(mockPrisma.workoutExercise.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: [2002] } },
    });
  });

  it('filters out exercises that violate new injuries during replacement', async () => {
    const customer = {
      id: 103,
      userid: 3,
      availableDays: [todayName, 'Saturday'],
      injuries: ['Shoulders'],
      equipment: ['Bodyweight only'],
    };
    mockPrisma.customers.findFirst.mockResolvedValue(customer);

    const existingPlan = {
      id: 58,
      customerId: 103,
      name: 'Upper Blast',
      day: todayName,
      exercises: [
        { id: 301, workoutPlanId: 58, name: 'Bodyweight Squats', sets: 3, reps: 10, order: 1 }, // finished
        { id: 302, workoutPlanId: 58, name: 'Overhead Press', sets: 3, reps: 10, order: 2 }, // unstarted, violates shoulders
      ],
    };

    mockPrisma.workoutPlan.findMany.mockResolvedValue([existingPlan]);
    mockPrisma.workoutSession.findMany.mockResolvedValue([
      {
        id: 99,
        workoutPlanId: 58,
        completedAt: new Date(),
        exercises: [{ workoutExerciseId: 301, exerciseName: 'Bodyweight Squats', repsCompleted: 10 }],
      },
    ]);

    // Mock contraindications: 'Overhead Press' contraindicates 'shoulders'
    mockAiService.getExerciseContraindications.mockImplementation((name: string) => {
      if (name.toLowerCase().includes('overhead')) return ['shoulders'];
      return [];
    });

    mockAiService.generateWorkoutPlan.mockResolvedValue({
      programName: 'Shoulder Safe Program',
      routines: [
        {
          name: 'Safe Routine',
          day: todayName,
          exercises: [
            { name: 'Overhead Press', sets: 3, reps: 10 }, // should be rejected due to shoulders injury
            { name: 'Plank Hold', sets: 3, reps: null, durationSecs: 45 }, // safe replacement
          ],
        },
      ],
    });

    mockPrisma.workoutPlan.findUnique.mockResolvedValue({
      ...existingPlan,
      exercises: [
        { id: 301, workoutPlanId: 58, name: 'Bodyweight Squats', sets: 3, reps: 10, order: 1 },
        { id: 401, workoutPlanId: 58, name: 'Plank Hold', sets: 3, reps: null, durationSecs: 45, order: 2 },
      ],
    });

    await useCase.execute(3, { forceRegenerate: true });

    // Assert that 'Plank Hold' was chosen and 'Overhead Press' was NOT created
    expect(mockPrisma.workoutExercise.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          workoutPlanId: 58,
          name: 'Plank Hold',
        }),
      })
    );
    expect(mockPrisma.workoutExercise.create).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Overhead Press',
        }),
      })
    );
  });

  it('normalizes typos like "kness" and filters out knee contraindications', async () => {
    const customer = {
      id: 105,
      userid: 5,
      availableDays: [todayName, 'Sunday'],
      injuries: ['knees', 'elbows', 'kness'],
      equipment: ['Bodyweight only'],
    };
    mockPrisma.customers.findFirst.mockResolvedValue(customer);

    const existingPlan = {
      id: 60,
      customerId: 105,
      name: 'Lower Safe',
      day: todayName,
      exercises: [
        { id: 501, workoutPlanId: 60, name: 'Arm Circles', sets: 3, reps: 10, order: 1 }, // finished
        { id: 502, workoutPlanId: 60, name: 'Deep Squats', sets: 3, reps: 10, order: 2 }, // unstarted, violates kness/knees
      ],
    };

    mockPrisma.workoutPlan.findMany.mockResolvedValue([existingPlan]);
    mockPrisma.workoutSession.findMany.mockResolvedValue([
      {
        id: 101,
        workoutPlanId: 60,
        completedAt: new Date(),
        exercises: [{ workoutExerciseId: 501, exerciseName: 'Arm Circles', repsCompleted: 10 }],
      },
    ]);

    mockAiService.getExerciseContraindications.mockImplementation((name: string) => {
      if (name.toLowerCase().includes('squat')) return ['knees'];
      return [];
    });

    mockAiService.generateWorkoutPlan.mockResolvedValue({
      programName: 'Knee Safe Program',
      routines: [
        {
          name: 'Safe Routine',
          day: todayName,
          exercises: [
            { name: 'Deep Squats', sets: 3, reps: 10 }, // should be rejected due to knees/kness
            { name: 'Glute Bridge', sets: 3, reps: 15 }, // safe replacement
          ],
        },
      ],
    });

    mockPrisma.workoutPlan.findUnique.mockResolvedValue({
      ...existingPlan,
      exercises: [
        { id: 501, workoutPlanId: 60, name: 'Arm Circles', sets: 3, reps: 10, order: 1 },
        { id: 601, workoutPlanId: 60, name: 'Glute Bridge', sets: 3, reps: 15, order: 2 },
      ],
    });

    await useCase.execute(5, { forceRegenerate: true });

    expect(mockPrisma.workoutExercise.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          workoutPlanId: 60,
          name: 'Glute Bridge',
        }),
      })
    );
    expect(mockPrisma.workoutExercise.create).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Deep Squats',
        }),
      })
    );
  });

  it('allows and prescribes Dumbbell Bench Press for user targeting Chest with Knee and Elbow injuries', async () => {
    const customer = {
      id: 106,
      userid: 6,
      availableDays: [todayName, 'Tuesday'],
      injuries: ['Knees', 'Elbows'],
      targetAreas: ['Chest'],
      equipment: ['Dumbbells'],
    };
    mockPrisma.customers.findFirst.mockResolvedValue(customer);

    const existingPlan = {
      id: 70,
      customerId: 106,
      name: 'Chest Routine',
      day: todayName,
      exercises: [
        { id: 701, workoutPlanId: 70, name: 'Dumbbell Bicep Curls', sets: 3, reps: 10, order: 1 }, // finished
        { id: 702, workoutPlanId: 70, name: 'Dumbbell Skull Crushers', sets: 3, reps: 10, order: 2 }, // unstarted, violates elbows
      ],
    };

    mockPrisma.workoutPlan.findMany.mockResolvedValue([existingPlan]);
    mockPrisma.workoutSession.findMany.mockResolvedValue([
      {
        id: 102,
        workoutPlanId: 70,
        completedAt: new Date(),
        exercises: [{ workoutExerciseId: 701, exerciseName: 'Dumbbell Bicep Curls', repsCompleted: 10 }],
      },
    ]);

    mockAiService.getExerciseContraindications.mockImplementation((name: string) => {
      const clean = name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const tags: string[] = [];
      if (clean.includes('skullcrusher') || clean.includes('tricepextension')) tags.push('elbows');
      if (clean.includes('squat')) tags.push('knees');
      return tags;
    });

    mockAiService.generateWorkoutPlan.mockResolvedValue({
      programName: 'Chest Hypertrophy Phase',
      routines: [
        {
          name: 'Chest & Arms',
          day: todayName,
          exercises: [
            { name: 'Dumbbell Skull Crushers', sets: 3, reps: 10 }, // should be rejected (elbows)
            { name: 'Dumbbell Bench Press', sets: 3, reps: 10 }, // SAFE & PREFERRED CHEST EXERCISE!
          ],
        },
      ],
    });

    mockPrisma.workoutPlan.findUnique.mockResolvedValue({
      ...existingPlan,
      exercises: [
        { id: 701, workoutPlanId: 70, name: 'Dumbbell Bicep Curls', sets: 3, reps: 10, order: 1 },
        { id: 801, workoutPlanId: 70, name: 'Dumbbell Bench Press', sets: 3, reps: 10, order: 2 },
      ],
    });

    await useCase.execute(6, { forceRegenerate: true });

    expect(mockPrisma.workoutExercise.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          workoutPlanId: 70,
          name: 'Dumbbell Bench Press',
        }),
      })
    );
    expect(mockPrisma.workoutExercise.create).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Dumbbell Skull Crushers',
        }),
      })
    );
  });

  it('assigns correct incremental order for replacement exercises', async () => {
    const customer = {
      id: 104,
      userid: 4,
      availableDays: [todayName, 'Friday'],
      injuries: ['None'],
      equipment: ['Bodyweight only'],
    };
    mockPrisma.customers.findFirst.mockResolvedValue(customer);

    const existingPlan = {
      id: 59,
      customerId: 104,
      name: 'Full Body',
      day: todayName,
      exercises: [
        { id: 501, workoutPlanId: 59, name: 'Exercise A', sets: 3, reps: 10, order: 1 },
        { id: 502, workoutPlanId: 59, name: 'Exercise B', sets: 3, reps: 10, order: 2 },
        { id: 503, workoutPlanId: 59, name: 'Exercise C', sets: 3, reps: 10, order: 3 },
      ],
    };

    mockPrisma.workoutPlan.findMany.mockResolvedValue([existingPlan]);
    // Exercise A and B started
    mockPrisma.workoutSession.findMany.mockResolvedValue([
      {
        id: 101,
        workoutPlanId: 59,
        completedAt: new Date(),
        exercises: [
          { workoutExerciseId: 501, exerciseName: 'Exercise A', repsCompleted: 10 },
          { workoutExerciseId: 502, exerciseName: 'Exercise B', repsCompleted: 10 },
        ],
      },
    ]);

    mockAiService.generateWorkoutPlan.mockResolvedValue({
      programName: 'Updated Plan',
      routines: [
        {
          name: 'Updated Plan',
          day: todayName,
          exercises: [{ name: 'Replacement X', sets: 3, reps: 10 }],
        },
      ],
    });

    mockPrisma.workoutPlan.findUnique.mockResolvedValue({
      ...existingPlan,
      exercises: [
        { id: 501, workoutPlanId: 59, name: 'Exercise A', sets: 3, reps: 10, order: 1 },
        { id: 502, workoutPlanId: 59, name: 'Exercise B', sets: 3, reps: 10, order: 2 },
        { id: 601, workoutPlanId: 59, name: 'Replacement X', sets: 3, reps: 10, order: 3 },
      ],
    });

    await useCase.execute(4, { forceRegenerate: true });

    // Assert replacement starts at order: maxStartedOrder (2) + 1 = 3
    expect(mockPrisma.workoutExercise.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          workoutPlanId: 59,
          name: 'Replacement X',
          order: 3,
        }),
      })
    );
  });

  it('locks today completely when all exercises are finished', async () => {
    const customer = {
      id: 105,
      userid: 5,
      availableDays: [todayName, 'Friday'],
      injuries: ['None'],
      equipment: ['Bodyweight only'],
      currentProgramName: 'Strength Program',
    };
    mockPrisma.customers.findFirst.mockResolvedValue(customer);

    const existingTodayPlan = {
      id: 60,
      customerId: 105,
      name: 'Full Body',
      day: todayName,
      programName: 'Strength Program',
      exercises: [
        { id: 3001, workoutPlanId: 60, name: 'Bodyweight Push-Ups', sets: 3, reps: 10, order: 1 },
      ],
    };

    mockPrisma.workoutPlan.findMany.mockResolvedValue([existingTodayPlan]);

    // All exercises completed
    mockPrisma.workoutSession.findMany.mockResolvedValue([
      {
        id: 88,
        workoutPlanId: 60,
        completedAt: new Date(),
        exercises: [
          { workoutExerciseId: 3001, exerciseName: 'Bodyweight Push-Ups', repsCompleted: 10 },
        ],
      },
    ]);

    mockAiService.generateWorkoutPlan.mockResolvedValue({
      programName: 'New Future Program',
      routines: [],
    });

    const result = await useCase.execute(5, { forceRegenerate: true });

    // Assert plan 60 was locked and untouched
    expect(mockPrisma.workoutExercise.deleteMany).not.toHaveBeenCalled();
    expect(result.some((p: any) => p.id === 60)).toBe(true);
  });

  it('recreates today fresh when no exercises have been started', async () => {
    const customer = {
      id: 106,
      userid: 6,
      availableDays: [todayName],
      injuries: ['None'],
      equipment: ['Bodyweight only'],
      currentProgramName: 'Strength Program',
    };
    mockPrisma.customers.findFirst.mockResolvedValue(customer);

    const existingTodayPlan = {
      id: 70,
      customerId: 106,
      name: 'Unstarted Routine',
      day: todayName,
      programName: 'Strength Program',
      exercises: [
        { id: 4001, workoutPlanId: 70, name: 'Bodyweight Squats', sets: 3, reps: 10, order: 1 },
      ],
    };

    mockPrisma.workoutPlan.findMany.mockResolvedValue([existingTodayPlan]);
    mockPrisma.workoutSession.findMany.mockResolvedValue([]); // No sessions today

    mockAiService.generateWorkoutPlan.mockResolvedValue({
      programName: 'Fresh Program',
      routines: [
        {
          name: 'Fresh Routine',
          day: todayName,
          exercises: [{ name: 'Bodyweight Push-Ups', sets: 3, reps: 10 }],
        },
      ],
    });

    const createdPlan = {
      id: 71,
      customerId: 106,
      name: 'Fresh Routine',
      day: todayName,
      programName: 'Fresh Program',
      exercises: [{ id: 5001, workoutPlanId: 71, name: 'Bodyweight Push-Ups', sets: 3, reps: 10, order: 1 }],
    };
    mockPrisma.workoutPlan.create.mockResolvedValue(createdPlan);

    const result = await useCase.execute(6, { forceRegenerate: true });

    // Assert old unstarted plan 70 was deleted
    expect(mockPrisma.workoutPlan.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: [70] } },
    });
    // Assert new fresh plan 71 was created
    expect(mockPrisma.workoutPlan.create).toHaveBeenCalled();
    expect(result.some((p: any) => p.id === 71)).toBe(true);
  });
});
