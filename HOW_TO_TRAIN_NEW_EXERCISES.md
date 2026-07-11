# FitSense - How to Train and Integrate New Exercises

This guide explains how to collect data, train a new exercise model for the FitSense AI Engine, and hook it up to both your frontend app and the AI workout generator.

---

## Step 1: Train the Machine Learning Model (AI Engine)

1. **Prepare Training Data:**
   Gather videos of people performing the exercise with both good and bad form. Create a folder for your new exercise ID (e.g., `squat`) inside the `apps/ai-engine/data/training_videos/` directory and sort the videos into subfolders named after the form label:
   ```text
   apps/ai-engine/data/training_videos/squat/
   ├── good_form/       # Videos of perfect squats
   ├── knees_caving/    # Videos of knees buckling inwards
   └── not_low_enough/  # Videos of half-reps
   ```
2. **Extract Skeleton Features:**
   Activate your virtual environment and run the batch processor. This script will run MediaPipe over your videos and save the angles and coordinates into CSV files.
   ```bash
   cd apps/ai-engine
   .\.venv\Scripts\activate
   python tools/batch_processor.py
   ```
3. **Train the Model:**
   Run the training script. This trains a Random Forest classifier on your CSV files and outputs a `model.pkl` file.
   ```bash
   python tools/train_model.py
   ```
   *Your model will automatically be saved to `apps/ai-engine/data/models/<exercise_id>/model.pkl`.*

---

## Step 2: Create the Exercise Logic Module (AI Engine)

The AI WebSocket router dynamically loads exercise logic based on the ID. You need to create a python module for your new exercise.

1. **Create the Python file:** `apps/ai-engine/app/services/exercises/<exercise_id>.py` (e.g. `squat.py`).
2. **Define Feedback & Colors:**
   At the top of the file, define exactly what text the app should speak to the user, and what color the skeleton should glow:
   ```python
   FEEDBACK_MESSAGES = {
       "good_form": "Great depth, keep it up!",
       "knees_caving": "Push your knees outward!",
       "not_low_enough": "Squat deeper! Break parallel."
   }
   
   FEEDBACK_COLORS = {
       "good_form": (0, 255, 0),      # Green
       "knees_caving": (0, 0, 255),   # Red
       "not_low_enough": (0, 255, 255)# Yellow
   }
   ```
3. **Define Form Logic:**
   Create a function called `analyze_form(pose_landmarks, state, current_prediction)`. This function is responsible for:
   - Counting reps (using angles, e.g. knee angle < 90 degrees).
   - Overriding the ML model if a hardcoded heuristic is violated.
   - Returning the updated `state` and the final `prediction` label.

*(Check `bicep_curl.py` for a fully working example of this function).*

---

## Step 3: Frontend Integration

Now that the AI Engine supports it, we must tell the frontend to show the "AI TRACK" button when this exercise appears in a workout.

1. **Enable the Tracker Button:**
   Open `apps/frontend/src/app/(customers)/(tabs)/workouts.tsx`. Search for the `nameLower.includes` logic (it appears in two places: the dropdown list and the 'Start Workout' modal). Add your exercise:
   ```typescript
   let supportedModelId = null;
   if (nameLower.includes('bicep curl')) {
     supportedModelId = 'bicep_curl';
   } else if (nameLower.includes('squat')) {
     supportedModelId = 'squat'; // Triggers the AI TRACK button to appear
   }
   ```

2. **Configure the Tracker UI Title:**
   Open `apps/frontend/src/app/(customers)/workout/tracker.tsx` and add your exercise to the `EXERCISE_CONFIG` object:
   ```typescript
   const EXERCISE_CONFIG: any = {
     'bicep_curl': { title: 'BICEP CURLS', shadowColor: '#00F0FF' },
     'squat': { title: 'BARBELL SQUATS', shadowColor: '#FF0055' },
   };
   ```

---

## Step 4: Backend AI Planner Integration

Finally, you must tell the Gemini AI that this exercise exists, so it can actually generate it in user workout plans!

1. **Update the Prompt List:**
   Open `apps/backend/src/modules/workout/infrastructure/services/ai-generator.service.ts` and add your exercise to the `[ALLOWED EXERCISE LIST]` string in the prompt.
2. **Update the Master Reference List:**
   Open the `allowed_exercises.txt` file in the root of the repository and add your exercise there to keep your documentation up to date.

---
**Done!** When the user gets a workout plan with "Barbell Squat", the "AI TRACK" button will appear. Pressing it will open the camera, stream video to the AI Engine, load the `squat.py` logic and `model.pkl`, and provide real-time voice feedback!
