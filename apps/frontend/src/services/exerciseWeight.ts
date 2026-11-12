/**
 * Exercise Weight & Resistance Resolver
 * Resolves appropriate weights for each exercise based on sports science,
 * equipment type (Dumbbell, Barbell, Kettlebell, Band, Bodyweight), and exercise biomechanics.
 */

function parseOwnedSizes(
  userEquipment: string[] | undefined,
  keyword: 'kettlebell' | 'dumbbell',
  fallbackUnit: 'kg' | 'lbs',
): { sizes: number[]; unit: 'kg' | 'lbs' } {
  const sizes: number[] = [];
  let detectedUnit: 'kg' | 'lbs' = fallbackUnit;
  for (const eq of userEquipment || []) {
    const raw = String(eq || '');
    const lower = raw.toLowerCase();
    if (!lower.includes(keyword)) continue;
    const paren = raw.match(/\((?:sizes|pairs of)\s*:?\s*([^)]+)\)/i) || raw.match(/\(([^)]+)\)/);
    if (!paren) continue;
    const inner = paren[1];
    if (inner.toLowerCase().includes('lbs') || /\blb\b/i.test(inner)) detectedUnit = 'lbs';
    else if (inner.toLowerCase().includes('kg')) detectedUnit = 'kg';
    for (const part of inner.split(',')) {
      const m = part.match(/(\d+(?:\.\d+)?)/);
      if (m) {
        const val = Number(m[1]);
        if (Number.isFinite(val) && val > 0) sizes.push(val);
      }
    }
  }
  return {
    sizes: Array.from(new Set(sizes)).sort((a, b) => a - b),
    unit: detectedUnit,
  };
}

function closestOwnedSize(idealKg: number, sizes: number[], unit: 'kg' | 'lbs'): string {
  const target = unit === 'lbs' ? idealKg * 2.20462 : idealKg;
  let best = sizes[0];
  let bestDiff = Math.abs(target - best);
  for (let i = 1; i < sizes.length; i++) {
    const diff = Math.abs(target - sizes[i]);
    if (diff < bestDiff) {
      best = sizes[i];
      bestDiff = diff;
    }
  }
  if (unit === 'lbs') {
    return `${best} lbs (${Math.max(1, Math.round(best * 0.453592))} kg)`;
  }
  return `${best} kg (${Math.max(1, Math.round(best * 2.20462))} lbs)`;
}

export function resolveExerciseWeight(
  name: string = '',
  explicitWeight?: string | null,
  userEquipment?: string[],
  weightUnit: 'kg' | 'lbs' = 'kg',
): string {
  const cleanName = (name || '').toLowerCase().trim();
  const rawWeight = (explicitWeight || '').trim();

  const isExplicitlyNonDumbbell =
    cleanName.includes('bodyweight') ||
    cleanName.includes('kettlebell') ||
    cleanName.includes('kb ') ||
    cleanName.includes('barbell') ||
    cleanName.includes('bb ') ||
    cleanName.includes('band');

  const isBarbell = cleanName.includes('barbell') || cleanName.includes('bb ');
  const isDumbbell =
    !isExplicitlyNonDumbbell &&
    (cleanName.includes('dumbbell') ||
      cleanName.includes('db ') ||
      cleanName.includes('bulgarian') ||
      cleanName.includes('hammer curl') ||
      cleanName.includes('skull') ||
      cleanName.includes('tricep extension'));
  const isKettlebell =
    !isDumbbell &&
    (cleanName.includes('kettlebell') ||
      cleanName.includes('kb ') ||
      cleanName.includes('goblet'));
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
    let idealKg = 10;
    if (cleanName.includes('lateral raise')) idealKg = 6;
    else if (cleanName.includes('bicep curl') || cleanName.includes('hammer curl') || cleanName.includes('curl')) idealKg = 10;
    else if (cleanName.includes('shoulder press') || cleanName.includes('overhead press')) idealKg = 12;
    else if (cleanName.includes('bench press') || cleanName.includes('chest press')) idealKg = 16;
    else if (cleanName.includes('row')) idealKg = 14;
    else if (cleanName.includes('squat') || cleanName.includes('deadlift') || cleanName.includes('romanian')) idealKg = 16;
    else if (cleanName.includes('lunge') || cleanName.includes('split squat') || cleanName.includes('step')) idealKg = 10;
    else if (cleanName.includes('tricep') || cleanName.includes('extension') || cleanName.includes('skull crusher')) idealKg = 8;
    else if (cleanName.includes('shrug')) idealKg = 16;

    const ownedDb = parseOwnedSizes(userEquipment, 'dumbbell', weightUnit);
    if (ownedDb.sizes.length > 0) {
      return closestOwnedSize(idealKg, ownedDb.sizes, ownedDb.unit);
    }
    return `${idealKg} kg (${Math.round(idealKg * 2.2)} lbs)`;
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
    let idealKbKg = 12;
    if (cleanName.includes('swing') || cleanName.includes('squat') || cleanName.includes('goblet') || cleanName.includes('deadlift')) {
      idealKbKg = 16;
    } else if (cleanName.includes('press') || cleanName.includes('row') || cleanName.includes('lunge') || cleanName.includes('bulgarian') || cleanName.includes('calf')) {
      idealKbKg = 12;
    } else if (cleanName.includes('tricep') || cleanName.includes('extension') || cleanName.includes('twist') || cleanName.includes('halo')) {
      idealKbKg = 8;
    }

    const ownedKb = parseOwnedSizes(userEquipment, 'kettlebell', weightUnit);
    if (ownedKb.sizes.length > 0) {
      return closestOwnedSize(idealKbKg, ownedKb.sizes, ownedKb.unit);
    }
    return `${idealKbKg} kg (${Math.round(idealKbKg * 2.2)} lbs)`;
  }

  // Resistance Band Movements
  if (isBanded) {
    if (cleanName.includes('glute') || cleanName.includes('squat') || cleanName.includes('walk')) return 'Heavy Band';
    if (cleanName.includes('lateral raise') || cleanName.includes('pull-apart') || cleanName.includes('pull apart') || cleanName.includes('face pull')) return 'Light Band';
    return 'Medium Band';
  }

  // Bodyweight Movements (Calisthenics, Core, Cardio)
  return 'Bodyweight';
}
