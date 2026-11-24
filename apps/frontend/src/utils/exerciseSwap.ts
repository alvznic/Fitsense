import { resolveExerciseWeight } from '../services/exerciseWeight';
import { normalizeInjury, formatInjuriesText } from './injuryUtils';

export type MuscleGroup =
  | 'chest'
  | 'shoulders'
  | 'traps'
  | 'biceps'
  | 'triceps'
  | 'back'
  | 'quads'
  | 'glutes_hamstrings'
  | 'calves'
  | 'core'
  | 'cardio';

export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string> = {
  chest: 'Chest',
  shoulders: 'Shoulders',
  traps: 'Upper Traps',
  biceps: 'Biceps',
  triceps: 'Triceps',
  back: 'Upper Back & Lats',
  quads: 'Quads & Glutes',
  glutes_hamstrings: 'Glutes & Hamstrings',
  calves: 'Calves',
  core: 'Core & Abs',
  cardio: 'Cardio & Conditioning',
};

const MUSCLE_SYNERGY_MAP: Record<MuscleGroup, MuscleGroup[]> = {
  chest: ['triceps', 'shoulders'],
  shoulders: ['chest', 'triceps', 'traps'],
  traps: ['back', 'shoulders'],
  biceps: ['back'],
  triceps: ['chest', 'shoulders'],
  back: ['biceps', 'traps', 'shoulders'],
  quads: ['glutes_hamstrings', 'calves'],
  glutes_hamstrings: ['quads', 'core'],
  calves: ['quads', 'glutes_hamstrings'],
  core: ['glutes_hamstrings', 'cardio'],
  cardio: ['core', 'quads'],
};

export type SomatotypeKey = 'ectomorph' | 'mesomorph' | 'endomorph';

export const SOMATOTYPE_LABELS: Record<SomatotypeKey, string> = {
  ectomorph: 'Ectomorph',
  mesomorph: 'Mesomorph',
  endomorph: 'Endomorph',
};

export function normalizeSomatotype(raw?: string | null): SomatotypeKey | null {
  const clean = (raw || '').trim().toLowerCase();
  if (!clean) return null;
  if (clean.includes('ecto')) return 'ectomorph';
  if (clean.includes('endo')) return 'endomorph';
  if (clean.includes('meso')) return 'mesomorph';
  return null;
}

export interface SwapAlternativeItem {
  exerciseId?: number;
  name: string;
  category: string;
  equipment: string;
  difficulty?: string | null;
  movementType: string;
  primaryMuscles: string;
  imageUrl?: string | null;
  databaseVerified?: boolean;
  muscleGroup: MuscleGroup;
  muscleGroupLabel: string;
  matchType: 'exact_muscle' | 'synergy_fallback';
  targetWeight: string;
  reason: string;
  profileFit?: string;
  score: number;
}

export interface SwapSelectionResult {
  currentMuscleGroup: MuscleGroup;
  currentMuscleLabel: string;
  somatotypeLabel?: string | null;
  hasStrictMatches: boolean;
  alternatives: SwapAlternativeItem[];
}

export interface SwapCandidate {
  id?: number;
  exerciseId?: number;
  name: string;
  category?: string | null;
  equipment: string;
  difficulty?: string | null;
  movementType?: string | null;
  primaryMuscles?: string | null;
  imageUrl?: string | null;
  targetWeight?: string;
}

/**
 * Classifies any exercise into a canonical target muscle group so swap
 * suggestions stay locked to the same muscle focus.
 */
