import { Injectable, Logger } from '@nestjs/common';
import { GoogleGenAI, Type } from '@google/genai';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AiGeneratorService {
  private readonly logger = new Logger(AiGeneratorService.name);
  private ai: GoogleGenAI;

  constructor(private readonly configService: ConfigService) {
    // We instantiate inside generateWorkoutPlan or use configService to be safe
    // If config is loaded, process.env is usually also set. We can pass it safely here:
    this.ai = new GoogleGenAI({ apiKey: this.configService.get<string>('GEMINI_API_KEY') });
  }

  async generateWorkoutPlan(customerProfile: any): Promise<any> {
    this.logger.log(`Generating workout plan for customer ${customerProfile.id}`);

    // Provide default fallbacks in case the user skipped onboarding!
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
      
      CRITICAL INSTRUCTION: You are ONLY allowed to build the routines using exercises from the following STRICT list. Do not invent or use any other exercises.
      
      [ALLOWED EXERCISE LIST]
      Upper Body (Bodyweight): Push-ups, Pike Push-ups, Dips, Pull-ups, Chin-ups, Diamond Push-ups
      Upper Body (Dumbbell): Dumbbell Bicep Curls, Hammer Curls, Dumbbell Lateral Raises, Dumbbell Shoulder Press, Tricep Extensions, Dumbbell Rows, Dumbbell Bench Press, Incline Dumbbell Press, Decline Dumbbell Press, Dumbbell Pullover, Dumbbell Shrugs
      Upper Body (Barbell): Barbell Bench Press, Incline Barbell Bench Press, Decline Barbell Bench Press, Barbell Overhead Press, Barbell Bent-Over Row, Barbell Bicep Curls, Skull Crushers, Barbell Shrugs
      Upper Body (Resistance Band): Banded Pull-Aparts, Resistance Band Bicep Curls, Banded Face Pulls, Resistance Band Lateral Raises, Banded Push-downs
      Upper Body (Kettlebell): Kettlebell Overhead Press, Kettlebell Rows, Kettlebell Halos
      
      Lower Body (Bodyweight): Bodyweight Squats, Forward Lunges, Reverse Lunges, Glute Bridges, Calf Raises, Jump Squats, Bulgarian Split Squats (Bodyweight)
      Lower Body (Dumbbell): Goblet Squats, Dumbbell Lunges, Bulgarian Split Squats (Dumbbell), Dumbbell Romanian Deadlifts, Dumbbell Calf Raises, Dumbbell Step-ups
      Lower Body (Barbell): Barbell Back Squat, Barbell Front Squat, Barbell Deadlift, Barbell Romanian Deadlift, Barbell Hip Thrust, Barbell Calf Raises
      Lower Body (Resistance Band): Banded Glute Bridges, Banded Lateral Walks, Banded Squats
      Lower Body (Kettlebell): Kettlebell Swings, Goblet Squats (Kettlebell), Kettlebell Romanian Deadlift, Kettlebell Lunges
      
      Core: Plank, Side Plank, Crunches, Bicycle Crunches, Leg Raises, Russian Twists, Kettlebell Russian Twists, Hanging Leg Raises
      Cardio/Full Body: Jumping Jacks, High Knees, Burpees, Mountain Climbers, Jump Rope
      
      ${injuries.toLowerCase().includes('knee') ? "CRITICAL INJURY RULE: The user has a Knee injury. You MUST absolutely AVOID recommending ANY Squats, Lunges, or high-impact cardio. Furthermore, AVOID Leg Raises and Bicycle Crunches, as engaging the quads/hip flexors can still agitate the knee. Stick strictly to Planks, Crunches, Russian Twists, Glute Bridges, and Upper Body." : ""}
      ${injuries.toLowerCase().includes('lower back') ? "CRITICAL INJURY RULE: The user has a Lower Back injury. You MUST absolutely AVOID recommending Deadlifts, Barbell Back Squats, or heavy bent-over rows. Focus on supported exercises and core stability." : ""}
      ${injuries.toLowerCase().includes('shoulder') ? "CRITICAL INJURY RULE: The user has a Shoulder injury. You MUST absolutely AVOID recommending ANY exercises that put load or pressure on the shoulder joint. This means NO Overhead Presses, NO Dips, NO Bench Presses, NO Push-ups, NO Pike Push-ups, NO Lateral Raises, NO Dumbbell Lateral Raises, NO Dumbbell/Barbell/Kettlebell Rows, NO Tricep Extensions, NO Planks, NO Mountain Climbers, NO Burpees, and NO Banded Pull-Aparts/Face Pulls. The ONLY acceptable upper body exercises are Dumbbell Bicep Curls. Focus STRICTLY on Lower Body and Core exercises (like Crunches, Leg Raises) that do not require supporting bodyweight on the arms." : ""}
      ${injuries.toLowerCase().includes('neck') ? "CRITICAL INJURY RULE: The user has a Neck injury. You MUST absolutely AVOID Barbell Back Squats and Crunches." : ""}
      ${injuries.toLowerCase().includes('chest') ? "CRITICAL INJURY RULE: The user has a Chest injury. You MUST absolutely AVOID Bench Presses (all variants), Push-ups, Pike Push-ups, and Dips." : ""}
      ${injuries.toLowerCase().includes('elbow') ? "CRITICAL INJURY RULE: The user has an Elbow injury. You MUST absolutely AVOID Tricep Extensions, Overhead Presses, Bench Presses (all variants), and Rows (all variants)." : ""}
      ${injuries.toLowerCase().includes('oblique') || injuries.toLowerCase().includes('abs') ? "CRITICAL INJURY RULE: The user has an Abdominal/Oblique injury. You MUST absolutely AVOID Crunches, Bicycle Crunches, Leg Raises, Russian Twists, Plank, Heavy Squats, and Heavy Deadlifts." : ""}
      ${injuries.toLowerCase().includes('hip') ? "CRITICAL INJURY RULE: The user has a Hip injury. You MUST absolutely AVOID Squats (all variants), Lunges (all variants), Deadlifts (all variants), Kettlebell Swings, Leg Raises, and Mountain Climbers." : ""}

      Create a separate routine for EACH of their Available Days using ONLY the allowed exercises above. 
      Ensure the exercises respect their equipment limitations and injuries!
      
      EQUIPMENT UTILIZATION RULE: You MUST actively utilize the specific equipment the user has. If their profile says they have Dumbbells, Barbells, or a Bench, you MUST prioritize Dumbbell and Barbell exercises over basic bodyweight exercises. Do not lazily default to bodyweight exercises if they own weights!
      
      EXERCISE COUNT RULE: You MUST provide exactly 4 to 6 different exercises per day. Do not provide 1 or 2 exercises. A proper routine needs volume.
      
      CRITICAL VARIETY RULE: You MUST provide a highly diverse selection of exercises. Do NOT repeat the exact same 2 or 3 exercises every single day. 
      If the user has very limited equipment (e.g., Bodyweight only), you MUST creatively mix in Core and Cardio/Full Body exercises to ensure each of the 5 days feels unique and targets different stabilizing muscles.
      
      IMPORTANT: For Barbell and Dumbbell exercises, you MUST suggest a specific weight in the 'targetWeight' field (e.g. '10kg', '45lbs') based strictly on what they have available in the Available Equipment list. If the exercise is bodyweight, set targetWeight to null.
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
