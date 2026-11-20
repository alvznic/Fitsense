import { Injectable, Logger } from '@nestjs/common';
import { GoogleGenAI, Type } from '@google/genai';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../../database/prisma.service';
import * as fs from 'fs';
import * as path from 'path';
import {
  calibrateExerciseTargetWeight,
  computeAchievableBarbellLoads,
  formatDualWeight,
  isExerciseCompatibleWithEquipment,
  parseOwnedEquipmentWeights,
} from '../../application/utils/equipment-constraints.util';

export interface ExerciseCatalogItem {
  id?: number;
  name: string;
  category: string;
  equipment: string;
  difficulty?: string | null;
  movementType: string;
  primaryMuscles?: string | null;
  hasAiTracking: boolean;
  imageUrl?: string | null;
}

@Injectable()
export class AiGeneratorService {
  private readonly logger = new Logger(AiGeneratorService.name);
  private ai: GoogleGenAI;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.ai = new GoogleGenAI({ apiKey: this.configService.get<string>('GEMINI_API_KEY') });
  }

  /**
   * Strictly fetches active AI-trackable exercises directly from PostgreSQL
   * with zero local JSON fallback so swap recommendations match the live database.
   */
  async getActiveDatabaseExercisesStrict(): Promise<ExerciseCatalogItem[]> {
    const exercises = await this.prisma.exercise.findMany({
      where: {
        aiStatus: 'Active',
        hasAiTracking: true,
      },
      select: {
        id: true,
        name: true,
        category: true,
        equipment: true,
        difficulty: true,
        movementType: true,
        primaryMuscles: true,
        hasAiTracking: true,
        imageUrl: true,
      },
      orderBy: { name: 'asc' },
    });

    this.logger.log(`Strictly loaded ${exercises.length} active exercises from PostgreSQL.`);
    return exercises;
  }

  /**
   * Resolves an exercise name against active PostgreSQL Exercise rows (case-insensitive)
   * and returns the canonical database record if valid.
   */
  async findActiveDatabaseExerciseByName(name: string): Promise<ExerciseCatalogItem | null> {
    const normalized = (name || '').trim();
    if (!normalized) return null;

    return this.prisma.exercise.findFirst({
      where: {
        aiStatus: 'Active',
        hasAiTracking: true,
        name: { equals: normalized, mode: 'insensitive' },
      },
      select: {
        id: true,
        name: true,
        category: true,
        equipment: true,
        difficulty: true,
        movementType: true,
        primaryMuscles: true,
        hasAiTracking: true,
        imageUrl: true,
      },
    });
  }

  /**
   * Fetches exercises directly from PostgreSQL database.
   * Filters for active exercises with real-time AI camera tracking enabled,
   * guaranteeing users are only prescribed exercises present in the Admin catalog.
   */
  async getDatabaseExercises(): Promise<ExerciseCatalogItem[]> {
    try {
      const exercises = await this.prisma.exercise.findMany({
        where: {
          aiStatus: 'Active',
          hasAiTracking: true,
        },
        select: {
          name: true,
          category: true,
          equipment: true,
          movementType: true,
          primaryMuscles: true,
          hasAiTracking: true,
        },
        orderBy: { name: 'asc' },
      });

      this.logger.log(`Dynamically loaded ${exercises.length} active AI-trackable exercises from database.`);
      return exercises;
    } catch (e) {
      this.logger.warn('Failed to fetch exercises from database, falling back to local seed catalog', e);
    }

    return this.loadAiEngineExercises();
  }

  private loadAiEngineExercises(): ExerciseCatalogItem[] {
    try {
      const candidates = [
        path.resolve(process.cwd(), 'prisma/exercises-seed-data.json'),
        path.resolve(process.cwd(), 'apps/backend/prisma/exercises-seed-data.json'),
        path.resolve(process.cwd(), '../ai-engine/data/exercises.json'),
        path.resolve(process.cwd(), 'apps/ai-engine/data/exercises.json'),
        path.resolve(__dirname, '../../../../../../ai-engine/data/exercises.json'),
        'd:/FITSENSE/apps/ai-engine/data/exercises.json',
      ];
      for (const p of candidates) {
        if (fs.existsSync(p)) {
          const raw = fs.readFileSync(p, 'utf-8');
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.logger.log(`Synced ${parsed.length} exercises from fallback catalog: ${p}`);
            return parsed
              .filter((item: any) => !item.aiStatus || (item.aiStatus === 'Active' && item.hasAiTracking !== false))
              .map((item: any) =>
                item.category && item.equipment && item.movementType
                  ? {
                    name: item.name,
                    category: item.category,
                    equipment: item.equipment,
                    movementType: item.movementType,
                    primaryMuscles: item.primaryMuscles ?? null,
                    hasAiTracking: item.hasAiTracking !== false,
                  }
                  : this.inferExerciseMetadata(item.name || item.id),
              );
          }
        }
      }
    } catch (e) {
      this.logger.warn('Failed to read local fallback catalog dynamically', e);
    }

    return [];
  }

  private inferExerciseMetadata(name: string): ExerciseCatalogItem {
    const clean = name.toLowerCase();
    const isPullUpBar =
      clean.includes('pull-up bar') ||
      clean.includes('pull-up') ||
      clean.includes('pull up') ||
      clean.includes('pullup') ||
      clean.includes('chin-up') ||
      clean.includes('chinup') ||
      clean.includes('hanging leg raise');
    const isBarbell = clean.includes('barbell');
    const isBand = clean.includes('band');
    const isKettlebell =
      clean.includes('kettlebell') || (!clean.includes('dumbbell') && clean.includes('goblet'));
    const isExplicitBodyweight = clean.includes('bodyweight');
    const isDumbbell =
      clean.includes('dumbbell') ||
      (!isExplicitBodyweight &&
        !isKettlebell &&
        !isBarbell &&
        !isBand &&
        !isPullUpBar &&
        (clean.includes('bulgarian') ||
          clean.includes('hammer curl') ||
          clean.includes('skull crusher') ||
          clean.includes('tricep extension')));

    const equipment = isPullUpBar
      ? 'Pull-Up Bar'
      : isBarbell
        ? 'Barbell'
        : isDumbbell
          ? 'Dumbbells'
          : isKettlebell
            ? 'Kettlebell'
            : isBand
              ? 'Resistance Bands'
              : 'Bodyweight';

    const isIsolation =
      clean.includes('raise') ||
      clean.includes('curl') ||
      clean.includes('twist') ||
      clean.includes('bridge') ||
      clean.includes('calf') ||
      clean.includes('skull') ||
      clean.includes('extension') ||
      clean.includes('push-down') ||
      clean.includes('pushdown') ||
      clean.includes('shrug') ||
      clean.includes('crunch') ||
      clean.includes('superman');

    const isCardio =
      clean.includes('jack') ||
      clean.includes('burpee') ||
      clean.includes('high knee') ||
      clean.includes('climber');

    let primaryMuscles = '';
    if (clean.includes('lateral raise')) primaryMuscles = 'Lateral Deltoids';
    else if (clean.includes('bicep curl') || clean.includes('hammer curl')) primaryMuscles = 'Biceps Brachii';
    else if (clean.includes('tricep') || clean.includes('skull') || clean.includes('push-down')) primaryMuscles = 'Triceps Brachii';
    else if (clean.includes('shoulder press') || clean.includes('overhead press')) primaryMuscles = 'Deltoids, Triceps';
    else if (clean.includes('bench press') || clean.includes('push-up') || clean.includes('push up')) primaryMuscles = 'Chest, Triceps';
    else if (clean.includes('squat')) primaryMuscles = 'Quadriceps, Glutes';
    else if (clean.includes('deadlift')) primaryMuscles = 'Hamstrings, Glutes, Lower Back';
    else if (clean.includes('lunge')) primaryMuscles = 'Quadriceps, Glutes';
    else if (clean.includes('row') || clean.includes('pull')) primaryMuscles = 'Back, Biceps';
    else if (clean.includes('crunch') || clean.includes('twist') || clean.includes('plank') || clean.includes('hollow')) primaryMuscles = 'Core, Abs';
    else if (clean.includes('calf')) primaryMuscles = 'Calves';

    return {
      name,
      category: isCardio
        ? 'Cardio'
        : clean.includes('crunch') || clean.includes('twist') || clean.includes('plank') || clean.includes('hollow') || clean.includes('superman') || clean.includes('leg raise')
          ? 'Core'
          : clean.includes('squat') || clean.includes('lunge') || clean.includes('deadlift') || clean.includes('calf') || clean.includes('bridge')
            ? 'Lower Body'
            : 'Upper Body',
      equipment,
      movementType: isCardio ? 'Cardio' : isIsolation ? 'Isolation' : 'Compound',
      primaryMuscles,
      hasAiTracking: true,
    };
  }

  /**
   * Biomechanical Contraindication Engine:
   * Maps anatomical joint stress for all cataloged movements.
   * Strips out contraindicated exercises before LLM prompt construction.
   */
  getExerciseContraindications(name: string): string[] {
    const clean = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const tags: string[] = [];

    // Knees: Squats, lunges, all deadlifts (including Romanian Deadlifts), ballistic jumping/cardio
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

    // Shoulders: Overhead presses, bench presses, push-ups, pull-ups/chinups, hanging movements, lateral raises, pullovers, dips, burpees, pike push-ups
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

    // Lower Back: Deadlifts, Romanian Deadlifts, back squats, bent over rows, swings, russian twists, superman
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

    // Wrists: Push-ups, burpees, mountain climbers, pike push-ups, dips, heavy barbell presses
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

    // Neck: Barbell back squat, bicycle crunch, pike push-ups
    if (
      clean.includes('backsquat') ||
      clean.includes('bicyclecrunch') ||
      clean.includes('pikepushup') ||
      clean.includes('overheadpress')
    ) {
      tags.push('neck');
    }

    // Hips: Squats, lunges, deadlifts, kettlebell swings, mountain climbers, bicycle crunch, leg raises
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

    // Ankles: Burpees, jumping jacks, high knees, mountain climbers, calf raises
    if (
      clean.includes('burpee') ||
      clean.includes('jumpingjack') ||
      clean.includes('highknee') ||
      clean.includes('mountainclimber') ||
      clean.includes('calfraise')
    ) {
      tags.push('ankles');
    }

    // Chest: Bench presses, push-ups, pullover, dips
    if (
      clean.includes('benchpress') ||
      clean.includes('pushup') ||
      clean.includes('pullover') ||
      clean.includes('tricepsdip')
    ) {
      tags.push('chest');
    }

    // Core / Abs: Crunches, sit-ups, hanging leg raises, flutter kicks
    if (
      clean.includes('crunch') ||
      clean.includes('situp') ||
      clean.includes('legraise') ||
      clean.includes('russiantwist') ||
      clean.includes('flutterkick')
    ) {
      tags.push('abs');
    }

    // Obliques: Russian twists, side planks, bicycle crunches
    if (
      clean.includes('russiantwist') ||
      clean.includes('sideplank') ||
      clean.includes('bicyclecrunch')
    ) {
      tags.push('obliques');
    }

    return tags;
  }

  /**
   * Deterministic sports-science target weight calculator based on user bodyweight,
   * fitness level, gender, owned equipment sizes, and exercise movement mechanics.
   */
  calculateTargetWeight(customerProfile: any, exerciseName: string): string {
    return calibrateExerciseTargetWeight(customerProfile, exerciseName);
  }

  async generateWorkoutPlan(customerProfile: any): Promise<any> {
    this.logger.log(`Generating workout plan for customer ${customerProfile.id}`);

    // Provide default fallbacks in case the user skipped onboarding
    const goal = customerProfile.goal || 'General Muscle Building & Fitness';
    const fitnessLevel = customerProfile.fitnessLevel || 3;
    const equipment = customerProfile.equipment?.length > 0 ? customerProfile.equipment.join(', ') : 'Full Gym';
    const availableDays = customerProfile.availableDays?.length > 0 ? customerProfile.availableDays.join(', ') : 'Monday, Wednesday, Friday';
    const duration = customerProfile.workoutDuration || '45-60 minutes';
    const targetAreas = customerProfile.targetAreas?.length > 0 ? customerProfile.targetAreas.join(', ') : 'Full Body';
    const injuries = customerProfile.injuries?.length > 0 ? customerProfile.injuries.join(', ') : 'None';
    const age = customerProfile.age || 25;
    const gender = customerProfile.gender || 'Any';
    const rawWeight = customerProfile.weight || 70;
    const weightUnit = (customerProfile.weightUnit || 'kg').toLowerCase();
    const weight = customerProfile.weight ? `${customerProfile.weight} ${customerProfile.weightUnit}` : 'Average';
    const environment = customerProfile.environment || 'Commercial Gym';
    const dislikes = customerProfile.dislikes?.length > 0 ? customerProfile.dislikes.join(', ') : 'None';
    const pacing = customerProfile.pacing || 'Balanced';
    const somatotype = customerProfile.somatotype || 'Mesomorph';
    const postureAssessment = customerProfile.postureAssessment || 'Optimal Alignment';

    // Sports-science dynamic target weight calibration based on bodyweight, fitness level, and gender
    const userWeightKg = Math.round(weightUnit === 'lbs' ? rawWeight * 0.453592 : rawWeight);
    const fitnessFactor = 0.8 + ((fitnessLevel - 1) * 0.12); // Level 1: 0.8x, Level 3: 1.04x, Level 5: 1.28x
    const genderFactor = (gender || '').toLowerCase() === 'female' ? 0.72 : 1.0;
    const multiplier = fitnessFactor * genderFactor;

    // Calibrated working weight benchmarks
    const dbIsoKg = Math.max(2, Math.round(userWeightKg * 0.06 * multiplier)); // e.g. 70kg * 0.06 * 1.0 = ~4-6kg per hand
    const dbCmpKg = Math.max(6, Math.round(userWeightKg * 0.16 * multiplier)); // e.g. 70kg * 0.16 * 1.0 = ~12-16kg per hand
    const bbCmpKg = Math.max(20, Math.round(userWeightKg * 0.65 * multiplier)); // e.g. 70kg * 0.65 * 1.0 = ~45-65kg total
    const kbCmpKg = Math.max(8, Math.round(userWeightKg * 0.18 * multiplier)); // e.g. ~12-16kg

    const dbIsoLbs = Math.round(dbIsoKg * 2.2);
    const dbCmpLbs = Math.round(dbCmpKg * 2.2);
    const bbCmpLbs = Math.round(bbCmpKg * 2.2);
    const kbCmpLbs = Math.round(kbCmpKg * 2.2);

    const ownedWeights = parseOwnedEquipmentWeights(customerProfile.equipment, weightUnit);
    const prefUnit = weightUnit === 'lbs' ? 'lbs' : 'kg';
    const hasCustomKb = ownedWeights.kettlebellSizes.length > 0;
    const hasCustomDb = ownedWeights.dumbbellSizes.length > 0;
    const hasCustomBb = ownedWeights.barbellPlates.length > 0;
    const kbOwnedUnit = ownedWeights.kettlebellUnit || prefUnit;
    const dbOwnedUnit = ownedWeights.dumbbellUnit || prefUnit;
    const bbOwnedUnit = ownedWeights.barbellUnit || prefUnit;
    const kbOwnedText = hasCustomKb
      ? ownedWeights.kettlebellSizes.map((s) => formatDualWeight(s, kbOwnedUnit)).join(', ')
      : '';
    const dbOwnedText = hasCustomDb
      ? ownedWeights.dumbbellSizes.map((s) => formatDualWeight(s, dbOwnedUnit)).join(', ')
      : '';
    const bbPlatesText = hasCustomBb
      ? ownedWeights.barbellPlates.map((p) => `${p.count}x ${p.weight} ${p.unit}`).join(', ')
      : '';
    const bbAchievableLoads = hasCustomBb
      ? computeAchievableBarbellLoads(ownedWeights.barbellPlates, bbOwnedUnit)
      : [];
    const bbAchievableText =
      bbAchievableLoads.length > 0
        ? bbAchievableLoads.map((load) => formatDualWeight(load, bbOwnedUnit)).join(', ')
        : '';

    // Fetch dynamic database catalog (AI-trackable active exercises)
    const dbCatalog = await this.getDatabaseExercises();

    // Industry Standard Pillar 1: Biomechanical Pre-Filtering
    // Exclude any contraindicated exercises BEFORE Gemini sees the catalog.
    const activeInjuriesList = (customerProfile.injuries || [])
      .map((i: string) => {
        const clean = (i || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        if (clean.includes('knee') || clean === 'kness' || clean === 'knes') return 'knees';
        if (clean.includes('elbow') || clean === 'elbo') return 'elbows';
        if (clean.includes('shoulder') || clean.includes('sholder')) return 'shoulders';
        if (clean.includes('wrist') || clean.includes('wirst')) return 'wrists';
        if (clean.includes('lowerback') || (clean.includes('back') && !clean.includes('pull') && !clean.includes('lat'))) return 'lower back';
        if (clean.includes('neck') || clean.includes('cervical')) return 'neck';
        if (clean.includes('hip')) return 'hips';
        if (clean.includes('ankle') || clean.includes('ankel')) return 'ankles';
        if (clean.includes('chest')) return 'chest';
        if (clean === 'abs' || clean === 'ab' || clean.includes('abdominal')) return 'abs';
        if (clean.includes('oblique')) return 'obliques';
        return clean;
      })
      .filter((i: string) => i && i !== 'none');

    let safeCatalog = dbCatalog;
    if (activeInjuriesList.length > 0) {
      const filtered = dbCatalog.filter((ex) => {
        const contra = this.getExerciseContraindications(ex.name);
        return !activeInjuriesList.some((inj: string) => contra.includes(inj));
      });
      if (filtered.length >= 6) {
        safeCatalog = filtered;
        this.logger.log(`Joint Protection Active: Filtered catalog from ${dbCatalog.length} to ${safeCatalog.length} exercises for injuries: [${activeInjuriesList.join(', ')}]`);
      } else {
        this.logger.warn(`Severely constrained exercise pool (${filtered.length} left). Using available safe exercises.`);
        safeCatalog = filtered.length > 0 ? filtered : dbCatalog;
      }
    }

    // Industry Standard Pillar 2: Equipment-Aware Pre-Filtering
    // Filter out exercises that require gear the athlete does not own.
    // Bodyweight exercises are always accessible to every athlete.
    const rawEquip = customerProfile.equipment;
    const userEquipments: string[] = (
      Array.isArray(rawEquip)
        ? rawEquip
        : typeof rawEquip === 'string'
          ? rawEquip.split(',')
          : []
    ).map((eq: string) => eq.toLowerCase().trim()).filter(Boolean);

    const hasFullGym =
      userEquipments.length === 0 ||
      userEquipments.some((eq) => eq.includes('full gym') || eq.includes('commercial gym'));
    const hasDumbbells = hasFullGym || userEquipments.some((eq) => eq.includes('dumbbell'));

    if (userEquipments.length > 0 && !hasFullGym) {
      const equipFiltered = safeCatalog.filter((ex) =>
        isExerciseCompatibleWithEquipment(ex.name, ex.equipment, userEquipments),
      );

      if (equipFiltered.length >= 4) {
        safeCatalog = equipFiltered;
        this.logger.log(`Equipment Filtering Active: Filtered catalog to ${safeCatalog.length} exercises matching gear: [${userEquipments.join(', ')}]`);
      } else if (equipFiltered.length > 0) {
        this.logger.warn(`Severely constrained equipment catalog (${equipFiltered.length} left). Strictly keeping compatible exercises only.`);
        safeCatalog = equipFiltered;
      } else {
        const bodyweightOnlySafe = safeCatalog.filter((ex) =>
          isExerciseCompatibleWithEquipment(ex.name, ex.equipment, ['Bodyweight only']),
        );
        const bodyweightFallback =
          bodyweightOnlySafe.length > 0
            ? bodyweightOnlySafe
            : dbCatalog.filter((ex) =>
              isExerciseCompatibleWithEquipment(ex.name, ex.equipment, ['Bodyweight only']),
            );
        this.logger.warn(`Zero equipment matches after filtering; falling back strictly to ${bodyweightFallback.length} bodyweight exercises.`);
        safeCatalog = bodyweightFallback;
      }
    }

    if (safeCatalog.length === 0) {
      throw new Error('No active AI-trackable exercises found in database catalog.');
    }

    const pickExamples = (predicate: (ex: ExerciseCatalogItem) => boolean, limit = 4): string => {
      const names = safeCatalog.filter(predicate).slice(0, limit).map((e) => `'${e.name}'`);
      return names.length > 0 ? names.join(', ') : 'the available exercises listed above';
    };

    const dynamicFullBody = pickExamples((e) => e.movementType === 'Compound' || e.category === 'Cardio', 4);
    const dynamicUpperPrehab = pickExamples(
      (e) =>
        e.category === 'Upper Body' &&
        (e.name.toLowerCase().includes('pull') || e.name.toLowerCase().includes('row')),
      3,
    );
    const dynamicLowerPrehab = pickExamples(
      (e) =>
        e.category === 'Lower Body' &&
        (e.name.toLowerCase().includes('glute') ||
          e.name.toLowerCase().includes('walk') ||
          e.name.toLowerCase().includes('squat')),
      3,
    );
    const dynamicBandUpper = pickExamples(
      (e) => e.equipment.toLowerCase().includes('band') && e.category === 'Upper Body',
      5,
    );
    const dynamicBandLower = pickExamples(
      (e) => e.equipment.toLowerCase().includes('band') && e.category === 'Lower Body',
      3,
    );
    const dynamicSafeUpper = pickExamples(
      (e) =>
        e.category === 'Upper Body' &&
        !this.getExerciseContraindications(e.name).includes('shoulders'),
      5,
    );
    const safeChestExercises = safeCatalog.filter(
      (e) =>
        (e.primaryMuscles?.toLowerCase().includes('chest') ||
          e.name.toLowerCase().includes('bench press') ||
          e.name.toLowerCase().includes('push-up')) &&
        !this.getExerciseContraindications(e.name).includes('chest'),
    );
    const dynamicChestExercises = safeChestExercises.map((e) => `'${e.name}'`).join(', ');

    const formattedCatalog = safeCatalog
      .map(
        (e) =>
          `- "${e.name}" [Equipment: ${e.equipment} | Movement: ${e.movementType} | Category: ${e.category}${e.primaryMuscles ? ` | Focus: ${e.primaryMuscles}` : ''}]`
      )
      .join('\n');

    const prompt = `
      Act as an elite personal trainer and sports scientist. 
      Generate a customized workout plan based on the following user profile:
      
      - Goal: ${goal}
      - Fitness Level: ${fitnessLevel} / 5
      - Available Equipment: ${equipment}
      - Workout Environment: ${environment}
      - Available Days: ${availableDays}
      - Workout Duration: ${duration}
      - Target Areas: ${targetAreas}
      - Injuries/Limitations: ${injuries}
      - Dislikes (AVOID these exercise styles): ${dislikes}
      - Preferred Pacing: ${pacing}
      - Age: ${age}
      - Gender: ${gender}
      - Weight: ${weight}
      - Somatotype / Body Build: ${somatotype}
      - Posture Baseline Diagnostic: ${postureAssessment}
      
      SOMATOTYPE-SPECIFIC PROGRAMMING BIASES (MANDATORY):
      - Ectomorph (Leaner skeletal frame, faster metabolism, hardgainer):
        * Prioritize multi-joint compound builders with high mechanical tension.
        * Rep range: 8-12 reps. Rest intervals: 75-100s for compounds, 60s for isolation.
        * Avoid excessive high-intensity burnout sets.
      - Mesomorph (Athletic bone structure, broad clavicles, efficient muscle accretion):
        * Classic hypertrophy and progressive overload.
        * Rep range: 8-12 reps for compounds, 10-15 reps for isolation.
        * Rest intervals: 60-75s for compounds, 45-60s for isolation.
      - Endomorph (Wider pelvic/waist structure, slower metabolic rate, natural raw strength):
        * High workout density and elevated metabolic caloric expenditure.
        * Rep range: 10-15 reps. Shorter rest intervals: 45-60s.
        * Proactively incorporate full-body compounds from the catalog (e.g. ${dynamicFullBody}) when appropriate.

      POSTURE-AWARE PREHAB INJECTION (MANDATORY):
      - If the posture assessment indicates shoulder asymmetry, rounded shoulders, or forward head, include upper back prehab from the catalog (${dynamicUpperPrehab}).
      - If the posture assessment indicates pelvic tilt or knee alignment compensations, include posterior-chain stabilizers from the catalog (${dynamicLowerPrehab}).
      
      CRITICAL INSTRUCTION - STRICT DATABASE EXERCISE CATALOG:
      You are ONLY allowed to construct routines using exercises from the FitSense Database Catalog below.
      You MUST match the exercise names EXACTLY as listed. Do NOT invent, rephrase, or use any other exercises:
${formattedCatalog}
      
      DYNAMIC SPORTS-SCIENCE WEIGHT CALIBRATION RULES (MANDATORY):
      The user weighs ${userWeightKg} kg (~${Math.round(userWeightKg * 2.2)} lbs), has a fitness level of ${fitnessLevel}/5, and gender is ${gender}.
      You MUST specify a physiologically calibrated 'targetWeight' for EVERY exercise:
      - ${hasCustomDb
        ? `Dumbbell Movements (STRICT OWNED WEIGHTS): The user ONLY owns these Dumbbell pair sizes: [${dbOwnedText}]. Assign ONLY weights from [${dbOwnedText}] (lighter owned pair for isolation raises/curls, heavier owned pair for presses/rows/lunges/deadlifts). NEVER invent weights outside [${dbOwnedText}].`
        : `Dumbbell Isolation (e.g. Dumbbell Lateral Raises, Dumbbell Bicep Curls, Dumbbell Hammer Curls, Dumbbell Skull Crushers, Dumbbell Tricep Extensions): '${dbIsoKg} kg (${dbIsoLbs} lbs)' per hand. (NEVER suggest heavy weight or bodyweight!).\n      - Dumbbell Compound (e.g. Dumbbell Shoulder Press, Dumbbell Bench Press, Dumbbell Forward Lunges, Dumbbell Rows, Dumbbell Pullover, Dumbbell Goblet Squats, Dumbbell Deadlift, Dumbbell Romanian Deadlifts): '${dbCmpKg} kg (${dbCmpLbs} lbs)' per hand.`}
      - ${hasCustomBb && bbAchievableText
        ? `Barbell Compound (STRICT OWNED PLATES: ${bbPlatesText}): The user can load these exact total barbell weights: [${bbAchievableText}]. Assign ONLY weights from [${bbAchievableText}] for Barbell exercises.`
        : `Barbell Compound (e.g. Barbell Back Squat, Barbell Bench Press, Barbell Deadlift, Barbell Bent Over Row, Barbell Overhead Press, Barbell Romanian Deadlift): '${bbCmpKg} kg (${bbCmpLbs} lbs)'.`}
      - ${hasCustomKb
        ? `Kettlebell Movements (STRICT OWNED WEIGHTS): The user ONLY owns these Kettlebell sizes: [${kbOwnedText}]. You MUST pick 'targetWeight' STRICTLY from [${kbOwnedText}] (use heavier owned size for Goblet Squats Kettlebell, Kettlebell Swings, Kettlebell Deadlift, and Kettlebell Romanian Deadlift; moderate owned size for Kettlebell Rows, Kettlebell Forward Lunges, and Kettlebell Bulgarian Split Squats; lighter owned size for Kettlebell Overhead Press, Kettlebell Tricep Extensions, and Kettlebell Russian Twists). NEVER output unowned formula weights if they are not in [${kbOwnedText}].`
        : `Kettlebell Movements (e.g. Goblet Squats Kettlebell, Kettlebell Overhead Press, Kettlebell Forward Lunges, Kettlebell Rows, Kettlebell Deadlift, Kettlebell Romanian Deadlift): '${kbCmpKg} kg (${kbCmpLbs} lbs)'. Core/twists: '${Math.max(4, Math.round(kbCmpKg * 0.6))} kg (${Math.max(10, Math.round(kbCmpKg * 0.6 * 2.2))} lbs)'.`}
      - Resistance Band Isolation: Output 'Light Band' or 'Medium Band'.
      - Resistance Band Compound: Output 'Medium Band' or 'Heavy Band'.
      - Bodyweight Movements: Output 'Bodyweight'.
      CRITICAL: NEVER output 'Bodyweight' or null for a Dumbbell, Barbell, or Kettlebell exercise!
      
      CRITICAL SPLIT INTEGRITY RULES (MANDATORY):
      1. UPPER BODY ROUTINES MUST ONLY CONTAIN UPPER BODY EXERCISES (Chest, Back, Arms, Shoulders) and safe Core. NEVER substitute Lower Body movements (like Deadlifts, Squats, Glute Bridges, Lateral Walks) into an Upper Body routine!
      2. LOWER BODY ROUTINES MUST ONLY CONTAIN LOWER BODY EXERCISES (Quads, Hamstrings, Glutes, Calves) and safe Core. NEVER substitute Upper Body movements into a Lower Body routine!
      3. If injuries limit an area (e.g. Shoulder injury on an Upper Body day), you MUST use ONLY the safe Upper Body exercises provided in the catalog above (${dynamicSafeUpper}) plus safe Core. Do NOT inject leg exercises on an Upper Body day!

      CRITICAL EQUIPMENT SELECTION CONSTRAINT (MANDATORY):
      The user's available equipment is: "${equipment}".
      You MUST ONLY choose exercises that use the equipment the user owns.
      - If the user does NOT have Barbells, NEVER include any Barbell exercises.
      - If the user does NOT have Dumbbells${!hasDumbbells && !hasFullGym ? ' (THIS USER DOES NOT OWN DUMBBELLS)' : ''}, NEVER include any Dumbbell exercises (no Dumbbell Bicep Curls, Dumbbell Hammer Curls, Dumbbell Bulgarian Split Squats, Dumbbell Skull Crushers, Dumbbell Tricep Extensions, Dumbbell Bench Press, Dumbbell Forward Lunges, etc.).
      - If the user does NOT have Kettlebells, NEVER include any Kettlebell exercises.
      - If the user does NOT have Resistance Bands, NEVER include any Resistance Band exercises.
      - If the user has Resistance Bands, actively prescribe resistance band exercises available in the catalog (Upper Body: ${dynamicBandUpper}; Lower Body: ${dynamicBandLower}).
      - Bodyweight exercises are always accessible and acceptable.

      ${injuries.toLowerCase().includes('knee') ? "CRITICAL INJURY RULE: The user has a Knee injury. You MUST strictly AVOID ALL Squats, Lunges, Deadlifts (including Romanian Deadlifts), and jumping cardio. Stick strictly to safe lower body (glute/hip/calf) exercises from the catalog above plus safe Upper Body and Core exercises." : ""}
      ${injuries.toLowerCase().includes('lower back') ? "CRITICAL INJURY RULE: The user has a Lower Back injury. You MUST strictly AVOID Deadlifts, Romanian Deadlifts, Barbell Back Squats, and Bent-Over Rows. Focus on supported movements from the catalog above and core stability." : ""}
      ${injuries.toLowerCase().includes('shoulder') ? `CRITICAL INJURY RULE: The user has a Shoulder injury. You MUST strictly AVOID all overhead presses, bench presses, push-ups, lateral raises, and dips. Maintain Split Integrity using safe Upper Body pulls and arm isolation (${dynamicSafeUpper}). NEVER place leg exercises on an Upper Body day!` : ""}
      ${injuries.toLowerCase().includes('neck') ? "CRITICAL INJURY RULE: The user has a Neck injury. You MUST strictly AVOID Barbell Back Squat, Bodyweight Pike Push-Ups, and Bodyweight Bicycle Crunches." : ""}
      ${injuries.toLowerCase().includes('chest') ? "CRITICAL INJURY RULE: The user has a Chest injury. You MUST strictly AVOID Bench Presses (all variants), Push-Ups, Dips, and Pullovers." : ""}
      ${injuries.toLowerCase().includes('elbow') ? "CRITICAL INJURY RULE: The user has an Elbow injury. You MUST strictly AVOID high-shear triceps extension isolation and deep joint compression: Dumbbell Skull Crushers, Tricep Extensions, Push-downs, Bodyweight Triceps Dips, and Pike Push-Ups. For Chest and Shoulders, prioritize joint-friendly Dumbbell Bench Press, Push-Ups with neutral/45-degree elbow path, and lateral raises." : ""}
      ${injuries.toLowerCase().includes('oblique') || injuries.toLowerCase().includes('abs') ? "CRITICAL INJURY RULE: The user has an Abdominal/Oblique injury. You MUST strictly AVOID Crunches, Pull-Up Bar Hanging Leg Raises, Kettlebell Russian Twists, Heavy Squats, and Heavy Deadlifts." : ""}
      ${injuries.toLowerCase().includes('hip') ? "CRITICAL INJURY RULE: The user has a Hip injury. You MUST strictly AVOID Squats, Lunges, Deadlifts, and Bodyweight Mountain Climbers." : ""}
      ${injuries.toLowerCase().includes('wrist') ? "CRITICAL INJURY RULE: The user has a Wrist injury. You MUST strictly AVOID floor palm hyperextension movements like Bodyweight Push-Ups, Bodyweight Burpees, Bodyweight Mountain Climbers, Bodyweight Triceps Dips, and Bodyweight Pike Push-Ups." : ""}
      ${injuries.toLowerCase().includes('ankle') ? "CRITICAL INJURY RULE: The user has an Ankle injury. You MUST strictly AVOID high-impact jumping and running movements like Bodyweight Burpees, Bodyweight Jumping Jacks, Bodyweight High Knees, and Calf Raises." : ""}

      TARGET AREA FOCUS RULE (MANDATORY):
      The user's targeted focus areas are: "${targetAreas}".
      If the user specified focus areas (such as "Chest", "Upper Body", "Arms", "Core"), you MUST ensure their routines actively feature core builder exercises targeting those specific muscle groups using safe exercises from the catalog above. For example, if "Chest" is a target, you MUST prescribe chest builders like "Dumbbell Bench Press" or "Bodyweight Push-Ups" on their upper body / push days.${safeChestExercises.length > 0 && (targetAreas.toLowerCase().includes('chest') || targetAreas.toLowerCase().includes('upper')) ? `\n      For Chest / Upper Body target, you MUST prescribe these verified joint-safe chest builders from the catalog on upper body/push days: ${dynamicChestExercises}.` : ''}

      WEEKLY PROGRAM TITLE RULE:
      You MUST provide an inspiring, sports-science title for the entire weekly training program ('programName') that reflects the user's primary goal and target areas (e.g., 'Full-Body Hypertrophy Split', 'Push/Pull/Legs Strength Phase', 'Metabolic Definition & Core').

      Create a separate routine for EACH of their Available Days using ONLY the allowed Database exercises above. 
      Ensure the exercises respect their equipment limitations and injuries!
      
      EQUIPMENT UTILIZATION RULE: You MUST actively utilize the specific equipment the user has. If their profile says they have Dumbbells, Barbells, Resistance Bands, or Kettlebells, you MUST prioritize those exercises over basic bodyweight exercises.
      
      WEIGHT SELECTION RULE: When assigning 'targetWeight' for Dumbbell, Barbell, or Kettlebell exercises, you MUST select ONLY from the specific sizes/weights the user owns as specified in their equipment profile${hasCustomKb ? ` (Owned Kettlebells: ${kbOwnedText})` : ''}${hasCustomDb ? ` (Owned Dumbbells: ${dbOwnedText})` : ''}${hasCustomBb && bbAchievableText ? ` (Owned Barbell Plates: ${bbPlatesText}; Achievable Loads: ${bbAchievableText})` : ''}.
      
      EXERCISE COUNT RULE: You MUST provide exactly 4 to 6 different exercises per day.
      
      CRITICAL VARIETY RULE: You MUST provide a diverse selection of exercises. Do NOT repeat the exact same exercises every single day.
    `;

    let retries = 3;
    while (retries > 0) {
      try {
        const response = await this.ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              description: "The complete weekly workout program with cohesive title and daily routines",
              properties: {
                programName: {
                  type: Type.STRING,
                  description: "Cohesive title for the entire weekly plan based on the user profile (MAX 5 WORDS), e.g., 'Full-Body Hypertrophy Split', 'Upper/Lower Strength Phase', 'Athletic Conditioning & Core'"
                },
                routines: {
                  type: Type.ARRAY,
                  description: "A list of workout routines for each available day",
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      day: { type: Type.STRING, description: "The day of the week, e.g., 'Monday'" },
                      name: { type: Type.STRING, description: "Short name of the routine (MAX 5 WORDS), e.g., 'Upper Body Strength'" },
                      description: { type: Type.STRING, description: "Very brief description of the goal for this session (MAX 1 SENTENCE)" },
                      exercises: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            name: { type: Type.STRING, description: "Name of the exercise" },
                            sets: { type: Type.INTEGER, description: "Number of sets" },
                            reps: { type: Type.INTEGER, description: "Number of reps (nullable if duration based)", nullable: true },
                            durationSecs: { type: Type.INTEGER, description: "Duration in seconds (nullable if rep based)", nullable: true },
                            restSecs: { type: Type.INTEGER, description: "Rest time between sets in seconds" },
                            targetWeight: { type: Type.STRING, description: "Suggested weight (e.g. '20kg') based strictly on user's available equipment. Null if bodyweight.", nullable: true },
                            notes: { type: Type.STRING, description: "Form cues or advice", nullable: true }
                          },
                          required: ["name", "sets", "restSecs"]
                        }
                      }
                    },
                    required: ["day", "name", "description", "exercises"]
                  }
                }
              },
              required: ["programName", "routines"]
            }
          }
        });

        if (!response.text) {
          throw new Error("AI returned empty response");
        }

        const parsed = JSON.parse(response.text);
        let programName: string = parsed.programName || '';
        let routines: any[] = [];
        if (Array.isArray(parsed)) {
          routines = parsed;
        } else if (Array.isArray(parsed.routines)) {
          routines = parsed.routines;
        }

        routines = this.enforceCatalogCompliance(routines, safeCatalog, customerProfile);

        if (!programName) {
          const userGoal = customerProfile.goal || 'Strength & Conditioning';
          programName = `${userGoal} Program`;
        }

        return { programName, routines };
      } catch (error: any) {
        if (error?.status === 503 && retries > 1) {
          this.logger.warn(`Gemini API 503 Overloaded. Retrying in 2 seconds... (${retries - 1} attempts left)`);
          await new Promise(res => setTimeout(res, 2000));
          retries--;
          continue;
        }

        this.logger.error('Error generating workout plan from Gemini', error);
        throw error;
      }
    }
  }

  private normalizeCatalogKey(name: string): string {
    return String(name || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .replace(/([^s])s$/, '$1');
  }

  /**
   * Resolves LLM exercise names strictly against the active equipment-safe database catalog.
   * Rejects or substitutes any exercise not compatible with the user's equipment,
   * and normalizes targetWeight against user-owned sizes.
   */
  private enforceCatalogCompliance(
    routines: any[],
    safeCatalog: ExerciseCatalogItem[],
    customerProfile: any,
  ): any[] {
    const userEquipment = customerProfile?.equipment;
    const rawEquipList: string[] = (
      Array.isArray(userEquipment)
        ? userEquipment
        : typeof userEquipment === 'string'
          ? userEquipment.split(',')
          : []
    )
      .map((e: string) => String(e || '').toLowerCase().trim())
      .filter(Boolean);

    const hasFullGym =
      rawEquipList.length === 0 ||
      rawEquipList.some((eq) => eq.includes('full gym') || eq.includes('commercial gym'));
    const hasDumbbells = hasFullGym || rawEquipList.some((eq) => eq.includes('dumbbell'));
    const hasKettlebells = hasFullGym || rawEquipList.some((eq) => eq.includes('kettlebell'));
    const hasBands = hasFullGym || rawEquipList.some((eq) => eq.includes('band'));
    const hasBarbells = hasFullGym || rawEquipList.some((eq) => eq.includes('barbell'));

    const equipmentSafeCatalog = safeCatalog.filter((item) =>
      isExerciseCompatibleWithEquipment(item.name, item.equipment, userEquipment),
    );
    const activeCatalog = equipmentSafeCatalog.length > 0 ? equipmentSafeCatalog : safeCatalog;

    const byNorm = new Map<string, ExerciseCatalogItem>();
    for (const item of activeCatalog) {
      byNorm.set(this.normalizeCatalogKey(item.name), item);
    }

    const resolveAliasToCatalog = (rawName: string): ExerciseCatalogItem | undefined => {
      const key = this.normalizeCatalogKey(rawName);
      if (byNorm.has(key)) return byNorm.get(key);

      const synonymTargets: Record<string, string[]> = {
        pushup: ['bodyweightpushup'],
        pushups: ['bodyweightpushup'],
        bodyweightpushups: ['bodyweightpushup'],
        benchpress: [
          ...(hasDumbbells ? ['dumbbellbenchpress'] : []),
          ...(hasBarbells ? ['barbellbenchpress'] : []),
          'bodyweightpushup',
        ],
        flatbenchpress: [
          ...(hasDumbbells ? ['dumbbellbenchpress'] : []),
          ...(hasBarbells ? ['barbellbenchpress'] : []),
          'bodyweightpushup',
        ],
        dumbbellbenchpress: ['dumbbellbenchpress'],
        barbellbenchpress: ['barbellbenchpress'],
        dumbbellpress: [
          ...(hasDumbbells ? ['dumbbellbenchpress', 'dumbbellshoulderpress'] : []),
          'bodyweightpushup',
        ],
        chestpress: [
          ...(hasDumbbells ? ['dumbbellbenchpress'] : []),
          ...(hasBarbells ? ['barbellbenchpress'] : []),
          'bodyweightpushup',
        ],
        dumbbellchestpress: hasDumbbells ? ['dumbbellbenchpress'] : ['bodyweightpushup'],
        pikepushup: ['bodyweightpikepushup'],
        squat: ['bodyweightsquat'],
        calfraise: [
          ...(hasKettlebells ? ['kettlebellcalfraise'] : []),
          ...(hasDumbbells ? ['dumbbellcalfraise'] : []),
          'bodyweightcalfraise',
        ],
        bicepcurl: hasDumbbells
          ? ['dumbbellbicepcurl', 'resistancebandbicepcurl', 'barbellbicepcurl']
          : hasBands
            ? ['resistancebandbicepcurl', 'barbellbicepcurl']
            : ['barbellbicepcurl'],
        hammercurl: hasDumbbells ? ['dumbbellhammercurl'] : [],
        skullcrusher: hasDumbbells ? ['dumbbellskullcrusher'] : [],
        tricepextension: [
          ...(hasDumbbells ? ['dumbbelltricepextension'] : []),
          ...(hasKettlebells ? ['kettlebelltricepextension'] : []),
        ],
        lateralraise: hasDumbbells
          ? ['dumbbelllateralraise', 'resistancebandlateralraise']
          : ['resistancebandlateralraise'],
        shoulderpress: [
          ...(hasDumbbells ? ['dumbbellshoulderpress'] : []),
          ...(hasBands ? ['resistancebandshoulderpress'] : []),
          ...(hasKettlebells ? ['kettlebelloverheadpress'] : []),
          ...(hasBarbells ? ['barbelloverheadpress'] : []),
        ],
        overheadpress: [
          ...(hasKettlebells ? ['kettlebelloverheadpress'] : []),
          ...(hasBands ? ['resistancebandshoulderpress'] : []),
          ...(hasBarbells ? ['barbelloverheadpress'] : []),
          ...(hasDumbbells ? ['dumbbellshoulderpress'] : []),
        ],
        deadlift: [
          ...(hasBarbells ? ['barbelldeadlift', 'barbellromaniandeadlift'] : []),
          ...(hasDumbbells ? ['dumbbelldeadlift', 'dumbbellromaniandeadlift'] : []),
          ...(hasKettlebells ? ['kettlebelldeadlift', 'kettlebellromaniandeadlift'] : []),
        ],
        romaniandeadlift: [
          ...(hasKettlebells ? ['kettlebellromaniandeadlift', 'kettlebelldeadlift'] : []),
          ...(hasDumbbells ? ['dumbbellromaniandeadlift', 'dumbbelldeadlift'] : []),
          ...(hasBarbells ? ['barbellromaniandeadlift', 'barbelldeadlift'] : []),
        ],
        row: [
          ...(hasKettlebells ? ['kettlebellrow'] : []),
          ...(hasDumbbells ? ['dumbbellrow', 'dumbbellbentoverrow'] : []),
          ...(hasBarbells ? ['barbellbentoverrow'] : []),
        ],
        bentoverrow: [
          ...(hasBarbells ? ['barbellbentoverrow'] : []),
          ...(hasDumbbells ? ['dumbbellbentoverrow', 'dumbbellrow'] : []),
          ...(hasKettlebells ? ['kettlebellrow'] : []),
        ],
        lunge: [
          ...(hasKettlebells ? ['kettlebellforwardlunge'] : []),
          ...(hasDumbbells ? ['dumbbellforwardlunge'] : []),
          'bodyweightforwardlunge',
          'bodyweightwalkinglunge',
          'bodyweightreverselunge',
        ],
        forwardlunge: [
          ...(hasKettlebells ? ['kettlebellforwardlunge'] : []),
          ...(hasDumbbells ? ['dumbbellforwardlunge'] : []),
          'bodyweightforwardlunge',
        ],
        dumbbelllunge: ['dumbbellforwardlunge'],
        kettlebelllunge: ['kettlebellforwardlunge'],
        reverselunge: [
          ...(hasKettlebells ? ['kettlebellreverselunge'] : []),
          ...(hasDumbbells ? ['dumbbellreverselunge'] : []),
          'bodyweightreverselunge',
        ],
        walkinglunge: [
          ...(hasKettlebells ? ['kettlebellwalkinglunge'] : []),
          ...(hasDumbbells ? ['dumbbellwalkinglunge'] : []),
          'bodyweightwalkinglunge',
        ],
        bulgariansplitsquat: [
          ...(hasDumbbells ? ['dumbbellbulgariansplitsquat'] : []),
          ...(hasKettlebells ? ['kettlebellbulgariansplitsquat'] : []),
          'bodyweightbulgariansplitsquat',
        ],
        dip: ['bodyweighttricepsdip'],
        tricepsdip: ['bodyweighttricepsdip'],
        tricepsdipsusingasturdychairbench: ['bodyweighttricepsdip'],
        reverselungesalternatingleg: ['bodyweightreverselunge'],
        hanginglegraise: ['pullupbarhanginglegraise'],
        legraise: ['pullupbarhanginglegraise'],
        plank: ['bodyweightplank'],
        burpee: ['bodyweightburpee'],
        jumpingjack: ['bodyweightjumpingjack'],
        highknee: ['bodyweighthighknee'],
        mountainclimber: ['bodyweightmountainclimber'],
        bicyclecrunch: ['bodyweightbicyclecrunch'],
        crunch: ['bodyweightcrunch'],
        hollowbodyhold: ['bodyweighthollowbodyhold'],
        superman: ['bodyweightsuperman'],
        russiantwist: hasKettlebells ? ['kettlebellrussiantwist'] : [],
        swing: hasKettlebells ? ['kettlebellswing'] : [],
        glutebridge: ['bandedglutebridge'],
        gobletsquat:
          hasKettlebells && !hasDumbbells
            ? ['gobletsquatskettlebell']
            : ['dumbbellgobletsquat', 'gobletsquatskettlebell'],
        gobletsquatsdumbbell: ['dumbbellgobletsquat'],
        gobletsquatdumbbell: ['dumbbellgobletsquat'],
        kettlebellgobletsquat: ['gobletsquatskettlebell'],
        gobletsquatkettlebell: ['gobletsquatskettlebell'],
        pullup: ['pullupbarpullup'],
      };

      const targets = synonymTargets[key];
      if (targets) {
        for (const t of targets) {
          const match = byNorm.get(t);
          if (match) return match;
        }
      }
      return undefined;
    };

    const inferDesiredCategory = (routineName: string): string | null => {
      const lower = String(routineName || '').toLowerCase();
      if (lower.includes('lower') || lower.includes('leg') || lower.includes('glute')) return 'Lower Body';
      if (lower.includes('upper') || lower.includes('chest') || lower.includes('back') || lower.includes('arm') || lower.includes('shoulder') || lower.includes('push') || lower.includes('pull')) return 'Upper Body';
      if (lower.includes('core') || lower.includes('ab')) return 'Core';
      if (lower.includes('cardio') || lower.includes('hiit') || lower.includes('condition')) return 'Cardio';
      return null;
    };

    return (routines || []).map((routine) => {
      const desiredCat = inferDesiredCategory(routine?.name);
      const usedNames = new Set<string>();
      const validExercises: any[] = [];

      for (const ex of routine?.exercises || []) {
        const matched = resolveAliasToCatalog(ex?.name || '');
        if (
          matched &&
          isExerciseCompatibleWithEquipment(matched.name, matched.equipment, userEquipment)
        ) {
          if (!usedNames.has(matched.name)) {
            usedNames.add(matched.name);
            validExercises.push({
              ...ex,
              name: matched.name,
              targetWeight: calibrateExerciseTargetWeight(
                customerProfile,
                matched.name,
                ex?.targetWeight,
              ),
            });
          }
          continue;
        }

        const candidatePool = activeCatalog.filter(
          (c) =>
            !usedNames.has(c.name) &&
            isExerciseCompatibleWithEquipment(c.name, c.equipment, userEquipment) &&
            (!desiredCat || c.category === desiredCat || c.category === 'Core'),
        );
        const substitute =
          candidatePool.find((c) => c.category === desiredCat) ||
          candidatePool[0] ||
          activeCatalog.find(
            (c) =>
              !usedNames.has(c.name) &&
              isExerciseCompatibleWithEquipment(c.name, c.equipment, userEquipment),
          );

        if (substitute) {
          this.logger.warn(
            `Rejected non-catalog or incompatible AI exercise "${ex?.name}"; substituted "${substitute.name}".`,
          );
          usedNames.add(substitute.name);
          validExercises.push({
            ...ex,
            name: substitute.name,
            targetWeight: calibrateExerciseTargetWeight(customerProfile, substitute.name),
          });
        } else {
          this.logger.warn(`Dropped non-catalog AI exercise "${ex?.name}" with no available substitute.`);
        }
      }

      // Industry Standard Target-Area Guarantee:
      // If the user's primary focus includes Chest, ensure upper body/push/full body routines actively include safe chest builders.
      const isChestTargeted =
        String(customerProfile?.targetAreas || '').toLowerCase().includes('chest') ||
        (Array.isArray(customerProfile?.targetAreas) &&
          customerProfile.targetAreas.some((t: string) => String(t).toLowerCase().includes('chest')));

      const routineLower = String(routine?.name || '').toLowerCase();
      const isUpperOrPushOrFull =
        desiredCat === 'Upper Body' ||
        !desiredCat ||
        routineLower.includes('push') ||
        routineLower.includes('upper') ||
        routineLower.includes('chest') ||
        routineLower.includes('full body');

      const hasChestEx = validExercises.some((ex) => {
        const l = String(ex.name || '').toLowerCase();
        return l.includes('bench press') || l.includes('push-up') || l.includes('chest');
      });

      if (isChestTargeted && isUpperOrPushOrFull && !hasChestEx) {
        const safeChestCandidate = activeCatalog.find(
          (c) =>
            !usedNames.has(c.name) &&
            isExerciseCompatibleWithEquipment(c.name, c.equipment, userEquipment) &&
            (c.name.toLowerCase().includes('bench press') || c.name.toLowerCase().includes('push-up')) &&
            !this.getExerciseContraindications(c.name).includes('chest'),
        );
        if (safeChestCandidate) {
          usedNames.add(safeChestCandidate.name);
          const calibratedChestWeight = calibrateExerciseTargetWeight(customerProfile, safeChestCandidate.name);
          if (validExercises.length >= 6) {
            const replIdx = validExercises.findIndex(
              (ex) => !ex.name.toLowerCase().includes('compound') && !ex.name.toLowerCase().includes('pull'),
            );
            if (replIdx !== -1) {
              validExercises[replIdx] = {
                name: safeChestCandidate.name,
                sets: 3,
                reps: 10,
                restSecs: 60,
                targetWeight: calibratedChestWeight,
              };
            }
          } else {
            validExercises.unshift({
              name: safeChestCandidate.name,
              sets: 3,
              reps: 10,
              restSecs: 60,
              targetWeight: calibratedChestWeight,
            });
          }
        }
      }

      return {
        ...routine,
        exercises: validExercises,
      };
    });
  }
}
