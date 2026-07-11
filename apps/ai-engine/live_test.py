"""
FitSense Live Test - Universal Exercise Runner
================================================
Thin orchestrator that dynamically loads the correct exercise module
and uses shared core components for pose detection, voice, and HUD.

USAGE:
  python live_test.py --exercise bicep_curl
  python live_test.py --exercise shoulder_press

Press Q to quit.
"""

import cv2
import mediapipe as mp
import numpy as np
import pickle
import os
import sys
import argparse
import importlib
from collections import Counter

# Add backend to path so imports work
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.services.ml.pose_engine import create_landmarker, draw_skeleton, extract_features
from app.services.ml.voice_engine import VoiceEngine
from app.services.ml.hud import HUD

# ─── Parse Arguments ────────────────────────────────────────────────────
parser = argparse.ArgumentParser(description="FitSense Live Test")
parser.add_argument("--exercise", type=str, default="bicep_curl",
                    help="Exercise to track (e.g., bicep_curl, shoulder_press)")
args = parser.parse_args()

# ─── Dynamically Load Exercise Module ────────────────────────────────────
try:
    exercise = importlib.import_module(f"app.services.exercises.{args.exercise}")
except ModuleNotFoundError:
    print(f"ERROR: No exercise module found for '{args.exercise}'")
    print(f"Create app/services/exercises/{args.exercise}.py first.")
    sys.exit(1)

# ─── Load the Trained Model ─────────────────────────────────────────────
MODELS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "models")
model_path = os.path.join(MODELS_DIR, args.exercise, "model.pkl")

if not os.path.exists(model_path):
    print(f"ERROR: Model not found at {model_path}")
    print(f"Train the model first:")
    print(f"  python tools/batch_processor.py --exercise {args.exercise}")
    print(f"  python tools/train_model.py --dataset ../../datasets/{args.exercise}_dataset.csv")
    sys.exit(1)

with open(model_path, "rb") as f:
    model_data = pickle.load(f)

model = model_data["model"]
scaler = model_data["scaler"]
idx_to_label = model_data["idx_to_label"]

# ─── Initialize Components ──────────────────────────────────────────────
voice = VoiceEngine()
hud = HUD()

latest_result = None

def on_result(result, output_image, timestamp_ms):
    global latest_result
    latest_result = result

landmarker = create_landmarker(on_result)

# Webcam
cap = cv2.VideoCapture(0)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)

# State
frame_timestamp_ms = 0
current_prediction = "good_form"
confidence = 0.0
rep_state = {}
prediction_history = []
HISTORY_SIZE = 4

low_confidence_frames = 0
last_known_label = "idling"

print("\n" + "=" * 55)
print(f"  FitSense Live Test - {exercise.DISPLAY_NAME}")
print("=" * 55)
print(f"  Model: {model_path}")
print("  Press Q to quit\n")

# ─── Main Loop ───────────────────────────────────────────────────────────
while cap.isOpened():
    success, img = cap.read()
    if not success:
        continue

    h, w, c = img.shape

    # Send frame to MediaPipe
    imgRGB = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=imgRGB)
    frame_timestamp_ms += 33
    landmarker.detect_async(mp_image, frame_timestamp_ms)

    if latest_result and latest_result.pose_landmarks:
        for pose_landmarks in latest_result.pose_landmarks:
            # Draw skeleton
            draw_skeleton(img, pose_landmarks, w, h)

            # Extract features and predict
            features = extract_features(pose_landmarks)
            features = scaler.transform(features)

            pred_idx = model.predict(features)[0]
            pred_proba = model.predict_proba(features)[0]
            confidence = pred_proba[pred_idx]

            # Smoothing & Low Confidence Timeout
            if confidence >= 0.75:
                raw_label = idx_to_label.get(str(pred_idx), idx_to_label.get(pred_idx, "unknown"))
                last_known_label = raw_label
                low_confidence_frames = 0
            else:
                low_confidence_frames += 1
                if low_confidence_frames > 30: # ~1 second of continuous low confidence
                    raw_label = "idling"
                    last_known_label = "idling"
                else:
                    raw_label = last_known_label # Coast on the last known good state

            # Smoothing: majority vote
            prediction_history.append(raw_label)
            if len(prediction_history) > HISTORY_SIZE:
                prediction_history.pop(0)
            current_prediction = Counter(prediction_history).most_common(1)[0][0]

            # Rep counting & Hybrid Form Analysis
            if hasattr(exercise, "analyze_form"):
                rep_state, current_prediction = exercise.analyze_form(pose_landmarks, rep_state, current_prediction)
            elif hasattr(exercise, "count_reps"):
                rep_state = exercise.count_reps(pose_landmarks, rep_state, current_prediction)

            # Voice feedback (speaks on label change)
            # Must happen AFTER analyze_form so it gets the overridden rule-based prediction!
            voice.speak_on_change(current_prediction, exercise.FEEDBACK_MESSAGES)

    # Draw HUD
    hud.draw(img, w, h, current_prediction, confidence,
             exercise.FEEDBACK_MESSAGES, exercise.FEEDBACK_COLORS, rep_state)

    cv2.imshow(f"FitSense - {exercise.DISPLAY_NAME}", img)

    if cv2.waitKey(1) & 0xFF == ord("q"):
        break

# ─── Cleanup ─────────────────────────────────────────────────────────────
landmarker.close()
voice.close()
cap.release()
cv2.destroyAllWindows()
