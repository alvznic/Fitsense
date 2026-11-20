export type WeightUnit = 'kg' | 'lbs';

export interface BarbellPlateSpec {
  weight: number;
  count: number;
  unit: WeightUnit;
}

export interface OwnedEquipmentWeights {
  dumbbellSizes: number[];
  dumbbellUnit: WeightUnit | null;
  kettlebellSizes: number[];
  kettlebellUnit: WeightUnit | null;
  barbellPlates: BarbellPlateSpec[];
  barbellUnit: WeightUnit | null;
}

const KG_TO_LBS = 2.20462;
const LBS_TO_KG = 0.453592;

const IMPLICIT_DUMBBELL_COMPACT_TOKENS = [
  'dumbbell',
  'bulgariansplitsquat',
  'hammercurl',
  'skullcrusher',
  'tricepextension',
  'tricepsextension',
];

function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2)));
}

export function formatDualWeight(value: number, primaryUnit: WeightUnit): string {
  const cleanVal = Number.isInteger(value) ? value : Number(value.toFixed(2));
  if (primaryUnit === 'lbs') {
    const kg = Math.max(1, Math.round(cleanVal * LBS_TO_KG));
    return `${formatNumber(cleanVal)} lbs (${kg} kg)`;
  }
  const lbs = Math.max(1, Math.round(cleanVal * KG_TO_LBS));
  return `${formatNumber(cleanVal)} kg (${lbs} lbs)`;
}

function parseNumberList(raw: string): number[] {
  const values = raw
    .split(',')
    .map((token) => {
      const m = token.match(/(\d+(?:\.\d+)?)/);
      return m ? Number(m[1]) : NaN;
    })
    .filter((n) => Number.isFinite(n) && n > 0);
  return Array.from(new Set(values)).sort((a, b) => a - b);
}

function detectUnitToken(raw: string): WeightUnit | null {
  const lower = (raw || '').toLowerCase();
  if (lower.includes('lbs') || /\blb\b/.test(lower)) return 'lbs';
  if (lower.includes('kg')) return 'kg';
  return null;
}

function findClosestValue(target: number, candidates: number[]): number {
  let best = candidates[0];
  let bestDiff = Math.abs(target - best);
  for (let i = 1; i < candidates.length; i++) {
    const candidate = candidates[i];
    const diff = Math.abs(target - candidate);
    if (diff < bestDiff) {
      best = candidate;
      bestDiff = diff;
    }
  }
  return best;
}

/**
 * Parses serialized user equipment strings such as
 * "Kettlebells (Sizes: 8, 12, 16 kg)", "Dumbbells (Pairs of 4, 8 kg)",
 * and "Barbells (Plates: 2x5kg, 2x10kg)".
 */
export function parseOwnedEquipmentWeights(
  rawEquipment?: string[] | string | null,
  fallbackUnit?: string | null,
): OwnedEquipmentWeights {
  const defaultUnit: WeightUnit =
    String(fallbackUnit || '').trim().toLowerCase() === 'lbs' ? 'lbs' : 'kg';

  const items: string[] = Array.isArray(rawEquipment)
    ? rawEquipment.map((item) => String(item || '').trim()).filter(Boolean)
    : typeof rawEquipment === 'string'
      ? rawEquipment
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
      : [];

  let dumbbellSizes: number[] = [];
  let dumbbellUnit: WeightUnit | null = null;
  let kettlebellSizes: number[] = [];
  let kettlebellUnit: WeightUnit | null = null;
  const barbellPlates: BarbellPlateSpec[] = [];
  let barbellUnit: WeightUnit | null = null;

  for (const eq of items) {
    const lower = eq.toLowerCase();

    if (lower.includes('kettlebell')) {
      const sizesMatch = eq.match(/sizes\s*:\s*([^)]+)/i) || eq.match(/\(([^)]+)\)/);
      if (sizesMatch) {
        const inner = sizesMatch[1];
        const parsed = parseNumberList(inner);
        if (parsed.length > 0) {
          kettlebellSizes = Array.from(new Set([...kettlebellSizes, ...parsed])).sort((a, b) => a - b);
          kettlebellUnit = detectUnitToken(inner) || detectUnitToken(eq) || kettlebellUnit || defaultUnit;
        }
      }
    }

    if (lower.includes('dumbbell')) {
      const pairsMatch = eq.match(/pairs\s*of\s*([^)]+)/i) || eq.match(/\(([^)]+)\)/);
      if (pairsMatch) {
        const inner = pairsMatch[1];
        const parsed = parseNumberList(inner);
        if (parsed.length > 0) {
          dumbbellSizes = Array.from(new Set([...dumbbellSizes, ...parsed])).sort((a, b) => a - b);
          dumbbellUnit = detectUnitToken(inner) || detectUnitToken(eq) || dumbbellUnit || defaultUnit;
        }
      }
    }

    if (lower.includes('barbell') && lower.includes('plates')) {
      const platesMatch = eq.match(/plates\s*:\s*([^)]+)/i);
      if (platesMatch) {
        const inner = platesMatch[1];
        const detected = detectUnitToken(inner) || detectUnitToken(eq) || defaultUnit;
        barbellUnit = barbellUnit || detected;
        const tokenMatches = inner.matchAll(/(\d+)\s*x\s*(\d+(?:\.\d+)?)\s*(kg|lbs|lb)?/gi);
        for (const m of tokenMatches) {
          const count = Number(m[1]);
          const weight = Number(m[2]);
          const unit: WeightUnit = m[3]
            ? detectUnitToken(m[3]) || detected
            : detected;
          if (Number.isFinite(count) && count > 0 && Number.isFinite(weight) && weight > 0) {
            barbellPlates.push({ count, weight, unit });
          }
        }
      }
    }
  }

  return {
    dumbbellSizes,
    dumbbellUnit,
    kettlebellSizes,
    kettlebellUnit,
    barbellPlates,
    barbellUnit,
  };
}

