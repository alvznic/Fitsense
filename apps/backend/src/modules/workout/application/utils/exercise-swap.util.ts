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

export const MUSCLE_SYNERGY_MAP: Record<MuscleGroup, MuscleGroup[]> = {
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

export interface SwapCatalogCandidate {
  id?: number;
  name: string;
  category?: string | null;
  equipment: string;
  difficulty?: string | null;
  movementType?: string | null;
  primaryMuscles?: string | null;
  imageUrl?: string | null;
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
  databaseVerified: boolean;
  muscleGroup: MuscleGroup;
  muscleGroupLabel: string;
  matchType: 'exact_muscle' | 'synergy_fallback';
  targetWeight: string;
  reason: string;
  profileFit?: string;
  score: number;
}

/**
 * Classifies any exercise into a canonical anatomical muscle group using
 * movement identity and database/catalog muscle tags.
 */
export function resolveExerciseMuscleGroup(
  name: string,
  primaryMuscles?: string | null,
  category?: string | null,
): MuscleGroup {
  const cleanName = (name || '').toLowerCase();
  const normMuscles = (primaryMuscles || '').toLowerCase();
  const leadMuscle = normMuscles.split(',')[0]?.trim() || '';

  // Priority name matching prevents broad compound/DB strings from drifting groups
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
  if (cleanName.includes('squat') || cleanName.includes('lunge'))
    return 'quads';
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

  // Fallback to anatomical muscle metadata (supports admin-added custom exercises)
  const muscleText = leadMuscle || normMuscles;
  if (muscleText.includes('pectoral') || muscleText.includes('chest'))
    return 'chest';
  if (muscleText.includes('bicep') || muscleText.includes('brachial'))
    return 'biceps';
  if (muscleText.includes('tricep')) return 'triceps';
  if (muscleText.includes('trapezius') || muscleText.includes('trap'))
    return 'traps';
  if (muscleText.includes('deltoid') || muscleText.includes('shoulder'))
    return 'shoulders';
  if (
    muscleText.includes('latissimus') ||
    muscleText.includes('rhomboid') ||
    muscleText.includes('back')
  ) {
    return 'back';
  }
  if (
    muscleText.includes('gastrocnemius') ||
    muscleText.includes('soleus') ||
    muscleText.includes('calves')
  ) {
    return 'calves';
  }
  if (muscleText.includes('quadricep') || muscleText.includes('quad'))
    return 'quads';
  if (
    muscleText.includes('hamstring') ||
    muscleText.includes('glute') ||
    muscleText.includes('posterior chain')
  ) {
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
 * Verifies whether an exercise can be performed using the user's selected equipment.
 */
export function isExerciseCompatibleWithEquipment(
  exerciseName: string,
  itemEquipment: string,
  userEquipment: string[],
): boolean {
  const userEquip = (userEquipment || [])
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const isFullGym =
    userEquip.length === 0 ||
    userEquip.some((e) => e.includes('gym') || e.includes('all'));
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

  if (needsPullUpBar && !hasPullUpBar) return false;
  if (eq.includes('barbell') && !hasBarbell) return false;
  if (eq.includes('dumbbell') && !hasDumbbell) return false;
  if (eq.includes('kettlebell') && !hasKettlebell) return false;
  if (eq.includes('band') && !hasBand) return false;

  return true;
}

function getEquipmentGroup(equipment: string, name: string): string {
  const eq = (equipment || '').toLowerCase();
  const n = (name || '').toLowerCase();
  if (eq.includes('dumbbell') || n.includes('dumbbell')) return 'dumbbell';
  if (eq.includes('barbell') || n.includes('barbell')) return 'barbell';
  if (eq.includes('kettlebell') || n.includes('kettlebell'))
    return 'kettlebell';
  if (eq.includes('band') || n.includes('band')) return 'band';
  return 'bodyweight';
}

function isJumpingOrHighImpact(name: string): boolean {
  const n = (name || '').toLowerCase();
  return (
    n.includes('burpee') ||
    n.includes('jumping') ||
    n.includes('high knee') ||
    n.includes('jump')
  );
}

function isHeavyLiftingMovement(name: string, equipment: string): boolean {
  const n = (name || '').toLowerCase();
  const eq = (equipment || '').toLowerCase();
  return eq.includes('barbell') || n.includes('barbell');
}

function isCardioMovement(
  category?: string | null,
  movementType?: string | null,
  name?: string,
): boolean {
  const cat = (category || '').toLowerCase();
  const mt = (movementType || '').toLowerCase();
  const n = (name || '').toLowerCase();
  return cat.includes('cardio') || mt === 'cardio' || isJumpingOrHighImpact(n);
}

function matchesDislikeOrEnvironment(
  candidate: SwapCatalogCandidate,
  dislikes: string[],
  environment?: string | null,
): boolean {
  const envClean = (environment || '').trim().toLowerCase();
  const isApartment =
    envClean.includes('apartment') || envClean.includes('small space');
  if (isApartment && isJumpingOrHighImpact(candidate.name)) {
    return true;
  }

  for (const rawDislike of dislikes) {
    const d = (rawDislike || '').trim().toLowerCase();
    if (!d || d === 'none') continue;
    if (
      (d.includes('jump') ||
        d.includes('high-intensity') ||
        d.includes('high intensity')) &&
      isJumpingOrHighImpact(candidate.name)
    ) {
      return true;
    }
    if (
      d.includes('heavy') &&
      isHeavyLiftingMovement(candidate.name, candidate.equipment)
    ) {
      return true;
    }
    if (
      d.includes('cardio') &&
      isCardioMovement(
        candidate.category,
        candidate.movementType,
        candidate.name,
      )
    ) {
      return true;
    }
  }
  return false;
}

function applyProfileScoring(params: {
  candidate: SwapCatalogCandidate;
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

function isJumpingOrHighImpact(name: string): boolean {
  const n = (name || '').toLowerCase();
  return (
    n.includes('burpee') ||
    n.includes('jumping') ||
    n.includes('high knee') ||
    n.includes('jump')
  );
}

function isHeavyLiftingMovement(name: string, equipment: string): boolean {
  const n = (name || '').toLowerCase();
  const eq = (equipment || '').toLowerCase();
  return eq.includes('barbell') || n.includes('barbell');
}

function isCardioMovement(
  category?: string | null,
  movementType?: string | null,
  name?: string,
): boolean {
  const cat = (category || '').toLowerCase();
  const mt = (movementType || '').toLowerCase();
  const n = (name || '').toLowerCase();
  return cat.includes('cardio') || mt === 'cardio' || isJumpingOrHighImpact(n);
}

function matchesDislikeOrEnvironment(
  candidate: SwapCatalogCandidate,
  dislikes: string[],
  environment?: string | null,
): boolean {
  const envClean = (environment || '').trim().toLowerCase();
  const isApartment =
    envClean.includes('apartment') || envClean.includes('small space');
  if (isApartment && isJumpingOrHighImpact(candidate.name)) {
    return true;
  }

  for (const rawDislike of dislikes) {
    const d = (rawDislike || '').trim().toLowerCase();
    if (!d || d === 'none') continue;
    if (
      (d.includes('jump') ||
        d.includes('high-intensity') ||
        d.includes('high intensity')) &&
      isJumpingOrHighImpact(candidate.name)
    ) {
      return true;
    }
    if (d.includes('heavy') && isHeavyLiftingMovement(candidate.name, candidate.equipment)) {
      return true;
    }
    if (
      d.includes('cardio') &&
      isCardioMovement(candidate.category, candidate.movementType, candidate.name)
    ) {
      return true;
    }
  }
  return false;
}

function applyProfileScoring(params: {
  candidate: SwapCatalogCandidate;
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
 * Selects strict same-muscle swap options filtered by equipment, injuries, dislikes,
 * and environment first, then ranks options using somatotype and fitness level,
 * falling back to safe related muscles (Option B) only when zero strict matches exist.
 */
export function selectSwapAlternatives(params: {
  currentExercise: {
    name: string;
    primaryMuscles?: string | null;
    category?: string | null;
  };
  catalog: SwapCatalogCandidate[];
  existingExerciseNames: Set<string>;
  userEquipment: string[];
  activeInjuries: string[];
  somatotype?: string | null;
  dislikes?: string[];
  environment?: string | null;
  fitnessLevel?: number | null;
  getContraindications: (exerciseName: string) => string[];
  getTargetWeight: (exerciseName: string) => string;
  limit?: number;
}): {
  currentMuscleGroup: MuscleGroup;
  currentMuscleLabel: string;
  somatotypeLabel: string | null;
  hasStrictMatches: boolean;
  alternatives: SwapAlternativeItem[];
} {
  const {
    currentExercise,
    catalog,
    existingExerciseNames,
    userEquipment,
    activeInjuries,
    somatotype,
    dislikes = [],
    environment,
    fitnessLevel,
    getContraindications,
    getTargetWeight,
    limit = 10,
  } = params;

  const somatotypeKey = normalizeSomatotype(somatotype);
  const somatotypeLabel = somatotypeKey
    ? SOMATOTYPE_LABELS[somatotypeKey]
    : null;
  const activeDislikes = (dislikes || [])
    .map((d) => d.trim().toLowerCase())
    .filter((d) => d && d !== 'none');

  const somatotypeKey = normalizeSomatotype(somatotype);
  const somatotypeLabel = somatotypeKey ? SOMATOTYPE_LABELS[somatotypeKey] : null;
  const activeDislikes = (dislikes || [])
    .map((d) => d.trim().toLowerCase())
    .filter((d) => d && d !== 'none');

  const currentClean = (currentExercise.name || '').trim().toLowerCase();
  const currentMuscleGroup = resolveExerciseMuscleGroup(
    currentExercise.name,
    currentExercise.primaryMuscles,
    currentExercise.category,
  );
  const currentMuscleLabel = MUSCLE_GROUP_LABELS[currentMuscleGroup];
  const currentCategory = (currentExercise.category || '').toLowerCase();
  const currentEqGroup = getEquipmentGroup('', currentClean);

  const safeCandidates = catalog.filter((candidate) => {
    const candidateClean = (candidate.name || '').trim().toLowerCase();
    if (!candidateClean || candidateClean === currentClean) return false;
    if (existingExerciseNames.has(candidateClean)) return false;

    const contra = getContraindications(candidate.name);
    if (
      activeInjuries.some((inj) =>
        contra.some(
          (tag) =>
            tag === inj ||
            (inj.includes('back') && tag === 'lower back') ||
            tag.includes(inj),
        ),
      )
    ) {
      return false;
    }

    return isExerciseCompatibleWithEquipment(
      candidate.name,
      candidate.equipment,
      userEquipment,
    );
  });

  const preferredCandidates = safeCandidates.filter(
    (candidate) =>
      !matchesDislikeOrEnvironment(candidate, activeDislikes, environment),
  );
  const effectiveCandidates =
    preferredCandidates.length > 0 ? preferredCandidates : safeCandidates;

  const buildItem = (
    candidate: SwapCatalogCandidate,
    group: MuscleGroup,
    matchType: 'exact_muscle' | 'synergy_fallback',
    synergyPriority: number,
  ): SwapAlternativeItem => {
    const label = MUSCLE_GROUP_LABELS[group];
    let score =
      matchType === 'exact_muscle'
        ? 100
        : Math.max(10, 50 - synergyPriority * 10);

    if (
      (candidate.category || '').toLowerCase() === currentCategory &&
      currentCategory
    ) {
      score += 10;
    }
    if (
      getEquipmentGroup(candidate.equipment, candidate.name) === currentEqGroup
    ) {
      score += 5;
    }

    const { delta, profileFit } = applyProfileScoring({
      candidate,
      somatotype: somatotypeKey,
      fitnessLevel,
    });
    score += delta;

    const injuryBadge =
      activeInjuries.length > 0
        ? `Joint-safe for ${activeInjuries.join(', ')}`
        : `Matches ${candidate.equipment}`;

    return {
      exerciseId: candidate.id,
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
      targetWeight: getTargetWeight(candidate.name),
      reason: injuryBadge,
      profileFit,
      score,
    };
  };

  // Tier 1: Strict same primary target muscle only
  const strictMatches: SwapAlternativeItem[] = [];
  for (const candidate of effectiveCandidates) {
    const group = resolveExerciseMuscleGroup(
      candidate.name,
      candidate.primaryMuscles,
      candidate.category,
    );
    if (group === currentMuscleGroup) {
      strictMatches.push(buildItem(candidate, group, 'exact_muscle', 0));
    }
  }

  if (strictMatches.length > 0) {
    strictMatches.sort((a, b) => b.score - a.score);
    return {
      currentMuscleGroup,
      currentMuscleLabel,
      somatotypeLabel,
      hasStrictMatches: true,
      alternatives: strictMatches.slice(0, limit),
    };
  }

  // Tier 2 (Option B): Related synergy muscles first, then remaining safe movements
  const synergyOrder = MUSCLE_SYNERGY_MAP[currentMuscleGroup] || [];
  const synergyMatches: SwapAlternativeItem[] = [];
  const otherSafeMatches: SwapAlternativeItem[] = [];

  for (const candidate of effectiveCandidates) {
    const group = resolveExerciseMuscleGroup(
      candidate.name,
      candidate.primaryMuscles,
      candidate.category,
    );
    const synergyIdx = synergyOrder.indexOf(group);
    if (synergyIdx !== -1) {
      synergyMatches.push(
        buildItem(candidate, group, 'synergy_fallback', synergyIdx),
      );
    } else {
      const fallbackOrder =
        group === 'core' ? synergyOrder.length + 1 : synergyOrder.length + 2;
      otherSafeMatches.push(
        buildItem(candidate, group, 'synergy_fallback', fallbackOrder),
      );
    }
  }

  const combinedFallback =
    synergyMatches.length > 0 ? synergyMatches : otherSafeMatches;
  combinedFallback.sort((a, b) => b.score - a.score);

  return {
    currentMuscleGroup,
    currentMuscleLabel,
    somatotypeLabel,
    hasStrictMatches: false,
    alternatives: combinedFallback.slice(0, limit),
  };
}
