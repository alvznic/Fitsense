import { Injectable, Logger } from '@nestjs/common';
import { GoogleGenAI, Type } from '@google/genai';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class AiGeneratorService {
  private readonly logger = new Logger(AiGeneratorService.name);
  private ai: GoogleGenAI;

  constructor(private readonly configService: ConfigService) {
    this.ai = new GoogleGenAI({ apiKey: this.configService.get<string>('GEMINI_API_KEY') });
  }

  private loadAiEngineExercises(): Array<{ id: string; name: string }> {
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
            return parsed;
          }
        }
      }
    } catch (e) {
      this.logger.warn('Failed to read ai-engine exercises.json dynamically, using verified fallback list', e);
    }

    // Direct mirror of apps/ai-engine/data/exercises.json
    return [
      {"id":"banded_face_pulls","name":"Banded Face Pulls"},
      {"id":"banded_glute_bridges","name":"Banded Glute Bridges"},
      {"id":"banded_lateral_walks","name":"Banded Lateral Walks"},
      {"id":"banded_pull_aparts","name":"Banded Pull Aparts"},
      {"id":"barbell_back_squat","name":"Barbell Back Squat"},
      {"id":"barbell_bench_press","name":"Barbell Bench Press"},
      {"id":"barbell_bent_over_row","name":"Barbell Bent Over Row"},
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
      {"id":"dumbbell_rows","name":"Dumbbell Rows"},
      {"id":"dumbbell_shoulder_press","name":"Dumbbell Shoulder Press"},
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
      {"id":"resistance_band_lateral_raises","name":"Resistance Band Lateral Raises"}
    ];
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
    const weight = customerProfile.weight ? `${customerProfile.weight} ${customerProfile.weightUnit}` : 'Average';
    const environment = customerProfile.environment || 'Commercial Gym';
    const dislikes = customerProfile.dislikes?.length > 0 ? customerProfile.dislikes.join(', ') : 'None';
    const pacing = customerProfile.pacing || 'Balanced';

    const aiEngineCatalog = this.loadAiEngineExercises();
    const allowedExerciseNames = aiEngineCatalog.map(e => `"${e.name}"`).join(', ');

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
      
      CRITICAL INSTRUCTION - AI-ENGINE STRICT CATALOG:
      You are ONLY allowed to build the routines using exercises from the FitSense AI-Engine catalog below.
      You MUST match the exercise names EXACTLY as listed. Do NOT invent, rephrase, or use any other exercises:
      [${allowedExerciseNames}]
      
      REALISTIC WEIGHT ASSIGNMENT RULES (MANDATORY):
      For EVERY exercise in the routine, you MUST specify a physiologically appropriate weight in the 'targetWeight' field:
      - Dumbbell Lateral Raises: '6 kg (12 lbs)' per hand. (Lateral deltoid is a small isolation muscle; NEVER suggest heavy weight or bodyweight!).
      - Dumbbell Bicep Curls: '10 kg (22 lbs)' per hand.
      - Dumbbell Shoulder Press, Incline Dumbbell Press, Dumbbell Bench Press: '14 kg (30 lbs)' to '16 kg (35 lbs)'.
      - Dumbbell Rows: '14 kg (30 lbs)' per hand.
      - Dumbbell Lunges, Bulgarian Split Squats: '10 kg (22 lbs)' per hand.
      - Goblet Squats Kettlebell: '16 kg (35 lbs)'.
      - Barbell Deadlift: '60 kg (135 lbs)' to '80 kg (175 lbs)'.
      - Barbell Back Squat, Barbell Bench Press: '50 kg (110 lbs)'.
      - Barbell Bent Over Row: '40 kg (90 lbs)'.
      - Barbell Overhead Press: '30 kg (65 lbs)'.
      - Barbell Romanian Deadlift: '50 kg (110 lbs)'.
      - Kettlebell Swings: '16 kg (35 lbs)'.
      - Kettlebell Overhead Press, Kettlebell Rows: '12 kg (25 lbs)'.
      - Kettlebell Russian Twists: '8 kg (18 lbs)'.
      - Resistance Band exercises: 'Light Band', 'Medium Band', or 'Heavy Band'.
      - Bodyweight movements (Bodyweight Push-Ups, Pike Push Ups, Bodyweight Squats, Bodyweight Calf Raises, Burpees, Jumping Jacks, High Knees, Bicycle Crunches, Mountain Climbers, Hanging Leg Raises): 'Bodyweight'.
      CRITICAL: NEVER output 'Bodyweight' or null for a Dumbbell, Barbell, or Kettlebell exercise!
      
      ${injuries.toLowerCase().includes('knee') ? "CRITICAL INJURY RULE: The user has a Knee injury. You MUST absolutely AVOID recommending ANY Squats, Lunges, or high-impact cardio. Furthermore, AVOID Leg Raises and Bicycle Crunches. Stick strictly to Planks, Crunches, Russian Twists, Glute Bridges, and Upper Body." : ""}
      ${injuries.toLowerCase().includes('lower back') ? "CRITICAL INJURY RULE: The user has a Lower Back injury. You MUST absolutely AVOID recommending Deadlifts, Barbell Back Squats, or heavy bent-over rows. Focus on supported exercises and core stability." : ""}
      ${injuries.toLowerCase().includes('shoulder') ? "CRITICAL INJURY RULE: The user has a Shoulder injury. You MUST absolutely AVOID recommending ANY exercises that put load or pressure on the shoulder joint. This means NO Overhead Presses, NO Bench Presses, NO Bodyweight Push-Ups, NO Pike Push Ups, NO Dumbbell Lateral Raises, NO Rows. The ONLY acceptable upper body exercises are Dumbbell Bicep Curls. Focus STRICTLY on Lower Body and Core exercises." : ""}
      ${injuries.toLowerCase().includes('neck') ? "CRITICAL INJURY RULE: The user has a Neck injury. You MUST absolutely AVOID Barbell Back Squats and Crunches." : ""}
      ${injuries.toLowerCase().includes('chest') ? "CRITICAL INJURY RULE: The user has a Chest injury. You MUST absolutely AVOID Bench Presses (all variants), Bodyweight Push-Ups, and Pike Push Ups." : ""}
      ${injuries.toLowerCase().includes('elbow') ? "CRITICAL INJURY RULE: The user has an Elbow injury. You MUST absolutely AVOID Overhead Presses, Bench Presses (all variants), and Rows (all variants)." : ""}
      ${injuries.toLowerCase().includes('oblique') || injuries.toLowerCase().includes('abs') ? "CRITICAL INJURY RULE: The user has an Abdominal/Oblique injury. You MUST absolutely AVOID Bicycle Crunches, Hanging Leg Raises, Russian Twists, Heavy Squats, and Heavy Deadlifts." : ""}
      ${injuries.toLowerCase().includes('hip') ? "CRITICAL INJURY RULE: The user has a Hip injury. You MUST absolutely AVOID Squats (all variants), Lunges (all variants), Deadlifts (all variants), Kettlebell Swings, and Mountain Climbers." : ""}

      Create a separate routine for EACH of their Available Days using ONLY the allowed AI-Engine exercises above. 
      Ensure the exercises respect their equipment limitations and injuries!
      
      EQUIPMENT UTILIZATION RULE: You MUST actively utilize the specific equipment the user has. If their profile says they have Dumbbells, Barbells, or Kettlebells, you MUST prioritize those exercises over basic bodyweight exercises.
      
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
          }
        });

        if (!response.text) {
          throw new Error("AI returned empty response");
        }

        // Gemini returns pure JSON text due to responseSchema
        const plan = JSON.parse(response.text);
        return plan;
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
