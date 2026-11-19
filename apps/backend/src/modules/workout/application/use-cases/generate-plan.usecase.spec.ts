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

  it('locks today completely when all exercises are finished', async () => {
    const customer = {
      id: 101,
      userid: 1,
      availableDays: [todayName, 'Friday'],
      injuries: ['None'],
      equipment: ['Bodyweight only'],
      currentProgramName: 'Strength Program',
    };
    mockPrisma.customers.findFirst.mockResolvedValue(customer);

    const existingTodayPlan = {
      id: 60,
      customerId: 101,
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

    const result = await useCase.execute(1, { forceRegenerate: true });

    // Assert plan 60 was locked and untouched
    expect(mockPrisma.workoutExercise.deleteMany).not.toHaveBeenCalled();
    expect(result.some((p: any) => p.id === 60)).toBe(true);
  });

  it('recreates today fresh when no exercises have been started', async () => {
    const customer = {
      id: 101,
      userid: 1,
      availableDays: [todayName],
      injuries: ['None'],
      equipment: ['Bodyweight only'],
      currentProgramName: 'Strength Program',
    };
    mockPrisma.customers.findFirst.mockResolvedValue(customer);

    const existingTodayPlan = {
      id: 70,
      customerId: 101,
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
      customerId: 101,
      name: 'Fresh Routine',
      day: todayName,
      programName: 'Fresh Program',
      exercises: [{ id: 5001, workoutPlanId: 71, name: 'Bodyweight Push-Ups', sets: 3, reps: 10, order: 1 }],
    };
    mockPrisma.workoutPlan.create.mockResolvedValue(createdPlan);

    const result = await useCase.execute(1, { forceRegenerate: true });

    // Assert old unstarted plan 70 was deleted
    expect(mockPrisma.workoutPlan.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: [70] } },
    });
    // Assert new fresh plan 71 was created
    expect(mockPrisma.workoutPlan.create).toHaveBeenCalled();
    expect(result.some((p: any) => p.id === 71)).toBe(true);
  });
});
