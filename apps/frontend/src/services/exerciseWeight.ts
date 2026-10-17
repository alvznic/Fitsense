/**
 * Exercise Weight & Resistance Resolver
 * Resolves appropriate weights for each exercise based on sports science,
 * equipment type (Dumbbell, Barbell, Kettlebell, Band, Bodyweight), and exercise biomechanics.
 */

export function resolveExerciseWeight(name: string = '', explicitWeight?: string | null): string {
  const cleanName = (name || '').toLowerCase().trim();
  const rawWeight = (explicitWeight || '').trim();

  const isDumbbell = cleanName.includes('dumbbell') || cleanName.includes('db ');
  const isBarbell = cleanName.includes('barbell') || cleanName.includes('bb ');
  const isKettlebell = cleanName.includes('kettlebell') || cleanName.includes('kb ');
  const isBanded = cleanName.includes('band');

  // If explicit weight is valid and doesn't mistakenly classify weighted equipment as bodyweight
  if (rawWeight && rawWeight !== 'undefined' && rawWeight !== 'null' && rawWeight !== '') {
    if ((isDumbbell || isBarbell || isKettlebell) && rawWeight.toLowerCase() === 'bodyweight') {
      // Legacy AI or default incorrectly tagged weighted exercise as bodyweight: fall through to calculate realistic weight
    } else {
      return rawWeight;
    }
  }

  // Dumbbell Movements (Calibrated for realistic working sets)
  if (isDumbbell) {
    if (cleanName.includes('lateral raise')) return '6 kg (12 lbs)';
    if (cleanName.includes('bicep curl') || cleanName.includes('hammer curl') || cleanName.includes('curl')) return '10 kg (22 lbs)';
    if (cleanName.includes('shoulder press') || cleanName.includes('overhead press')) return '12 kg (25 lbs)';
    if (cleanName.includes('bench press') || cleanName.includes('chest press')) return '16 kg (35 lbs)';
    if (cleanName.includes('row')) return '14 kg (30 lbs)';
    if (cleanName.includes('squat') || cleanName.includes('deadlift') || cleanName.includes('romanian')) return '16 kg (35 lbs)';
    if (cleanName.includes('lunge') || cleanName.includes('split squat') || cleanName.includes('step')) return '10 kg (22 lbs)';
    if (cleanName.includes('tricep') || cleanName.includes('extension') || cleanName.includes('skull crusher')) return '8 kg (18 lbs)';
    if (cleanName.includes('shrug')) return '16 kg (35 lbs)';
    return '10 kg (22 lbs)';
  }

  // Barbell Movements
  if (isBarbell) {
    if (cleanName.includes('deadlift')) return '60 kg (135 lbs)';
    if (cleanName.includes('squat')) return '50 kg (110 lbs)';
    if (cleanName.includes('bench press')) return '50 kg (110 lbs)';
    if (cleanName.includes('bent-over row') || cleanName.includes('row')) return '40 kg (90 lbs)';
    if (cleanName.includes('overhead press') || cleanName.includes('shoulder press')) return '30 kg (65 lbs)';
    if (cleanName.includes('bicep curl') || cleanName.includes('curl')) return '20 kg (45 lbs)';
    if (cleanName.includes('hip thrust')) return '50 kg (110 lbs)';
    if (cleanName.includes('shrug')) return '50 kg (110 lbs)';
    return '40 kg (90 lbs)';
  }

  // Kettlebell Movements
  if (isKettlebell) {
    if (cleanName.includes('swing')) return '16 kg (35 lbs)';
    if (cleanName.includes('squat') || cleanName.includes('deadlift')) return '16 kg (35 lbs)';
    if (cleanName.includes('press') || cleanName.includes('row')) return '12 kg (25 lbs)';
    if (cleanName.includes('twist') || cleanName.includes('halo')) return '8 kg (18 lbs)';
    return '12 kg (25 lbs)';
  }

  // Resistance Band Movements
  if (isBanded) {
    if (cleanName.includes('glute') || cleanName.includes('squat') || cleanName.includes('walk')) return 'Heavy Band';
    if (cleanName.includes('lateral raise') || cleanName.includes('pull-apart') || cleanName.includes('face pull')) return 'Light Band';
    return 'Medium Band';
  }

  // Goblet Squats
  if (cleanName.includes('goblet squat')) {
    return '16 kg (35 lbs)';
  }

  // Bodyweight Movements (Calisthenics, Core, Cardio)
  return 'Bodyweight';
}