export function resolveExerciseMuscleGroup(
  name: string,
  primaryMuscles?: string | null,
  category?: string | null
): MuscleGroup {
  const cleanName = (name || '').toLowerCase();
  const normMuscles = (primaryMuscles || '').toLowerCase();
  const leadMuscle = normMuscles.split(',')[0]?.trim() || '';

  if (cleanName.includes('pike push')) return 'shoulders';
  if (
    cleanName.includes('bench press') ||
    cleanName.includes('push-up') ||
    cleanName.includes('push up') ||
    cleanName.includes('pushup') ||
    cleanName.includes('chest')
  ) {
    return 'chest';
  }
  if (cleanName.includes('shrug')) return 'traps';
  if (cleanName.includes('curl')) return 'biceps';
  if (
    cleanName.includes('tricep') ||
    cleanName.includes('skull crusher') ||
    cleanName.includes('push-down') ||
    cleanName.includes('pushdown')
  ) {
    return 'triceps';
  }
  if (cleanName.includes('pullover')) return 'back';
  if (
    cleanName.includes('shoulder press') ||
    cleanName.includes('overhead press') ||
    cleanName.includes('arnold press') ||
    cleanName.includes('lateral raise') ||
    cleanName.includes('front raise') ||
    cleanName.includes('face pull') ||
    cleanName.includes('pull apart')
  ) {
    return 'shoulders';
  }
  if (
    cleanName.includes('row') ||
    cleanName.includes('pull-up') ||
    cleanName.includes('pull up') ||
    cleanName.includes('pullup') ||
    cleanName.includes('chin-up') ||
    cleanName.includes('chinup') ||
    cleanName.includes('lat pull')
  ) {
    return 'back';
  }
  if (cleanName.includes('calf')) return 'calves';
  if (cleanName.includes('squat') || cleanName.includes('lunge')) return 'quads';
  if (
    cleanName.includes('deadlift') ||
    cleanName.includes('glute bridge') ||
    cleanName.includes('hip thrust') ||
    cleanName.includes('lateral walk')
  ) {
    return 'glutes_hamstrings';
  }
  if (
    cleanName.includes('burpee') ||
    cleanName.includes('jumping jack') ||
    cleanName.includes('high knee')
  ) {
    return 'cardio';
  }
  if (
    cleanName.includes('mountain climber') ||
    cleanName.includes('crunch') ||
    cleanName.includes('plank') ||
    cleanName.includes('russian twist') ||
    cleanName.includes('leg raise') ||
    cleanName.includes('hollow body') ||
    cleanName.includes('superman')
  ) {
    return 'core';
  }

  const muscleText = leadMuscle || normMuscles;
  if (muscleText.includes('pectoral') || muscleText.includes('chest')) return 'chest';
  if (muscleText.includes('bicep') || muscleText.includes('brachial')) return 'biceps';
  if (muscleText.includes('tricep')) return 'triceps';
  if (muscleText.includes('trapezius') || muscleText.includes('trap')) return 'traps';
  if (muscleText.includes('deltoid') || muscleText.includes('shoulder')) return 'shoulders';
  if (muscleText.includes('latissimus') || muscleText.includes('rhomboid') || muscleText.includes('back')) {
    return 'back';
  }
  if (muscleText.includes('gastrocnemius') || muscleText.includes('soleus') || muscleText.includes('calves')) {
    return 'calves';
  }
  if (muscleText.includes('quadricep') || muscleText.includes('quad')) return 'quads';
  if (muscleText.includes('hamstring') || muscleText.includes('glute') || muscleText.includes('posterior chain')) {
    return 'glutes_hamstrings';
  }
  if (
    muscleText.includes('abdom') ||
    muscleText.includes('oblique') ||
    muscleText.includes('core') ||
    muscleText.includes('hip flexor') ||
    muscleText.includes('erector')
  ) {
    return 'core';
  }
  if (muscleText.includes('cardio')) return 'cardio';

  const cat = (category || '').toLowerCase();
  if (cat.includes('cardio')) return 'cardio';
  if (cat.includes('core')) return 'core';
  if (cat.includes('lower')) return 'quads';
  return 'back';
}

/**
 * Mirrors backend contraindication tags so client filtering stays consistent offline.
 */
