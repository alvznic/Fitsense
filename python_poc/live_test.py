"""
FitSense Live Test - Real-time Form Detection with Voice Feedback
==================================================================
This script loads the trained model and gives you real-time
voice feedback while you exercise in front of the webcam.

USAGE:
  python live_test.py

Press Q to quit.
"""

import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import numpy as np
import pickle
import json
import time
import threading

# ─── Load the trained model ─────────────────────────────────────────────
with open("shoulder_press_model.pkl", "rb") as f:
    model_data = pickle.load(f)

model = model_data["model"]
scaler = model_data["scaler"]
idx_to_label = model_data["idx_to_label"]

# ─── Voice feedback messages ────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good form": "Good form! Keep it up!",
    "elbows_moving": "Keep your elbows pinned to your sides!",
    "swinging_body": "Stop swinging your body! Use strict form.",
    "bad_posture": "Straighten your back and chest out!",
    
}

FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),       # Green
    "elbows_moving": (0, 100, 255),  # Orange
    "swinging_body": (0, 0, 255),     # Red
    "bad_posture": (255, 0, 0),     
}

import queue

# ─── Text-to-Speech setup ───────────────────────────────────────────────
voice_queue = queue.Queue()
tts_available = True

def tts_worker():
    try:
        import pyttsx3
        engine = pyttsx3.init()
        engine.setProperty("rate", 160)
        while True:
            text = voice_queue.get()
            if text is None:
                break
            engine.say(text)
            engine.runAndWait()
            voice_queue.task_done()
    except Exception as e:
        print(f"  TTS Error: {e}")

# Start the dedicated voice thread
threading.Thread(target=tts_worker, daemon=True).start()
print("  Voice feedback: ENABLED")

last_voice_time = 0
VOICE_COOLDOWN = 3.0  # seconds between voice announcements

def speak_async(text):
    """Send text to the background voice queue."""
    if tts_available and voice_queue.empty():
        voice_queue.put(text)

# ─── Pose connections for drawing ────────────────────────────────────────
POSE_CONNECTIONS = [
    (0, 1), (1, 2), (2, 3), (3, 7),
    (0, 4), (4, 5), (5, 6), (6, 8),
    (9, 10),
    (11, 12),
    (11, 13), (13, 15),
    (12, 14), (14, 16),
    (15, 17), (15, 19), (15, 21),
    (16, 18), (16, 20), (16, 22),
    (11, 23), (12, 24),
    (23, 24),
    (23, 25), (25, 27),
    (24, 26), (26, 28),
    (27, 29), (29, 31), (27, 31),
    (28, 30), (30, 32), (28, 32),
]

# ─── Set up MediaPipe PoseLandmarker ─────────────────────────────────────
latest_result = None

def on_result(result, output_image, timestamp_ms):
    global latest_result
    latest_result = result

base_options = python.BaseOptions(model_asset_path="pose_landmarker_heavy.task")
options = vision.PoseLandmarkerOptions(
    base_options=base_options,
    running_mode=vision.RunningMode.LIVE_STREAM,
    num_poses=1,
    min_pose_detection_confidence=0.5,
    min_tracking_confidence=0.5,
    result_callback=on_result,
)
landmarker = vision.PoseLandmarker.create_from_options(options)

# ─── Initialize webcam ──────────────────────────────────────────────────
cap = cv2.VideoCapture(0)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)

frame_timestamp_ms = 0
pTime = 0
current_prediction = "good_form"
confidence = 0.0

# Smoothing: keep a rolling window of predictions
prediction_history = []
HISTORY_SIZE = 10

print("\n" + "=" * 55)
print("  FitSense Live Test - Shoulder Press Form Checker")
print("=" * 55)
print("  Press Q to quit\n")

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
            for s_idx, e_idx in POSE_CONNECTIONS:
                if s_idx < len(pose_landmarks) and e_idx < len(pose_landmarks):
                    s = pose_landmarks[s_idx]
                    e = pose_landmarks[e_idx]
                    cv2.line(img,
                             (int(s.x * w), int(s.y * h)),
                             (int(e.x * w), int(e.y * h)),
                             (230, 66, 245), 2)
            for lm in pose_landmarks:
                cv2.circle(img, (int(lm.x * w), int(lm.y * h)), 4, (66, 117, 245), cv2.FILLED)

            # ─── Run the trained model ───────────────────────────────
            features = []
            for lm in pose_landmarks:
                features.extend([lm.x, lm.y, lm.z, lm.visibility])
            features = np.array(features).reshape(1, -1)
            features = scaler.transform(features)

            # Get prediction and confidence
            pred_idx = model.predict(features)[0]
            pred_proba = model.predict_proba(features)[0]
            confidence = pred_proba[pred_idx]
            raw_label = idx_to_label[str(pred_idx)] if str(pred_idx) in idx_to_label else idx_to_label[pred_idx]

            # Smoothing: majority vote over recent predictions
            prediction_history.append(raw_label)
            if len(prediction_history) > HISTORY_SIZE:
                prediction_history.pop(0)

            from collections import Counter
            vote = Counter(prediction_history).most_common(1)[0][0]
            current_prediction = vote

            # ─── Voice feedback ──────────────────────────────────────
            now = time.time()
            if current_prediction != "good_form" and (now - last_voice_time) > VOICE_COOLDOWN:
                msg = FEEDBACK_MESSAGES.get(current_prediction, "Check your form!")
                speak_async(msg)
                last_voice_time = now

    # ─── Draw HUD ────────────────────────────────────────────────────
    color = FEEDBACK_COLORS.get(current_prediction, (255, 255, 255))
    msg = FEEDBACK_MESSAGES.get(current_prediction, "")

    # Background panel
    cv2.rectangle(img, (10, 10), (500, 100), (0, 0, 0), -1)
    cv2.rectangle(img, (10, 10), (500, 100), color, 3)

    # Prediction text
    cv2.putText(img, f"{current_prediction.upper()} ({confidence*100:.0f}%)",
                (20, 50), cv2.FONT_HERSHEY_SIMPLEX, 1.0, color, 2)
    cv2.putText(img, msg, (20, 85),
                cv2.FONT_HERSHEY_SIMPLEX, 0.55, (200, 200, 200), 1)

    # FPS
    cTime = time.time()
    fps = 1 / (cTime - pTime) if (cTime - pTime) > 0 else 0
    pTime = cTime
    cv2.putText(img, f"FPS: {int(fps)}", (w - 140, 40),
                cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)

    cv2.imshow("FitSense Live Test", img)

    if cv2.waitKey(1) & 0xFF == ord("q"):
        break

landmarker.close()
cap.release()
cv2.destroyAllWindows()