/**
 * Verifies whether an exercise can be performed using the user's selected equipment.
 */
export function isExerciseCompatibleWithEquipment(
  exerciseName: string,
  itemEquipment: string,
  userEquipment: string[] | string | null | undefined,
): boolean {
  const userEquip = (
    Array.isArray(userEquipment)
      ? userEquipment
      : typeof userEquipment === 'string'
        ? userEquipment.split(',')
        : []
  )
    .map((e) => String(e || '').trim().toLowerCase())
    .filter(Boolean);

  const isFullGym =
    userEquip.length === 0 ||
    userEquip.some((e) => e.includes('full gym') || e.includes('commercial gym') || e === 'all');
  if (isFullGym) return true;

  const eq = (itemEquipment || '').toLowerCase();
  const compactName = (exerciseName || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  const hasDumbbell = userEquip.some((e) => e.includes('dumbbell'));
  const hasBarbell = userEquip.some((e) => e.includes('barbell'));
  const hasKettlebell = userEquip.some((e) => e.includes('kettlebell'));
  const hasBand = userEquip.some((e) => e.includes('band'));
  const hasPullUpBar = userEquip.some(
    (e) => e.includes('pull-up') || e.includes('pull up') || e === 'bar',
  );

  const needsPullUpBar =
    eq.includes('pull-up') ||
    eq.includes('pull up') ||
    compactName.includes('pullup') ||
    compactName.includes('chinup') ||
    compactName.includes('hanginglegraise');

  const explicitlyNonDumbbell =
    compactName.includes('kettlebell') ||
    compactName.includes('bodyweight') ||
    compactName.includes('barbell') ||
    compactName.includes('band') ||
    eq.includes('kettlebell') ||
    eq.includes('barbell') ||
    eq.includes('band') ||
    eq.includes('pull-up') ||
    eq.includes('pull up');

  const needsDumbbell =
    eq.includes('dumbbell') ||
    (!explicitlyNonDumbbell &&
      IMPLICIT_DUMBBELL_COMPACT_TOKENS.some((tok) => compactName.includes(tok)));
  const needsBarbell = eq.includes('barbell') || compactName.includes('barbell');
  const needsKettlebell =
    eq.includes('kettlebell') ||
    (!needsDumbbell && (compactName.includes('kettlebell') || compactName.includes('goblet')));
  const needsBand = eq.includes('band') || compactName.includes('band');

  if (needsPullUpBar && !hasPullUpBar) return false;
  if (needsBarbell && !hasBarbell) return false;
  if (needsDumbbell && !hasDumbbell) return false;
  if (needsKettlebell && !hasKettlebell) return false;
  if (needsBand && !hasBand) return false;

  return true;
}

function extractSuggestedWeightInUnit(
  suggestedWeight: string | null | undefined,
  targetUnit: WeightUnit,
): number | null {
  const text = String(suggestedWeight || '').trim();
  if (!text) return null;

  const unitMatches = Array.from(text.matchAll(/(\d+(?:\.\d+)?)\s*(kg|lbs|lb)\b/gi));
  for (const m of unitMatches) {
    const val = Number(m[1]);
    const u: WeightUnit = detectUnitToken(m[2]) || targetUnit;
    if (Number.isFinite(val) && val > 0 && u === targetUnit) {
      return val;
    }
  }

  if (unitMatches.length > 0) {
    const val = Number(unitMatches[0][1]);
    const u: WeightUnit = detectUnitToken(unitMatches[0][2]) || 'kg';
    if (Number.isFinite(val) && val > 0) {
      return u === targetUnit
        ? val
        : targetUnit === 'lbs'
          ? val * KG_TO_LBS
          : val * LBS_TO_KG;
    }
  }

  const bare = text.match(/(\d+(?:\.\d+)?)/);
  if (bare) {
    const val = Number(bare[1]);
    if (Number.isFinite(val) && val > 0) return val;
  }
  return null;
}

function snapToOwnedWeight(params: {
  idealKg: number;
  ownedSizes: number[];
  ownedUnit: WeightUnit;
  suggestedWeight?: string | null;
}): string {
  const { idealKg, ownedSizes, ownedUnit, suggestedWeight } = params;
  const idealInOwnedUnit = ownedUnit === 'lbs' ? idealKg * KG_TO_LBS : idealKg;
  const minOwned = ownedSizes[0];
  const maxOwned = ownedSizes[ownedSizes.length - 1];

  const suggestedInUnit = extractSuggestedWeightInUnit(suggestedWeight, ownedUnit);
  if (suggestedInUnit !== null) {
    const exactMatch = ownedSizes.find((s) => Math.abs(s - suggestedInUnit) < 0.15);
    const maxSane = Math.max(idealInOwnedUnit * 1.65, minOwned);
    const minSane = Math.min(idealInOwnedUnit * 0.45, maxOwned);
    if (exactMatch !== undefined && exactMatch <= maxSane && exactMatch >= minSane) {
      return formatDualWeight(exactMatch, ownedUnit);
    }
  }

  const chosen = findClosestValue(idealInOwnedUnit, ownedSizes);
  return formatDualWeight(chosen, ownedUnit);
}

export function computeAchievableBarbellLoads(plates: BarbellPlateSpec[], unit: WeightUnit): number[] {
  const bar = unit === 'lbs' ? 45 : 20;
  let sums = new Set<number>([0]);

  for (const plate of plates) {
    const pairCount = Math.floor(plate.count / 2);
    if (pairCount <= 0) continue;
    const plateVal =
      plate.unit === unit
        ? plate.weight
        : unit === 'lbs'
          ? Math.round(plate.weight * KG_TO_LBS * 2) / 2
          : Math.round(plate.weight * LBS_TO_KG * 2) / 2;

    const next = new Set<number>();
    for (const existing of sums) {
      for (let k = 0; k <= pairCount; k++) {
        next.add(Number((existing + 2 * k * plateVal).toFixed(2)));
      }
    }
    sums = next;
  }

  return Array.from(sums)
    .map((s) => Number((bar + s).toFixed(2)))
    .sort((a, b) => a - b);
}

/**
 * Calibrates and snaps exercise targetWeight using sports science AND the user's
 * actual owned kettlebell, dumbbell, and barbell equipment weights.
 */
export function calibrateExerciseTargetWeight(
  customerProfile: any,
  exerciseName: string,
  suggestedWeight?: string | null,
): string {
  const fitnessLevel = Number(customerProfile?.fitnessLevel) || 3;
  const rawWeight = Number(customerProfile?.weight) || 70;
  const prefUnit: WeightUnit =
    String(customerProfile?.weightUnit || '').trim().toLowerCase() === 'lbs' ? 'lbs' : 'kg';
  const gender = String(customerProfile?.gender || 'Any');

  const userWeightKg = Math.round(prefUnit === 'lbs' ? rawWeight * LBS_TO_KG : rawWeight);
  const fitnessFactor = 0.8 + (fitnessLevel - 1) * 0.12;
  const genderFactor = gender.toLowerCase() === 'female' ? 0.72 : 1.0;
  const multiplier = fitnessFactor * genderFactor;

  const dbIsoKg = Math.max(2, Math.round(userWeightKg * 0.06 * multiplier));
  const dbCmpKg = Math.max(6, Math.round(userWeightKg * 0.16 * multiplier));
  const bbCmpKg = Math.max(20, Math.round(userWeightKg * 0.65 * multiplier));
  const kbCmpKg = Math.max(8, Math.round(userWeightKg * 0.18 * multiplier));

  const owned = parseOwnedEquipmentWeights(customerProfile?.equipment, prefUnit);
  const clean = (exerciseName || '').toLowerCase();

  if (clean.includes('band')) {
    const sugLower = String(suggestedWeight || '').trim().toLowerCase();
    if (sugLower === 'light band' || sugLower === 'medium band' || sugLower === 'heavy band') {
      return sugLower.replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
    if (clean.includes('glute') || clean.includes('walk') || clean.includes('squat')) {
      return 'Medium Band';
    }
    if (
      clean.includes('pull apart') ||
      clean.includes('face pull') ||
      clean.includes('lateral raise') ||
      clean.includes('bicep curl')
    ) {
      return 'Light Band';
    }
    return 'Medium Band';
  }

  if (clean.includes('barbell')) {
    if (owned.barbellPlates.length > 0) {
      const unit = owned.barbellUnit || prefUnit;
      const achievable = computeAchievableBarbellLoads(owned.barbellPlates, unit);
      if (achievable.length > 0) {
        return snapToOwnedWeight({
          idealKg: bbCmpKg,
          ownedSizes: achievable,
          ownedUnit: unit,
          suggestedWeight,
        });
      }
    }
    return formatDualWeight(prefUnit === 'lbs' ? Math.round(bbCmpKg * KG_TO_LBS) : bbCmpKg, prefUnit);
  }

  const isExplicitlyNonDumbbellWeight =
    clean.includes('bodyweight') ||
    clean.includes('kettlebell') ||
    clean.includes('barbell') ||
    clean.includes('band');

  const isImplicitDumbbell =
    clean.includes('dumbbell') ||
    (!isExplicitlyNonDumbbellWeight &&
      (clean.includes('bulgarian') ||
        clean.includes('hammer curl') ||
        clean.includes('skull') ||
        clean.includes('tricep extension')));

  if (isImplicitDumbbell) {
    const isIso =
      clean.includes('curl') ||
      (clean.includes('raise') && !clean.includes('calf')) ||
      clean.includes('skull') ||
      clean.includes('tricep');
    const idealKg = isIso ? dbIsoKg : dbCmpKg;

    if (owned.dumbbellSizes.length > 0) {
      return snapToOwnedWeight({
        idealKg,
        ownedSizes: owned.dumbbellSizes,
        ownedUnit: owned.dumbbellUnit || prefUnit,
        suggestedWeight,
      });
    }
    return formatDualWeight(prefUnit === 'lbs' ? Math.round(idealKg * KG_TO_LBS) : idealKg, prefUnit);
  }

  if (clean.includes('kettlebell') || clean.includes('goblet')) {
    let idealKbKg = kbCmpKg;
    if (clean.includes('twist') || clean.includes('halo')) {
      idealKbKg = Math.max(4, Math.round(kbCmpKg * 0.58));
    } else if (clean.includes('tricep') || clean.includes('extension')) {
      idealKbKg = Math.max(4, Math.round(kbCmpKg * 0.68));
    } else if (clean.includes('overhead') || clean.includes('press')) {
      idealKbKg = Math.max(6, Math.round(kbCmpKg * 0.78));
    } else if (
      clean.includes('goblet') ||
      clean.includes('squat') ||
      clean.includes('swing') ||
      clean.includes('deadlift') ||
      clean.includes('romanian')
    ) {
      idealKbKg = Math.max(8, Math.round(kbCmpKg * 1.18));
    }

    if (owned.kettlebellSizes.length > 0) {
      return snapToOwnedWeight({
        idealKg: idealKbKg,
        ownedSizes: owned.kettlebellSizes,
        ownedUnit: owned.kettlebellUnit || prefUnit,
        suggestedWeight,
      });
    }
    return formatDualWeight(
      prefUnit === 'lbs' ? Math.round(idealKbKg * KG_TO_LBS) : idealKbKg,
      prefUnit,
    );
  }

  return 'Bodyweight';
}