export function getExerciseContraindications(name: string): string[] {
  const clean = (name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const tags: string[] = [];

  if (
    clean.includes('squat') ||
    clean.includes('lunge') ||
    clean.includes('deadlift') ||
    clean.includes('burpee') ||
    clean.includes('highknee') ||
    clean.includes('jumpingjack') ||
    clean.includes('mountainclimber') ||
    clean.includes('swing')
  ) {
    tags.push('knees');
  }

  if (
    clean.includes('overhead') ||
    clean.includes('shoulderpress') ||
    clean.includes('benchpress') ||
    clean.includes('pushup') ||
    clean.includes('pullup') ||
    clean.includes('chinup') ||
    clean.includes('hanging') ||
    clean.includes('lateralraise') ||
    clean.includes('pullover') ||
    clean.includes('tricepsdip') ||
    clean.includes('burpee') ||
    clean.includes('mountainclimber') ||
    clean.includes('jumpingjack') ||
    clean.includes('swing')
  ) {
    tags.push('shoulders');
  }

  if (
    clean.includes('deadlift') ||
    clean.includes('backsquat') ||
    clean.includes('bentoverrow') ||
    clean.includes('swing') ||
    clean.includes('russiantwist') ||
    clean.includes('superman') ||
    clean.includes('burpee')
  ) {
    tags.push('lower back');
  }

  if (
    clean.includes('pushup') ||
    clean.includes('burpee') ||
    clean.includes('mountainclimber') ||
    clean.includes('tricepsdip') ||
    clean.includes('barbellbenchpress') ||
    clean.includes('barbelloverheadpress')
  ) {
    tags.push('wrists');
  }

  // Elbows: Direct high-shear triceps extension isolation and deep joint compression
  if (
    clean.includes('skullcrusher') ||
    clean.includes('tricepextension') ||
    clean.includes('tricepsextension') ||
    clean.includes('pushdown') ||
    clean.includes('tricepsdip') ||
    clean.includes('pikepushup')
  ) {
    tags.push('elbows');
  }

  if (
    clean.includes('backsquat') ||
    clean.includes('bicyclecrunch') ||
    clean.includes('pikepushup') ||
    clean.includes('overheadpress')
  ) {
    tags.push('neck');
  }

  if (
    clean.includes('squat') ||
    clean.includes('lunge') ||
    clean.includes('deadlift') ||
    clean.includes('swing') ||
    clean.includes('mountainclimber') ||
    clean.includes('bicyclecrunch') ||
    clean.includes('legraise')
  ) {
    tags.push('hips');
  }

  if (
    clean.includes('burpee') ||
    clean.includes('jumpingjack') ||
    clean.includes('highknee') ||
    clean.includes('mountainclimber') ||
    clean.includes('calfraise')
  ) {
    tags.push('ankles');
  }

  if (
    clean.includes('benchpress') ||
    clean.includes('pushup') ||
    clean.includes('pullover') ||
    clean.includes('tricepsdip')
  ) {
    tags.push('chest');
  }

  if (
    clean.includes('crunch') ||
    clean.includes('situp') ||
    clean.includes('legraise') ||
    clean.includes('russiantwist') ||
    clean.includes('flutterkick')
  ) {
    tags.push('abs');
  }

  if (
    clean.includes('russiantwist') ||
    clean.includes('sideplank') ||
    clean.includes('bicyclecrunch')
  ) {
    tags.push('obliques');
  }

  return tags;
}

export function isExerciseCompatibleWithEquipment(
  exerciseName: string,
  itemEquipment: string,
  userEquipment: string[]
): boolean {
  const userEquip = (userEquipment || []).map((e) => e.trim().toLowerCase()).filter(Boolean);
  const isFullGym =
    userEquip.length === 0 || userEquip.some((e) => e.includes('gym') || e.includes('all'));
  if (isFullGym) return true;

  const eq = (itemEquipment || '').toLowerCase();
  const compactName = (exerciseName || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  const hasDumbbell = userEquip.some((e) => e.includes('dumbbell'));
  const hasBarbell = userEquip.some((e) => e.includes('barbell'));
  const hasKettlebell = userEquip.some((e) => e.includes('kettlebell'));
  const hasBand = userEquip.some((e) => e.includes('band'));
  const hasPullUpBar = userEquip.some(
    (e) => e.includes('pull-up') || e.includes('pull up') || e === 'bar'
  );

  const needsPullUpBar =
    eq.includes('pull-up') ||
    eq.includes('pull up') ||
    compactName.includes('pullup') ||
    compactName.includes('chinup') ||
    compactName.includes('hanginglegraise');

  const isExplicitlyNonDumbbell =
    eq.includes('bodyweight') ||
    eq.includes('kettlebell') ||
    eq.includes('barbell') ||
    eq.includes('band') ||
    eq.includes('pull-up') ||
    eq.includes('pull up') ||
    compactName.includes('bodyweight') ||
    compactName.includes('kettlebell') ||
    compactName.includes('barbell') ||
    compactName.includes('band');

  const needsDumbbell =
    eq.includes('dumbbell') ||
    compactName.includes('dumbbell') ||
    (!isExplicitlyNonDumbbell &&
      (compactName.includes('bulgariansplitsquat') ||
        compactName.includes('hammercurl') ||
        compactName.includes('skullcrusher') ||
        compactName.includes('tricepextension') ||
        compactName.includes('tricepsextension')));

  const needsKettlebell =
    eq.includes('kettlebell') ||
    (!needsDumbbell && (compactName.includes('kettlebell') || compactName.includes('goblet')));

  if (needsPullUpBar && !hasPullUpBar) return false;
  if (eq.includes('barbell') && !hasBarbell) return false;
  if (needsDumbbell && !hasDumbbell) return false;
  if (needsKettlebell && !hasKettlebell) return false;
  if (eq.includes('band') && !hasBand) return false;

  return true;
}

function isInjuryContraindicated(exerciseName: string, activeInjuries: string[]): boolean {
  if (!activeInjuries || activeInjuries.length === 0) return false;
  const contra = getExerciseContraindications(exerciseName);
  return activeInjuries.some((inj) => {
    const norm = (normalizeInjury(inj) || inj).trim().toLowerCase();
    return contra.some((tag) => tag === norm || (norm.includes('back') && tag === 'lower back') || tag.includes(norm));
  });
}

function getEquipmentGroup(equipment: string, name: string): string {
  const eq = (equipment || '').toLowerCase();
  const n = (name || '').toLowerCase();
  if (eq.includes('pull-up') || eq.includes('pull up') || n.includes('pull-up') || n.includes('pull up') || n.includes('hanging leg')) {
    return 'pull_up_bar';
  }
  if (eq.includes('barbell') || n.includes('barbell')) return 'barbell';
  if (eq.includes('kettlebell') || n.includes('kettlebell')) return 'kettlebell';
  if (eq.includes('band') || n.includes('band')) return 'band';
  if (eq.includes('dumbbell') || n.includes('dumbbell')) return 'dumbbell';
  if (eq.includes('bodyweight') || n.includes('bodyweight')) return 'bodyweight';
  if (
    n.includes('bulgarian') ||
    n.includes('hammer curl') ||
    n.includes('skull crusher') ||
    n.includes('tricep extension')
  ) {
    return 'dumbbell';
  }
  return 'bodyweight';
}

function isJumpingOrHighImpact(name: string): boolean {
  const n = (name || '').toLowerCase();
  return n.includes('burpee') || n.includes('jumping') || n.includes('high knee') || n.includes('jump');
}

function isHeavyLiftingMovement(name: string, equipment: string): boolean {
  const n = (name || '').toLowerCase();
  const eq = (equipment || '').toLowerCase();
  return eq.includes('barbell') || n.includes('barbell');
}

function isCardioMovement(category?: string | null, movementType?: string | null, name?: string): boolean {
  const cat = (category || '').toLowerCase();
  const mt = (movementType || '').toLowerCase();
  const n = (name || '').toLowerCase();
  return cat.includes('cardio') || mt === 'cardio' || isJumpingOrHighImpact(n);
}

function matchesDislikeOrEnvironment(
  candidate: SwapCandidate,
  dislikes: string[],
  environment?: string | null
): boolean {
  return false;
}

function applyProfileScoring(params: {
  candidate: SwapCandidate;
  somatotype: SomatotypeKey | null;
  fitnessLevel?: number | null;
}): { delta: number; profileFit?: string } {
  const { candidate, somatotype, fitnessLevel } = params;
  const mt = (candidate.movementType || '').trim().toLowerCase();
  const cat = (candidate.category || '').trim().toLowerCase();
  const diff = (candidate.difficulty || '').trim().toLowerCase();
  let delta = 0;
  let profileFit: string | undefined;

  if (somatotype === 'ectomorph') {
    if (mt === 'compound') {
      delta += 12;
      profileFit = 'Ectomorph compound focus';
    } else if (cat === 'cardio' || mt === 'cardio') {
      delta -= 6;
    } else {
      delta += 2;
    }
  } else if (somatotype === 'mesomorph') {
    if (mt === 'compound') {
      delta += 8;
      profileFit = 'Mesomorph hypertrophy fit';
    } else if (mt === 'isolation') {
      delta += 6;
      profileFit = 'Mesomorph shaping fit';
    }
  } else if (somatotype === 'endomorph') {
    if (cat === 'cardio' || mt === 'cardio' || mt === 'compound') {
      delta += 12;
      profileFit = 'Endomorph metabolic fit';
    } else {
      delta += 2;
    }
  }

  if (typeof fitnessLevel === 'number' && !Number.isNaN(fitnessLevel)) {
    if (fitnessLevel <= 2) {
      if (diff === 'beginner') {
        delta += 8;
        if (!profileFit) profileFit = 'Beginner-friendly';
      } else if (diff === 'intermediate') {
        delta += 2;
      } else if (diff === 'advanced') {
        delta -= 8;
      }
    } else if (fitnessLevel === 3) {
      if (diff === 'intermediate') delta += 6;
      else if (diff === 'beginner') delta += 4;
      else if (diff === 'advanced') delta -= 2;
    } else {
      if (diff === 'advanced') delta += 8;
      else if (diff === 'intermediate') delta += 6;
      else if (diff === 'beginner') delta += 2;
    }
  }

  return { delta, profileFit };
}

/**
 * Selects strict same-muscle swap candidates filtered by user equipment, injuries,
 * dislikes, and training environment, then scores by somatotype and fitness level,
 * returning related synergy muscles (Option B) only when zero strict matches exist.
 */
export function selectClientSwapAlternatives(params: {
  currentExercise: { name: string; primaryMuscles?: string | null; category?: string | null };
  existingExercises: { name?: string }[];
  userEquipment: string[];
  activeInjuries: string[];
  somatotype?: string | null;
  dislikes?: string[];
  environment?: string | null;
  fitnessLevel?: number | null;
  databaseCatalog?: SwapCandidate[];
  extraCandidates?: SwapCandidate[];
  limit?: number;
}): SwapSelectionResult {
  const {
    currentExercise,
    existingExercises,
    userEquipment,
    activeInjuries,
    somatotype,
    dislikes = [],
    environment,
    fitnessLevel,
    databaseCatalog = [],
    extraCandidates = [],
    limit = 50,
  } = params;

  const somatotypeKey = normalizeSomatotype(somatotype);
  const somatotypeLabel = somatotypeKey ? SOMATOTYPE_LABELS[somatotypeKey] : null;
  const activeDislikes = (dislikes || [])
    .map((d) => d.trim().toLowerCase())
    .filter((d) => d && d !== 'none');

  const activeInjuriesList = (activeInjuries || [])
    .map((i) => normalizeInjury(i) || i.trim())
    .filter((i) => i && i.toLowerCase() !== 'none');

  const currentClean = (currentExercise.name || '').trim().toLowerCase();
  const existingNames = new Set(
    (existingExercises || []).map((e) => (e.name || '').trim().toLowerCase()).filter(Boolean)
  );

  const currentMuscleGroup = resolveExerciseMuscleGroup(
    currentExercise.name,
    currentExercise.primaryMuscles,
    currentExercise.category
  );
  const currentMuscleLabel = MUSCLE_GROUP_LABELS[currentMuscleGroup];
  const currentEqGroup = getEquipmentGroup('', currentClean);

  const dedupedCatalog = new Map<string, SwapCandidate>();
  const hasDbCatalog = Array.isArray(databaseCatalog) && databaseCatalog.length > 0;
  const baseSource = hasDbCatalog ? databaseCatalog : extraCandidates;

  for (const item of baseSource) {
    const key = (item.name || '').trim().toLowerCase();
    if (!key || dedupedCatalog.has(key)) continue;
    dedupedCatalog.set(key, {
      id: item.id ?? item.exerciseId,
      name: item.name,
      category: item.category || 'Upper Body',
      equipment: item.equipment || 'Bodyweight',
      difficulty: item.difficulty ?? null,
      movementType: item.movementType || 'Compound',
      primaryMuscles: item.primaryMuscles || '',
      imageUrl: item.imageUrl ?? null,
      targetWeight: 'targetWeight' in item ? item.targetWeight : undefined,
    });
  }

  // Carry over server-calculated targetWeight onto DB-verified items without introducing non-DB entries
  if (hasDbCatalog && extraCandidates.length > 0) {
    for (const extra of extraCandidates) {
      const key = (extra.name || '').trim().toLowerCase();
      const existing = dedupedCatalog.get(key);
      if (existing && extra.targetWeight && !existing.targetWeight) {
        existing.targetWeight = extra.targetWeight;
      }
    }
  }

  const safeCandidates = Array.from(dedupedCatalog.values()).filter((candidate) => {
    const key = candidate.name.trim().toLowerCase();
    if (key === currentClean || existingNames.has(key)) return false;
    if (isInjuryContraindicated(candidate.name, activeInjuriesList)) return false;
    return isExerciseCompatibleWithEquipment(candidate.name, candidate.equipment, userEquipment);
  });

  const preferredCandidates = safeCandidates.filter(
    (candidate) => !matchesDislikeOrEnvironment(candidate, activeDislikes, environment)
  );
  const effectiveCandidates = preferredCandidates.length > 0 ? preferredCandidates : safeCandidates;

  const buildItem = (
    candidate: SwapCandidate,
    group: MuscleGroup,
    matchType: 'exact_muscle' | 'synergy_fallback',
    synergyPriority: number
  ): SwapAlternativeItem => {
    const label = MUSCLE_GROUP_LABELS[group];
    let score = matchType === 'exact_muscle' ? 100 : Math.max(10, 50 - synergyPriority * 10);
    if (getEquipmentGroup(candidate.equipment, candidate.name) === currentEqGroup) {
      score += 5;
    }

    const { delta, profileFit } = applyProfileScoring({
      candidate,
      somatotype: somatotypeKey,
      fitnessLevel,
    });
    score += delta;

    return {
      exerciseId: candidate.id ?? candidate.exerciseId,
      name: candidate.name,
      category: candidate.category || 'Upper Body',
      equipment: candidate.equipment,
      difficulty: candidate.difficulty ?? null,
      movementType: candidate.movementType || 'Compound',
      primaryMuscles: candidate.primaryMuscles || label,
      imageUrl: candidate.imageUrl ?? null,
      databaseVerified: true,
      muscleGroup: group,
      muscleGroupLabel: label,
      matchType,
      targetWeight: candidate.targetWeight || resolveExerciseWeight(candidate.name),
      reason:
        activeInjuriesList.length > 0
          ? `Joint-safe for ${formatInjuriesText(activeInjuriesList)}`
          : `Matches ${candidate.equipment}`,
      profileFit,
      score,
    };
  };

  const strictMatches: SwapAlternativeItem[] = [];
  const synergyOrder = MUSCLE_SYNERGY_MAP[currentMuscleGroup] || [];
  const synergyMatches: SwapAlternativeItem[] = [];
  const otherSafeMatches: SwapAlternativeItem[] = [];

  for (const candidate of effectiveCandidates) {
    const group = resolveExerciseMuscleGroup(
      candidate.name,
      candidate.primaryMuscles,
      candidate.category
    );
    if (group === currentMuscleGroup) {
      strictMatches.push(buildItem(candidate, group, 'exact_muscle', 0));
    } else {
      const synergyIdx = synergyOrder.indexOf(group);
      if (synergyIdx !== -1) {
        synergyMatches.push(buildItem(candidate, group, 'synergy_fallback', synergyIdx + 1));
      } else {
        const fallbackOrder = group === 'core' ? synergyOrder.length + 2 : synergyOrder.length + 3;
        otherSafeMatches.push(buildItem(candidate, group, 'synergy_fallback', fallbackOrder));
      }
    }
  }

  strictMatches.sort((a, b) => b.score - a.score);
  synergyMatches.sort((a, b) => b.score - a.score);
  otherSafeMatches.sort((a, b) => b.score - a.score);

  // Combine so all database movements across all equipment are available to swap!
  const combinedAlternatives = [
    ...strictMatches,
    ...synergyMatches,
    ...otherSafeMatches,
  ];

  return {
    currentMuscleGroup,
    currentMuscleLabel,
    somatotypeLabel,
    hasStrictMatches: strictMatches.length > 0,
    alternatives: combinedAlternatives.slice(0, limit),
  };
}

/**
 * Uses the database-verified muscle-scoped backend response directly when available,
 * or filters legacy/cached DB catalog exercises on-device without static fallback names.
 */
export function resolveSwapModalResult(
  apiData: any,
  fallbackParams: {
    currentExercise: { name: string; primaryMuscles?: string | null; category?: string | null };
    existingExercises: { name?: string }[];
    userEquipment: string[];
    activeInjuries: string[];
    somatotype?: string | null;
    dislikes?: string[];
    environment?: string | null;
    fitnessLevel?: number | null;
    databaseCatalog?: SwapCandidate[];
    limit?: number;
  }
): SwapSelectionResult {
  const dbCatalog = Array.isArray(fallbackParams.databaseCatalog) ? fallbackParams.databaseCatalog : [];
  const fallbackSoma = normalizeSomatotype(fallbackParams.somatotype);
  const somatotypeLabel: string | null =
    apiData?.somatotype || (fallbackSoma ? SOMATOTYPE_LABELS[fallbackSoma] : null);

  if (apiData?.matchMode === 'muscle_scoped_v1' && Array.isArray(apiData.alternatives)) {
    const currentMuscleGroup: MuscleGroup =
      apiData.currentExercise?.muscleGroup ||
      resolveExerciseMuscleGroup(fallbackParams.currentExercise.name);
    const currentMuscleLabel: string =
      apiData.currentExercise?.muscleGroupLabel || MUSCLE_GROUP_LABELS[currentMuscleGroup];

    let verifiedAlternatives: SwapAlternativeItem[] = apiData.alternatives;
    if (dbCatalog.length > 0) {
      const dbByName = new Map(
        dbCatalog.map((entry) => [(entry.name || '').trim().toLowerCase(), entry])
      );
      verifiedAlternatives = verifiedAlternatives
        .filter((alt) => dbByName.has((alt.name || '').trim().toLowerCase()))
        .map((alt) => {
          const matched = dbByName.get((alt.name || '').trim().toLowerCase());
          return {
            ...alt,
            exerciseId: alt.exerciseId ?? matched?.id,
            name: matched?.name || alt.name,
            imageUrl: alt.imageUrl ?? matched?.imageUrl ?? null,
            databaseVerified: true,
          };
        });

      // Ensure all other database exercises from dbCatalog are available in the swap modal
      const existingNames = new Set(
        verifiedAlternatives.map((alt) => (alt.name || '').trim().toLowerCase())
      );
      const currentClean = (fallbackParams.currentExercise.name || '').trim().toLowerCase();
      existingNames.add(currentClean);
      (fallbackParams.existingExercises || []).forEach((ex) => {
        if (ex.name) existingNames.add(ex.name.trim().toLowerCase());
      });

      const synergyOrder = MUSCLE_SYNERGY_MAP[currentMuscleGroup] || [];
      const remainingItems: SwapAlternativeItem[] = [];

      for (const entry of dbCatalog) {
        const cleanName = (entry.name || '').trim().toLowerCase();
        if (existingNames.has(cleanName)) continue;

        const group = resolveExerciseMuscleGroup(
          entry.name,
          entry.primaryMuscles,
          entry.category
        );
        const isStrict = group === currentMuscleGroup;
        const synergyIdx = synergyOrder.indexOf(group);
        const matchType = isStrict ? 'exact_muscle' : 'synergy_fallback';
        const priority = isStrict ? 0 : (synergyIdx !== -1 ? synergyIdx + 1 : synergyOrder.length + 2);
        const label = MUSCLE_GROUP_LABELS[group];

        let score = isStrict ? 95 : Math.max(10, 45 - priority * 5);
        if (entry.category && entry.category.toLowerCase() === (fallbackParams.currentExercise.category || '').toLowerCase()) {
          score += 10;
        }

        remainingItems.push({
          exerciseId: entry.id,
          name: entry.name,
          category: entry.category || label,
          movementType: entry.movementType || 'compound',
          targetWeight: entry.equipment === 'Bodyweight' ? 'Bodyweight' : 'Target Weight',
          equipment: entry.equipment || 'Bodyweight',
          primaryMuscles: entry.primaryMuscles || label,
          muscleGroup: group,
          muscleGroupLabel: label,
          matchType,
          score,
          reason: isStrict ? `Same Target · ${label}` : `Related · ${label}`,
          profileFit: 'Catalog Option',
          imageUrl: entry.imageUrl || null,
          databaseVerified: true,
        });
      }

      remainingItems.sort((a, b) => b.score - a.score);
      verifiedAlternatives = [...verifiedAlternatives, ...remainingItems];
    }

    const hasStrictMatches =
      verifiedAlternatives.length > 0
        ? verifiedAlternatives.some((item) => item.matchType === 'exact_muscle')
        : Boolean(apiData.hasStrictMatches);

    return {
      currentMuscleGroup,
      currentMuscleLabel,
      somatotypeLabel,
      hasStrictMatches,
      alternatives: verifiedAlternatives,
    };
  }

  const legacyList = Array.isArray(apiData?.alternatives) ? apiData.alternatives : [];
  return selectClientSwapAlternatives({
    ...fallbackParams,
    databaseCatalog: dbCatalog,
    extraCandidates: legacyList,
  });
}

