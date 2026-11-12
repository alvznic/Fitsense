jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: { generateContent: jest.fn() },
  })),
  Type: {},
}));

import { AiGeneratorService, ExerciseCatalogItem } from './ai-generator.service';
import { isExerciseCompatibleWithEquipment } from '../../application/utils/equipment-constraints.util';

describe('AiGeneratorService equipment & kettlebell calibration', () => {
  const service = new AiGeneratorService(
    { get: () => 'test-api-key' } as any,
    {} as any,
  );

  const safeCatalog: ExerciseCatalogItem[] = [
    {
      name: 'Bodyweight Squats',
      category: 'Lower Body',
      equipment: 'Bodyweight',
      movementType: 'Compound',
      hasAiTracking: true,
    },
    {
      name: 'Bodyweight Push-Ups',
      category: 'Upper Body',
      equipment: 'Bodyweight',
      movementType: 'Compound',
      hasAiTracking: true,
    },
    {
      name: 'Dumbbell Bulgarian Split Squats',
      category: 'Lower Body',
      equipment: 'Dumbbells',
      movementType: 'Compound',
      hasAiTracking: false,
    },
    {
      name: 'Kettlebell Bulgarian Split Squats',
      category: 'Lower Body',
      equipment: 'Kettlebell',
      movementType: 'Compound',
      hasAiTracking: false,
    },
    {
      name: 'Bodyweight Bulgarian Split Squats',
      category: 'Lower Body',
      equipment: 'Bodyweight',
      movementType: 'Compound',
      hasAiTracking: false,
    },
    {
      name: 'Kettlebell Forward Lunges',
      category: 'Lower Body',
      equipment: 'Kettlebell',
      movementType: 'Compound',
      hasAiTracking: false,
    },
    {
      name: 'Kettlebell Tricep Extensions',
      category: 'Upper Body',
      equipment: 'Kettlebell',
      movementType: 'Isolation',
      hasAiTracking: false,
    },
    {
      name: 'Dumbbell Bicep Curls',
      category: 'Upper Body',
      equipment: 'Dumbbells',
      movementType: 'Isolation',
      hasAiTracking: true,
    },
    {
      name: 'Dumbbell Lateral Raises',
      category: 'Upper Body',
      equipment: 'Dumbbells',
      movementType: 'Isolation',
      hasAiTracking: true,
    },
    {
      name: 'Dumbbell Shoulder Press',
      category: 'Upper Body',
      equipment: 'Dumbbells',
      movementType: 'Compound',
      hasAiTracking: true,
    },
    {
      name: 'Dumbbell Goblet Squats',
      category: 'Lower Body',
      equipment: 'Dumbbells',
      movementType: 'Compound',
      hasAiTracking: true,
    },
    {
      name: 'Resistance Band Bicep Curls',
      category: 'Upper Body',
      equipment: 'Resistance Bands',
      movementType: 'Isolation',
      hasAiTracking: true,
    },
    {
      name: 'Resistance Band Shoulder Press',
      category: 'Upper Body',
      equipment: 'Resistance Bands',
      movementType: 'Compound',
      hasAiTracking: true,
    },
    {
      name: 'Goblet Squats Kettlebell',
      category: 'Lower Body',
      equipment: 'Kettlebell',
      movementType: 'Compound',
      hasAiTracking: true,
    },
    {
      name: 'Kettlebell Russian Twists',
      category: 'Core',
      equipment: 'Kettlebell',
      movementType: 'Isolation',
      hasAiTracking: false,
    },
    {
      name: 'Kettlebell Romanian Deadlift',
      category: 'Lower Body',
      equipment: 'Kettlebell',
      movementType: 'Compound',
      hasAiTracking: false,
    },
  ];

  const kbUserProfile = {
    weight: 70,
    weightUnit: 'kg',
    fitnessLevel: 3,
    gender: 'Male',
    equipment: [
      'Bodyweight only',
      'Resistance Bands',
      'Kettlebells (Sizes: 8, 16 kg)',
    ],
  };

  it('calculateTargetWeight recognizes owned Kettlebell sizes in kg and lbs', () => {
    expect(service.calculateTargetWeight(kbUserProfile, 'Goblet Squats Kettlebell')).toBe(
      '16 kg (35 lbs)',
    );
    expect(service.calculateTargetWeight(kbUserProfile, 'Kettlebell Russian Twists')).toBe(
      '8 kg (18 lbs)',
    );

    const lbsProfile = {
      weight: 154,
      weightUnit: 'lbs',
      fitnessLevel: 3,
      gender: 'Male',
      equipment: ['Bodyweight only', 'Kettlebells (Sizes: 18, 26 lbs)'],
    };
    expect(service.calculateTargetWeight(lbsProfile, 'Goblet Squats Kettlebell')).toBe(
      '26 lbs (12 kg)',
    );
  });

  it('enforceCatalogCompliance strips dumbbell hallucinations and snaps kettlebell weights to owned sizes', () => {
    const rawAiRoutines = [
      {
        day: 'Monday',
        name: 'Full Body',
        exercises: [
          { name: 'Dumbbell Bicep Curls', sets: 3, reps: 12, targetWeight: '11 kg (24 lbs)' },
          { name: 'Dumbbell Goblet Squats', sets: 3, reps: 12, targetWeight: '11 kg (24 lbs)' },
          { name: 'Dumbbell Bulgarian Split Squats', sets: 3, reps: 10, targetWeight: '10 kg' },
          { name: 'Dumbbell Shoulder Press', sets: 3, reps: 10, targetWeight: '11 kg (24 lbs)' },
          { name: 'Kettlebell Forward Lunges', sets: 3, reps: 10, targetWeight: '11 kg (24 lbs)' },
          { name: 'Kettlebell Tricep Extensions', sets: 3, reps: 12, targetWeight: '11 kg (24 lbs)' },
          { name: 'Goblet Squats Kettlebell', sets: 3, reps: 12, targetWeight: '11 kg (24 lbs)' },
          { name: 'Kettlebell Russian Twists', sets: 3, reps: 16, targetWeight: '11 kg (24 lbs)' },
        ],
      },
    ];

    const sanitized = (service as any).enforceCatalogCompliance(
      rawAiRoutines,
      safeCatalog,
      kbUserProfile,
    );

    const exercises = sanitized[0].exercises as Array<{ name: string; targetWeight: string }>;
    expect(exercises.length).toBeGreaterThan(0);

    for (const ex of exercises) {
      const catItem = safeCatalog.find((c) => c.name === ex.name);
      expect(
        isExerciseCompatibleWithEquipment(
          ex.name,
          catItem?.equipment || '',
          kbUserProfile.equipment,
        ),
      ).toBe(true);
      expect(ex.name.toLowerCase()).not.toContain('dumbbell');
    }

    const kbGoblet = exercises.find((e) => e.name === 'Goblet Squats Kettlebell');
    const kbTwist = exercises.find((e) => e.name === 'Kettlebell Russian Twists');
    const kbTricep = exercises.find((e) => e.name === 'Kettlebell Tricep Extensions');
    expect(kbGoblet?.targetWeight).toBe('16 kg (35 lbs)');
    expect(kbTwist?.targetWeight).toBe('8 kg (18 lbs)');
    expect(kbTricep?.targetWeight).toBe('8 kg (18 lbs)');
  });
});

