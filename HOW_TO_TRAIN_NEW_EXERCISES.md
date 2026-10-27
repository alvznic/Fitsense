# FitSense - How to Train and Integrate New Exercises

This comprehensive guide walks you through collecting video data, synchronizing datasets from Cloudinary, extracting MediaPipe landmark features, training the Machine Learning classifier, and integrating the exercise into the FitSense AI Engine and mobile application.

---

## Quick Reference (TL;DR)

Open a terminal in `apps/ai-engine`:

```powershell
# 1. Sync training videos from Cloudinary to local disk
.\.venv\Scripts\python.exe tools/sync_cloud.py

# 2. Extract 33-point MediaPipe landmark poses into dataset CSV
.\.venv\Scripts\python.exe tools/batch_processor.py --exercise bodyweight_squats

# 3. Train the Random Forest classifier
.\.venv\Scripts\python.exe tools/train_model.py --dataset data/datasets/bodyweight_squats_dataset.csv
```

---

## Prerequisites

All training and preprocessing scripts run inside `apps/ai-engine` using the local Python virtual environment:

- **Windows PowerShell:** `.\.venv\Scripts\python.exe`
- **Git Bash / macOS / Linux:** `./.venv/Scripts/python` (or `source .venv/bin/activate`)
- **Required Libraries:** `cloudinary`, `mediapipe`, `scikit-learn`, `opencv-python`, `numpy`, `python-dotenv` (already installed in `.venv`).

Verify environment:
```powershell
cd apps/ai-engine
.\.venv\Scripts\python.exe -c "import mediapipe, sklearn, cv2, cloudinary; print('Environment ready!')"
```

---

## Step 1: Video Dataset Collection & Cloud Sync

Training videos can either be recorded locally or uploaded via the Cloudinary Dataset Studio.

### Folder Structure
Each exercise has its own directory inside `apps/ai-engine/data/training_videos/`, divided into label subfolders:

```text
apps/ai-engine/data/training_videos/<exercise_id>/
├── good_form/          # Perfect repetitions
├── <bad_form_1>/       # Specific error (e.g. knees_caving, back_rounded)
└── <bad_form_2>/       # Another error (e.g. not_deep_enough, elbows_moving)
```

> **Note on Exercise IDs:** Always use lowercase with underscores (e.g. `bodyweight_squats`, `bicep_curl`, `dumbbell_shoulder_press`).

### Sync from Cloudinary
If videos were uploaded through the web or mobile dataset portal:

```powershell
cd apps/ai-engine
.\.venv\Scripts\python.exe tools/sync_cloud.py
```

**What `sync_cloud.py` does:**
1. Connects to Cloudinary using keys in `apps/ai-engine/.env`.
2. Downloads any new video files to their corresponding `data/training_videos/<exercise>/<label>/` path.
3. Skips already-downloaded files to save bandwidth.
4. Cleans up orphaned local files if they were removed from the cloud dataset.

---

## Step 2: Batch Feature Extraction (MediaPipe)

Raw video pixels are converted into numerical feature vectors. Each frame is processed by MediaPipe PoseLandmarker (Heavy model), extracting 33 landmarks with 4 coordinates each: `(x, y, z, visibility)` = 132 features per frame.

### Process a Single Exercise
```powershell
cd apps/ai-engine
.\.venv\Scripts\python.exe tools/batch_processor.py --exercise <exercise_id>
```
*Example for Bodyweight Squats:*
```powershell
.\.venv\Scripts\python.exe tools/batch_processor.py --exercise bodyweight_squats
```

### Process All Exercises at Once
```powershell
.\.venv\Scripts\python.exe tools/batch_processor.py --exercise all
```

### Optional Parameters:
- `--skip N`: Process every Nth frame (default is `2`, which balances processing speed and dataset density).

**Output File:**
The script writes the extracted rows directly to:
```text
apps/ai-engine/data/datasets/<exercise_id>_dataset.csv
```

---

## Step 3: Train the Machine Learning Classifier

FitSense trains an ensemble **Random Forest Classifier** with `StandardScaler` feature normalization, stratified train/test split, and confusion matrix validation.

### Run Training
```powershell
cd apps/ai-engine
.\.venv\Scripts\python.exe tools/train_model.py --dataset data/datasets/<exercise_id>_dataset.csv
```
*Example for Bodyweight Squats:*
```powershell
.\.venv\Scripts\python.exe tools/train_model.py --dataset data/datasets/bodyweight_squats_dataset.csv
```

### What Happens During Training:
1. **Loads CSV Data**: Validates that at least 2 distinct classes exist and prints sample counts per label.
2. **Encodes Labels**: Maps string labels to integers (e.g. `0: dummy_bad_form`, `1: good_form`).
3. **Trains Random Forest**: Fits 200 estimators with depth 20.
4. **Outputs Metrics**: Prints Test Accuracy (typically 95%+), Classification Report (Precision, Recall, F1-score), and Confusion Matrix.
5. **Exports Artifacts**:
   - `apps/ai-engine/data/models/<exercise_id>/model.pkl`: Serialized Python dictionary containing `{ model, scaler, label_to_idx, idx_to_label }`.
   - `apps/ai-engine/data/models/<exercise_id>/labels.json`: JSON dictionary mapping label IDs to names.
   - `model.tflite` (optional if TensorFlow is installed): Mobile-ready model export.

