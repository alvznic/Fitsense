import {
  calibrateExerciseTargetWeight,
  isExerciseCompatibleWithEquipment,
  parseOwnedEquipmentWeights,
} from './equipment-constraints.util';

describe('equipment-constraints.util', () => {
  const kettlebellBandBodyweight = [
    'Bodyweight only',
    'Resistance Bands',
    'Kettlebells (Sizes: 8, 16 kg)',
  ];

  describe('parseOwnedEquipmentWeights', () => {
    it('parses Kettlebell sizes in kg and lbs accurately', () => {
      const kgParsed = parseOwnedEquipmentWeights(
        ['Bodyweight only', 'Resistance Bands', 'Kettlebells (Sizes: 16, 8 kg)'],
        'kg',
      );
      expect(kgParsed.kettlebellSizes).toEqual([8, 16]);
      expect(kgParsed.kettlebellUnit).toBe('kg');

      const lbsParsed = parseOwnedEquipmentWeights(
        ['Kettlebells (Sizes: 18, 26 lbs)'],
        'lbs',
      );
      expect(lbsParsed.kettlebellSizes).toEqual([18, 26]);
      expect(lbsParsed.kettlebellUnit).toBe('lbs');
    });
  });

  describe('isExerciseCompatibleWithEquipment', () => {
    it('rejects explicit and implicit dumbbell exercises when user lacks dumbbells', () => {
      const blockedDumbbellExercises = [
        { name: 'Dumbbell Bicep Curls', eq: 'Dumbbells' },
        { name: 'Dumbbell Lateral Raises', eq: 'Dumbbells' },
        { name: 'Dumbbell Shoulder Press', eq: 'Dumbbells' },
        { name: 'Dumbbell Goblet Squats', eq: 'Dumbbells' },
        { name: 'Dumbbell Bulgarian Split Squats', eq: 'Dumbbells' },
        { name: 'Dumbbell Forward Lunges', eq: 'Dumbbells' },
        { name: 'Dumbbell Hammer Curls', eq: 'Dumbbells' },
        { name: 'Dumbbell Skull Crushers', eq: 'Dumbbells' },
        { name: 'Dumbbell Tricep Extensions', eq: 'Dumbbells' },
        { name: 'Bulgarian Split Squats', eq: 'Bodyweight' },
        { name: 'Hammer Curls', eq: 'Free Weights' },
        { name: 'Skull Crushers', eq: 'Free Weights' },
        { name: 'Tricep Extensions', eq: 'Free Weights' },
      ];

      for (const item of blockedDumbbellExercises) {
        expect(
          isExerciseCompatibleWithEquipment(item.name, item.eq, kettlebellBandBodyweight),
        ).toBe(false);
      }
    });

    it('allows bodyweight, resistance band, and kettlebell exercises including new KB/BW variants when owned', () => {
      const allowed = [
        { name: 'Bodyweight Push-Ups', eq: 'Bodyweight' },
        { name: 'Bodyweight Squats', eq: 'Bodyweight' },
        { name: 'Bodyweight Forward Lunges', eq: 'Bodyweight' },
        { name: 'Bodyweight Bulgarian Split Squats', eq: 'Bodyweight' },
        { name: 'Resistance Band Bicep Curls', eq: 'Resistance Bands' },
        { name: 'Resistance Band Shoulder Press', eq: 'Resistance Bands' },
        { name: 'Goblet Squats Kettlebell', eq: 'Kettlebell' },
        { name: 'Kettlebell Swings', eq: 'Kettlebell' },
        { name: 'Kettlebell Overhead Press', eq: 'Kettlebell' },
        { name: 'Kettlebell Forward Lunges', eq: 'Kettlebell' },
        { name: 'Kettlebell Reverse Lunges', eq: 'Kettlebell' },
        { name: 'Kettlebell Walking Lunges', eq: 'Kettlebell' },
        { name: 'Kettlebell Bulgarian Split Squats', eq: 'Kettlebell' },
        { name: 'Kettlebell Tricep Extensions', eq: 'Kettlebell' },
        { name: 'Kettlebell Calf Raises', eq: 'Kettlebell' },
      ];

      for (const item of allowed) {
        expect(
          isExerciseCompatibleWithEquipment(item.name, item.eq, kettlebellBandBodyweight),
        ).toBe(true);
      }
    });
  });

  describe('calibrateExerciseTargetWeight', () => {
    const profileKg = {
      weight: 70,
      weightUnit: 'kg',
      fitnessLevel: 3,
      gender: 'Male',
      equipment: kettlebellBandBodyweight,
    };

    it('snaps kettlebell targetWeight strictly to user owned kg sizes instead of arbitrary formula weights', () => {
      const goblet = calibrateExerciseTargetWeight(
        profileKg,
        'Goblet Squats Kettlebell',
        '11 kg (24 lbs)',
      );
      expect(goblet).toBe('16 kg (35 lbs)');

      const twist = calibrateExerciseTargetWeight(
        profileKg,
        'Kettlebell Russian Twists',
        '11 kg (24 lbs)',
      );
      expect(twist).toBe('8 kg (18 lbs)');
    });

    it('respects lbs kettlebell sizes when user saved sizes in lbs', () => {
      const profileLbs = {
        weight: 154,
        weightUnit: 'lbs',
        fitnessLevel: 3,
        gender: 'Male',
        equipment: ['Bodyweight only', 'Kettlebells (Sizes: 18, 26 lbs)'],
      };
      const goblet = calibrateExerciseTargetWeight(
        profileLbs,
        'Goblet Squats Kettlebell',
        '24 lbs',
      );
      expect(goblet).toBe('26 lbs (12 kg)');
    });
  });
});

