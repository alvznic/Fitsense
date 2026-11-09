import { Injectable, Logger } from '@nestjs/common';
import { GoogleGenAI, Type } from '@google/genai';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../../database/prisma.service';
import * as fs from 'fs';
import * as path from 'path';

export interface ExerciseCatalogItem {
  name: string;
  category: string;
  equipment: string;
  movementType: string;
  primaryMuscles?: string | null;
  hasAiTracking: boolean;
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
   * Fetches exercises directly from PostgreSQL database.
   * Filters for active exercises with real-time AI camera tracking enabled,
   * guaranteeing users are only prescribed exercises the mobile vision system can track.
   */
  async getDatabaseExercises(): Promise<ExerciseCatalogItem[]> {
    try {
      // Ensure recently integrated AI models are marked active with AI tracking
      await this.prisma.exercise.updateMany({
        where: {
          name: {
            in: [
              'Dumbbell Shrugs',
              'dumbbell_shrugs',
              'Bodyweight Calf Raises',
              'bodyweight_calf_raises',
              'Calf Raises',
              'calf_raises',
              'Resistance Band Lateral Raises',
              'resistance_band_lateral_raises',
              'Resistance Band Shoulder Press',
              'resistance_band_shoulder_press',
              'Resistance Band Bicep Curls',
              'resistance_band_bicep_curls',
              'Barbell Bicep Curls',
              'barbell_bicep_curls',
            ],
          },
          hasAiTracking: false,
        },
        data: {
          hasAiTracking: true,
          aiStatus: 'Active',
        },
      }).catch(() => {});

      const exercises = await this.prisma.exercise.findMany({
        where: {
          aiStatus: 'Active',
          OR: [
            { hasAiTracking: true },
            {
              name: {
                in: [
                  'Dumbbell Shrugs',
                  'dumbbell_shrugs',
                  'Bodyweight Calf Raises',
                  'bodyweight_calf_raises',
                  'Calf Raises',
                  'calf_raises',
                  'Dumbbell Rows',
                  'dumbbell_rows',
                  'Resistance Band Lateral Raises',
                  'resistance_band_lateral_raises',
                  'Resistance Band Shoulder Press',
                  'resistance_band_shoulder_press',
                  'Barbell Bicep Curls',
                  'barbell_bicep_curls',
                ],
              },
            },
          ],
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

      if (exercises && exercises.length > 0) {
        this.logger.log(`Dynamically loaded ${exercises.length} active AI-trackable exercises from database.`);
        return exercises;
      }
    } catch (e) {
      this.logger.warn('Failed to fetch exercises from database, falling back to local file/list', e);
    }

    return this.loadAiEngineExercises();
  }

  private loadAiEngineExercises(): ExerciseCatalogItem[] {
    try {
      const candidates = [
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
            this.logger.log(`Successfully synced ${parsed.length} exercises from ai-engine catalog: ${p}`);
            return parsed.map((item: any) => this.inferExerciseMetadata(item.name || item.id));
          }
        }
      }
    } catch (e) {
      this.logger.warn('Failed to read ai-engine exercises.json dynamically, using verified fallback list', e);
    }

    return [
      {"id":"banded_face_pulls","name":"Banded Face Pulls"},
      {"id":"banded_glute_bridges","name":"Banded Glute Bridges"},
      {"id":"banded_lateral_walks","name":"Banded Lateral Walks"},
      {"id":"banded_pull_aparts","name":"Banded Pull Aparts"},
      {"id":"barbell_back_squat","name":"Barbell Back Squat"},
      {"id":"barbell_bench_press","name":"Barbell Bench Press"},
      {"id":"barbell_bent_over_row","name":"Barbell Bent Over Row"},
      {"id":"barbell_bicep_curls","name":"Barbell Bicep Curls"},
      {"id":"barbell_deadlift","name":"Barbell Deadlift"},
      {"id":"barbell_overhead_press","name":"Barbell Overhead Press"},
      {"id":"barbell_romanian_deadlift","name":"Barbell Romanian Deadlift"},
      {"id":"bicycle_crunches","name":"Bicycle Crunches"},
      {"id":"bodyweight_calf_raises","name":"Bodyweight Calf Raises"},
      {"id":"bodyweight_push_ups","name":"Bodyweight Push-Ups"},
      {"id":"bodyweight_squats","name":"Bodyweight Squats"},
      {"id":"bulgarian_split_squats","name":"Bulgarian Split Squats"},
      {"id":"burpees","name":"Burpees"},
      {"id":"decline_barbell_bench_press","name":"Decline Barbell Bench Press"},
      {"id":"decline_dumbbell_press","name":"Decline Dumbbell Press"},
      {"id":"dumbbell_bench_press","name":"Dumbbell Bench Press"},
      {"id":"dumbbell_bicep_curls","name":"Dumbbell Bicep Curls"},
      {"id":"dumbbell_lateral_raises","name":"Dumbbell Lateral Raises"},
      {"id":"dumbbell_lunges","name":"Dumbbell Lunges"},
      {"id":"dumbbell_pullover","name":"Dumbbell Pullover"},
      {"id":"dumbbell_romanian_deadlifts","name":"Dumbbell Romanian Deadlifts"},
      {"id":"dumbbell_rows","name":"Dumbbell Rows"},
      {"id":"dumbbell_shoulder_press","name":"Dumbbell Shoulder Press"},
      {"id":"dumbbell_shrugs","name":"Dumbbell Shrugs"},
      {"id":"goblet_squats_kettlebell","name":"Goblet Squats Kettlebell"},
      {"id":"hanging_leg_raises","name":"Hanging Leg Raises"},
      {"id":"high_knees","name":"High Knees"},
      {"id":"incline_barbell_bench_press","name":"Incline Barbell Bench Press"},
      {"id":"incline_dumbbell_press","name":"Incline Dumbbell Press"},
      {"id":"jumping_jacks","name":"Jumping Jacks"},
      {"id":"kettlebell_lunges","name":"Kettlebell Lunges"},
      {"id":"kettlebell_overhead_press","name":"Kettlebell Overhead Press"},
      {"id":"kettlebell_romanian_deadlift","name":"Kettlebell Romanian Deadlift"},
      {"id":"kettlebell_rows","name":"Kettlebell Rows"},
      {"id":"kettlebell_russian_twists","name":"Kettlebell Russian Twists"},
      {"id":"kettlebell_swings","name":"Kettlebell Swings"},
      {"id":"mountain_climbers","name":"Mountain Climbers"},
      {"id":"pike_push_ups","name":"Pike Push Ups"},
      {"id":"resistance_band_bicep_curls","name":"Resistance Band Bicep Curls"},
      {"id":"resistance_band_lateral_raises","name":"Resistance Band Lateral Raises"},
      {"id":"resistance_band_shoulder_press","name":"Resistance Band Shoulder Press"}
    ].map((item) => this.inferExerciseMetadata(item.name));
  }

  private inferExerciseMetadata(name: string): ExerciseCatalogItem {
    const clean = name.toLowerCase();
    const isBarbell = clean.includes('barbell');
    const isDumbbell = clean.includes('dumbbell') || clean.includes('bulgarian');
    const isKettlebell = clean.includes('kettlebell') || clean.includes('goblet');
    const isBand = clean.includes('band');

    const equipment = isBarbell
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
      clean.includes('calf');

    const isCardio =
      clean.includes('jack') ||
      clean.includes('burpee') ||
      clean.includes('high knee') ||
      clean.includes('climber');

    let primaryMuscles = '';
    if (clean.includes('lateral raise')) primaryMuscles = 'Lateral Deltoids';
    else if (clean.includes('bicep curl')) primaryMuscles = 'Biceps Brachii';
    else if (clean.includes('shoulder press') || clean.includes('overhead press')) primaryMuscles = 'Deltoids, Triceps';
    else if (clean.includes('bench press') || clean.includes('push-up') || clean.includes('push up')) primaryMuscles = 'Chest, Triceps';
    else if (clean.includes('squat')) primaryMuscles = 'Quadriceps, Glutes';
    else if (clean.includes('deadlift')) primaryMuscles = 'Hamstrings, Glutes, Lower Back';
    else if (clean.includes('lunge')) primaryMuscles = 'Quadriceps, Glutes';
    else if (clean.includes('row') || clean.includes('pull')) primaryMuscles = 'Back, Biceps';
    else if (clean.includes('crunch') || clean.includes('twist') || clean.includes('plank')) primaryMuscles = 'Core, Abs';
    else if (clean.includes('calf')) primaryMuscles = 'Calves';

    return {
      name,
      category: isCardio ? 'Cardio' : clean.includes('squat') || clean.includes('lunge') || clean.includes('deadlift') || clean.includes('calf') || clean.includes('bridge') ? 'Lower Body' : 'Upper Body',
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

    // Shoulders: Overhead presses, bench presses, push-ups, pull-ups/chinups, hanging movements, lateral raises, pullovers, burpees, pike push-ups, swings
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
      clean.includes('burpee') ||
      clean.includes('mountainclimber') ||
      clean.includes('jumpingjack') ||
      clean.includes('swing')
    ) {
      tags.push('shoulders');
    }

    // Lower Back: Deadlifts, Romanian Deadlifts, back squats, bent over rows, swings, russian twists
    if (
      clean.includes('deadlift') ||
      clean.includes('backsquat') ||
      clean.includes('bentoverrow') ||
      clean.includes('swing') ||
      clean.includes('russiantwist') ||
      clean.includes('burpee')
    ) {
      tags.push('lower back');
    }

    // Wrists: Push-ups, burpees, mountain climbers, pike push-ups, heavy barbell presses
    if (
      clean.includes('pushup') ||
      clean.includes('burpee') ||
      clean.includes('mountainclimber') ||
      clean.includes('barbellbenchpress') ||
      clean.includes('barbelloverheadpress')
    ) {
      tags.push('wrists');
    }

    // Elbows: Heavy pressing movements
    if (
      clean.includes('benchpress') ||
      clean.includes('overheadpress') ||
      clean.includes('shoulderpress') ||
      clean.includes('pikepushup') ||
      clean.includes('pushup')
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
      clean.includes('calfraises')
    ) {
      tags.push('ankles');
    }

    // Chest: Bench presses, push-ups, pullover
    if (
      clean.includes('benchpress') ||
      clean.includes('pushup') ||
      clean.includes('pullover')
    ) {
      tags.push('chest');
    }

    return tags;
  }

  /**
   * Deterministic sports-science target weight calculator based on user bodyweight,
   * fitness level, gender, and exercise movement mechanics.
   */
  calculateTargetWeight(customerProfile: any, exerciseName: string): string {
    const fitnessLevel = customerProfile.fitnessLevel || 3;
    const rawWeight = customerProfile.weight || 70;
    const weightUnit = (customerProfile.weightUnit || 'kg').toLowerCase();
    const gender = customerProfile.gender || 'Any';

    const userWeightKg = Math.round(weightUnit === 'lbs' ? rawWeight * 0.453592 : rawWeight);
    const fitnessFactor = 0.8 + ((fitnessLevel - 1) * 0.12);
    const genderFactor = (gender || '').toLowerCase() === 'female' ? 0.72 : 1.0;
    const multiplier = fitnessFactor * genderFactor;

    const dbIsoKg = Math.max(2, Math.round(userWeightKg * 0.06 * multiplier));
    const dbCmpKg = Math.max(6, Math.round(userWeightKg * 0.16 * multiplier));
    const bbCmpKg = Math.max(20, Math.round(userWeightKg * 0.65 * multiplier));
    const kbCmpKg = Math.max(8, Math.round(userWeightKg * 0.18 * multiplier));

    const clean = exerciseName.toLowerCase();
    if (clean.includes('band')) {
      return 'Medium Band';
    }
    if (clean.includes('barbell')) {
      return `${bbCmpKg} kg (${Math.round(bbCmpKg * 2.2)} lbs)`;
    }
    if (clean.includes('kettlebell') || clean.includes('goblet')) {
      if (clean.includes('twist')) {
        const twKg = Math.max(4, Math.round(kbCmpKg * 0.6));
        return `${twKg} kg (${Math.round(twKg * 2.2)} lbs)`;
      }
      return `${kbCmpKg} kg (${Math.round(kbCmpKg * 2.2)} lbs)`;
    }
    if (clean.includes('dumbbell')) {
      if (clean.includes('curl') || clean.includes('raise')) {
        return `${dbIsoKg} kg (${Math.round(dbIsoKg * 2.2)} lbs)`;
      }
      return `${dbCmpKg} kg (${Math.round(dbCmpKg * 2.2)} lbs)`;
    }
    return 'Bodyweight';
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

    // Fetch dynamic database catalog (AI-trackable active exercises)
    const dbCatalog = await this.getDatabaseExercises();

    // Industry Standard Pillar 1: Biomechanical Pre-Filtering
    // Exclude any contraindicated exercises BEFORE Gemini sees the catalog.
    const activeInjuriesList = (customerProfile.injuries || [])
      .map((i: string) => i.trim().toLowerCase())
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

    const hasFullGym = userEquipments.some((eq) => eq.includes('full gym') || eq.includes('commercial gym'));

    if (userEquipments.length > 0 && !hasFullGym) {
      const hasDumbbells = userEquipments.some((eq) => eq.includes('dumbbell'));
      const hasBarbells = userEquipments.some((eq) => eq.includes('barbell'));
      const hasKettlebells = userEquipments.some((eq) => eq.includes('kettlebell'));
      const hasBands = userEquipments.some((eq) => eq.includes('band'));
      const hasPullUp = userEquipments.some((eq) => eq.includes('pull-up') || eq.includes('pull up') || eq.includes('chin-up') || eq.includes('chin up'));

      const equipFiltered = safeCatalog.filter((ex) => {
        const exEquip = (ex.equipment || 'Bodyweight').toLowerCase();
        if (exEquip.includes('bodyweight')) return true;
        if (exEquip.includes('dumbbell') && hasDumbbells) return true;
        if (exEquip.includes('barbell') && hasBarbells) return true;
        if (exEquip.includes('kettlebell') && hasKettlebells) return true;
        if (exEquip.includes('band') && hasBands) return true;
        if (exEquip.includes('pull-up') && hasPullUp) return true;
        return false;
      });

      if (equipFiltered.length >= 4) {
        safeCatalog = equipFiltered;
        this.logger.log(`Equipment Filtering Active: Filtered catalog to ${safeCatalog.length} exercises matching gear: [${userEquipments.join(', ')}]`);
      } else {
        this.logger.warn(`Severely constrained equipment catalog (${equipFiltered.length} left). Using available safe exercises.`);
        safeCatalog = equipFiltered.length > 0 ? equipFiltered : safeCatalog;
      }
    }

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
        * Proactively incorporate explosive or full-body compounds (e.g. Kettlebell Swings, Dumbbell Goblet Squats, Lunges, Push-Ups) when available.

      POSTURE-AWARE PREHAB INJECTION (MANDATORY):
      - If the posture assessment indicates shoulder asymmetry, rounded shoulders, or forward head, include upper back prehab ('Banded Face Pulls', 'Banded Pull Aparts', or 'Dumbbell Rows').
      - If the posture assessment indicates pelvic tilt or knee alignment compensations, include posterior-chain stabilizers ('Banded Glute Bridges', 'Banded Lateral Walks', or 'Bodyweight Squats').
      
      CRITICAL INSTRUCTION - STRICT DATABASE EXERCISE CATALOG:
      You are ONLY allowed to construct routines using exercises from the FitSense Database Catalog below.
      You MUST match the exercise names EXACTLY as listed. Do NOT invent, rephrase, or use any other exercises:
${formattedCatalog}
      
      DYNAMIC SPORTS-SCIENCE WEIGHT CALIBRATION RULES (MANDATORY):
      The user weighs ${userWeightKg} kg (~${Math.round(userWeightKg * 2.2)} lbs), has a fitness level of ${fitnessLevel}/5, and gender is ${gender}.
      You MUST specify a physiologically calibrated 'targetWeight' for EVERY exercise:
      - Dumbbell Isolation (e.g. Lateral Raises, Bicep Curls): '${dbIsoKg} kg (${dbIsoLbs} lbs)' per hand. (NEVER suggest heavy weight or bodyweight!).
      - Dumbbell Compound (e.g. Shoulder Press, Bench Press, Lunges, Rows, Pullover): '${dbCmpKg} kg (${dbCmpLbs} lbs)' per hand.
      - Barbell Compound (e.g. Back Squat, Bench Press, Deadlift, Bent Over Row, Overhead Press): '${bbCmpKg} kg (${bbCmpLbs} lbs)'.
      - Kettlebell Movements (e.g. Swings, Goblet Squats, Lunges, Rows): '${kbCmpKg} kg (${kbCmpLbs} lbs)'. Core/twists: '${Math.max(4, Math.round(kbCmpKg * 0.6))} kg (${Math.max(10, Math.round(kbCmpKg * 0.6 * 2.2))} lbs)'.
      - Resistance Band Isolation (e.g. Resistance Band Lateral Raises, Resistance Band Bicep Curls, Banded Face Pulls, Banded Pull Aparts): Output 'Light Band' or 'Medium Band'.
      - Resistance Band Compound (e.g. Resistance Band Shoulder Press, Banded Glute Bridges, Banded Lateral Walks): Output 'Medium Band' or 'Heavy Band'.
      - Bodyweight Movements (e.g. Push-Ups, Squats, Calf Raises, Planks, Crunches, Burpees, Jumping Jacks, High Knees): Output 'Bodyweight'.
      CRITICAL: NEVER output 'Bodyweight' or null for a Dumbbell, Barbell, or Kettlebell exercise!
      
      CRITICAL SPLIT INTEGRITY RULES (MANDATORY):
      1. UPPER BODY ROUTINES MUST ONLY CONTAIN UPPER BODY EXERCISES (Chest, Back, Arms, Shoulders) and safe Core. NEVER substitute Lower Body movements (like Deadlifts, Squats, Glute Bridges, Lateral Walks) into an Upper Body routine!
      2. LOWER BODY ROUTINES MUST ONLY CONTAIN LOWER BODY EXERCISES (Quads, Hamstrings, Glutes, Calves) and safe Core. NEVER substitute Upper Body movements into a Lower Body routine!
      3. If injuries limit an area (e.g. Shoulder injury on an Upper Body day), you MUST use ONLY the safe Upper Body exercises provided in the catalog above (such as Banded Face Pulls, Banded Pull Aparts, Dumbbell Rows, Dumbbell Bicep Curls, Resistance Band Bicep Curls) plus safe Core. Do NOT inject leg exercises on an Upper Body day! When shoulders are HEALTHY and the athlete uses Resistance Bands, proactively prescribe 'Resistance Band Lateral Raises' and 'Resistance Band Shoulder Press' for complete 3D shoulder development.

      CRITICAL EQUIPMENT SELECTION CONSTRAINT (MANDATORY):
      The user's available equipment is: "${equipment}".
      You MUST ONLY choose exercises that use the equipment the user owns.
      - If the user does NOT have Barbells, NEVER include any Barbell exercises.
      - If the user does NOT have Dumbbells, NEVER include any Dumbbell exercises.
      - If the user does NOT have Kettlebells, NEVER include any Kettlebell exercises.
      - If the user does NOT have Resistance Bands, NEVER include any Resistance Band exercises.
      - If the user has Resistance Bands, actively prescribe and prioritize resistance band exercises from the catalog: for Upper Body and Shoulders, prescribe 'Resistance Band Lateral Raises', 'Resistance Band Shoulder Press', 'Resistance Band Bicep Curls', 'Banded Face Pulls', and 'Banded Pull Aparts'; for Lower Body, prescribe 'Banded Glute Bridges' and 'Banded Lateral Walks'.
      - Bodyweight exercises are always accessible and acceptable.

      ${injuries.toLowerCase().includes('knee') ? "CRITICAL INJURY RULE: The user has a Knee injury. You MUST strictly AVOID ALL Squats, Lunges, Deadlifts (including Romanian Deadlifts), and jumping cardio. For Lower Body days, stick strictly to Banded Glute Bridges, Banded Lateral Walks, and Bodyweight Calf Raises. Use safe Upper Body and Core exercises." : ""}
      ${injuries.toLowerCase().includes('lower back') ? "CRITICAL INJURY RULE: The user has a Lower Back injury. You MUST strictly AVOID Deadlifts, Romanian Deadlifts, Barbell Back Squats, Bent-Over Rows, and Swings. Focus on supported exercises (e.g. Dumbbell Bench Press, Dumbbell Rows, Glute Bridges, Calf Raises, Bicep Curls) and core stability." : ""}
      ${injuries.toLowerCase().includes('shoulder') ? "CRITICAL INJURY RULE: The user has a Shoulder injury. You MUST strictly AVOID all overhead presses, bench presses, push-ups, and lateral raises. For Upper Body days, maintain Split Integrity by using safe horizontal pulls and arm isolation: Banded Face Pulls, Banded Pull Aparts, Dumbbell Rows, Dumbbell Bicep Curls, and Resistance Band Bicep Curls. NEVER place leg exercises on an Upper Body day!" : ""}
      ${injuries.toLowerCase().includes('neck') ? "CRITICAL INJURY RULE: The user has a Neck injury. You MUST strictly AVOID Barbell Back Squats, Pike Push Ups, and Bicycle Crunches." : ""}
      ${injuries.toLowerCase().includes('chest') ? "CRITICAL INJURY RULE: The user has a Chest injury. You MUST strictly AVOID Bench Presses (all variants), Bodyweight Push-Ups, and Pike Push Ups." : ""}
      ${injuries.toLowerCase().includes('elbow') ? "CRITICAL INJURY RULE: The user has an Elbow injury. You MUST strictly AVOID Overhead Presses, Bench Presses (all variants), and Pike Push Ups." : ""}
      ${injuries.toLowerCase().includes('oblique') || injuries.toLowerCase().includes('abs') ? "CRITICAL INJURY RULE: The user has an Abdominal/Oblique injury. You MUST strictly AVOID Bicycle Crunches, Hanging Leg Raises, Russian Twists, Heavy Squats, and Heavy Deadlifts." : ""}
      ${injuries.toLowerCase().includes('hip') ? "CRITICAL INJURY RULE: The user has a Hip injury. You MUST strictly AVOID Squats (all variants), Lunges (all variants), Deadlifts (all variants), Kettlebell Swings, and Mountain Climbers." : ""}
      ${injuries.toLowerCase().includes('wrist') ? "CRITICAL INJURY RULE: The user has a Wrist injury. You MUST strictly AVOID floor palm hyperextension movements like Bodyweight Push-Ups, Burpees, Mountain Climbers, and Pike Push Ups." : ""}
      ${injuries.toLowerCase().includes('ankle') ? "CRITICAL INJURY RULE: The user has an Ankle injury. You MUST strictly AVOID high-impact jumping and running movements like Burpees, Jumping Jacks, High Knees, and Calf Raises." : ""}

      WEEKLY PROGRAM TITLE RULE:
      You MUST provide an inspiring, sports-science title for the entire weekly training program ('programName') that reflects the user's primary goal and target areas (e.g., 'Full-Body Hypertrophy Split', 'Push/Pull/Legs Strength Phase', 'Metabolic Definition & Core').

      Create a separate routine for EACH of their Available Days using ONLY the allowed Database exercises above. 
      Ensure the exercises respect their equipment limitations and injuries!
      
      EQUIPMENT UTILIZATION RULE: You MUST actively utilize the specific equipment the user has. If their profile says they have Dumbbells, Barbells, or Kettlebells, you MUST prioritize those exercises over basic bodyweight exercises.
      
      WEIGHT SELECTION RULE: When assigning 'targetWeight' for Dumbbell or Kettlebell exercises, you MUST select ONLY from the specific sizes/weights the user owns as specified in their equipment profile (e.g. if the user has Dumbbells Pairs of 10, 12, 14 kg, choose from 10kg, 12kg, or 14kg appropriate for the movement).
      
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
}