---

## Step 4: Real-Time Exercise Logic & Heuristic Rules

While the ML model classifies posture in each frame, repetition counting and strict geometric limits (angles, depths, tempos) are governed by the exercise logic module.

### File Location
Create or update: `apps/ai-engine/app/services/exercises/<exercise_id>.py`

### Template Structure
```python
import time
from app.services.ml.pose_engine import calculate_angle, calculate_distance

EXERCISE_NAME = "bodyweight_squats"
DISPLAY_NAME = "Bodyweight Squat"

# 1. Voice feedback & visual skeleton alerts
FEEDBACK_MESSAGES = {
    "good_form": "Great form! Keep it up!",
    "knees_caving": "Push your knees outward!",
    "not_low_enough": "Squat deeper! Break parallel.",
    "bad_posture": "Keep your chest up!",
    "idling": "Stand tall to begin your set.",
    "not_ready": "Step back so your full body is visible.",
}

FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),        # Green
    "knees_caving": (0, 0, 255),     # Red
    "not_low_enough": (0, 255, 255), # Yellow
    "bad_posture": (0, 100, 255),    # Orange
    "idling": (150, 150, 150),       # Gray
    "not_ready": (0, 0, 0),          # Black
}

# 2. Form analysis & rep counting function
def analyze_form(pose_landmarks, state, current_prediction):
    if "reps" not in state:
        state["reps"] = 0
        state["stage"] = "idle"
        state["last_rep_time"] = time.time()
        state["override_error"] = None
        state["override_frames"] = 0

    final_prediction = current_prediction

    # Guard: Require enough landmark points
    if len(pose_landmarks) <= 28:
        return state, final_prediction

    # Extract key landmarks (Shoulder 11/12, Hip 23/24, Knee 25/26, Ankle 27/28)
    hip = pose_landmarks[23] if pose_landmarks[23].visibility > pose_landmarks[24].visibility else pose_landmarks[24]
    knee = pose_landmarks[25] if pose_landmarks[23].visibility > pose_landmarks[24].visibility else pose_landmarks[26]
    ankle = pose_landmarks[27] if pose_landmarks[23].visibility > pose_landmarks[24].visibility else pose_landmarks[28]

    # Calculate Joint Angle
    knee_angle = calculate_angle(hip, knee, ankle)

    # Repetition Counter State Machine
    if knee_angle > 160:
        if state["stage"] == "down":
            state["reps"] += 1
            state["stage"] = "up"
            state["last_rep_time"] = time.time()
        elif state["stage"] == "idle":
            state["stage"] = "up"

    if knee_angle < 90 and state["stage"] == "up":
        state["stage"] = "down"

    # Geometric Heuristic Overrides
    if state["stage"] == "down" and knee_angle > 115:
        state["override_error"] = "not_low_enough"
        state["override_frames"] = 20

    if state["override_frames"] > 0:
        final_prediction = [state["override_error"]]
        state["override_frames"] -= 1
    elif not isinstance(final_prediction, list):
        final_prediction = [final_prediction]

    return state, final_prediction
```

---

## Step 5: Frontend & Workout Plan Integration

To let users track this exercise from the mobile app:

### 1. Enable the Tracker Button in Workouts View
In `apps/frontend/src/app/(customers)/(tabs)/workouts.tsx`, match your exercise name to its model ID:

```typescript
let supportedModelId = null;
if (nameLower.includes('bicep curl')) {
  supportedModelId = 'bicep_curl';
} else if (nameLower.includes('squat')) {
  supportedModelId = 'bodyweight_squats'; // Triggers the "AI TRACK" button
}
```

### 2. Configure Tracker Theme & Header
In `apps/frontend/src/app/(customers)/workout/tracker.tsx`, add an entry to `EXERCISE_CONFIG`:

```typescript
const EXERCISE_CONFIG: any = {
  'bicep_curl': { title: 'BICEP CURLS', shadowColor: '#00F0FF' },
  'bodyweight_squats': { title: 'BODYWEIGHT SQUATS', shadowColor: '#00FF66' },
};
```

### 3. Add to the AI Workout Planner
To allow Gemini AI to prescribe this exercise in generated routines:
1. Open `apps/backend/src/modules/workout/infrastructure/services/ai-generator.service.ts`.
2. Add your exercise name to the `[ALLOWED EXERCISE LIST]` prompt string.
3. Open `allowed_exercises.txt` in the root workspace and add the exercise entry.

---

## Step 6: Restart & Test Live Inference

Whenever a new model or logic module is created, reload the AI Engine:

```powershell
# Kill running server or stop task, then restart:
cd apps/ai-engine
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Open the FitSense mobile app, navigate to a workout with your exercise, tap **AI TRACK**, and verify:
1. Camera feed streams over WebSocket to `/ws/exercise`.
2. Skeleton landmarks are rendered in real time.
3. Rep counts increment smoothly on valid repetitions.
4. Voice audio feedback calls out form corrections when errors occur.
