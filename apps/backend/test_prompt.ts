import { GoogleGenAI, Type } from '@google/genai';
import * as dotenv from 'dotenv';
dotenv.config();

async function test() {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const prompt = `
      Act as an elite personal trainer and sports scientist. 
      Generate a customized workout plan based on the following user profile:
      
      - Goal: I wanna build muscle
      - Fitness Level: 3 / 5
      - Available Equipment: Dumbbells, Barbells, Bench (Flat)
      - Workout Environment: Home Gym
      - Available Days: Monday, Wednesday, Friday, Saturday, Sunday
      - Workout Duration: 45-60 min
      - Target Areas: Upper Body
      - Injuries/Limitations: None
      - Dislikes (AVOID these exercise styles): None
      - Preferred Pacing: Balanced
      - Age: 25
      - Gender: Any
      - Weight: 70 kg
      
      CRITICAL INSTRUCTION: You are ONLY allowed to build the routines using exercises from the following STRICT list. Do not invent or use any other exercises.
      
      [ALLOWED EXERCISE LIST]
      Upper Body (Bodyweight): Push-ups, Pike Push-ups, Dips, Pull-ups, Chin-ups, Diamond Push-ups
      Upper Body (Dumbbell): Bicep Curls, Hammer Curls, Lateral Raises, Dumbbell Shoulder Press, Tricep Extensions, Dumbbell Rows, Dumbbell Bench Press, Incline Dumbbell Press, Decline Dumbbell Press, Dumbbell Pullover, Dumbbell Shrugs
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
      
      Create a separate routine for EACH of their Available Days using ONLY the allowed exercises above. 
      Ensure the exercises respect their equipment limitations and injuries!
      
      EQUIPMENT UTILIZATION RULE: You MUST actively utilize the specific equipment the user has. If their profile says they have Dumbbells, Barbells, or a Bench, you MUST prioritize Dumbbell and Barbell exercises over basic bodyweight exercises. Do not lazily default to bodyweight exercises if they own weights!
      
      EXERCISE COUNT RULE: You MUST provide exactly 4 to 6 different exercises per day. Do not provide 1 or 2 exercises. A proper routine needs volume.
      
      CRITICAL VARIETY RULE: You MUST provide a highly diverse selection of exercises. Do NOT repeat the exact same 2 or 3 exercises every single day. 
      If the user has very limited equipment (e.g., Bodyweight only), you MUST creatively mix in Core and Cardio/Full Body exercises to ensure each of the 5 days feels unique and targets different stabilizing muscles.
      
      IMPORTANT: For Barbell and Dumbbell exercises, you MUST suggest a specific weight in the 'targetWeight' field (e.g. '10kg', '45lbs') based strictly on what they have available in the Available Equipment list. If the exercise is bodyweight, set targetWeight to null.
  `;

  try {
    const response = await ai.models.generateContent({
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
                name: { type: Type.STRING, description: "Name of the routine, e.g., 'Upper Body Strength'" },
                description: { type: Type.STRING, description: "Brief description of the goal for this session" },
                exercises: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING, description: "Name of the exercise" },
                      sets: { type: Type.INTEGER, description: "Number of sets" },
                    }
                  }
                }
              }
            }
          }
      }
    });
    console.log(response.text);
  } catch (e) {
    console.error(e);
  }
}

test();
