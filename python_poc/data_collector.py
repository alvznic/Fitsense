"""
FitSense Data Collector - Dumbbell Shoulder Press
===================================================
This script records your body's 33 joint coordinates from the webcam
and saves them into a CSV file for training an AI model.

CONTROLS:
  1 - Set label to "good_form"
  2 - Set label to "elbows_flared"
  3 - Set label to "back_arched"
  4 - Set label to "uneven_press"
  R - Start / Stop recording
  Q - Quit

WORKFLOW:
  1. Run this script
  2. Press a number key (1-4) to pick the label
  3. Press R to start recording
  4. Perform the exercise in front of the camera
  5. Press R again to stop recording
  6. Repeat with different labels
  7. Press Q to quit — your data is saved in dataset.csv
"""

import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import csv
import os
import time
import numpy as np

# ─── Configuration ───────────────────────────────────────────────────────
MODEL_PATH = "pose_landmarker_heavy.task"
OUTPUT_CSV = "dataset.csv"
LABELS = {
    ord("1"): "good_form",
    ord("2"): "elbows_flared",
    ord("3"): "back_arched",
    ord("4"): "uneven_press",
}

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

# ─── Colors (BGR) ────────────────────────────────────────────────────────
COLOR_RECORDING = (0, 0, 255)       # Red
COLOR_STANDBY = (0, 255, 0)         # Green
COLOR_LANDMARK = (66, 117, 245)     # Orange
COLOR_CONNECTION = (230, 66, 245)   # Pink

# ─── Set up MediaPipe PoseLandmarker ─────────────────────────────────────
latest_result = None

def on_result(result, output_image, timestamp_ms):
    global latest_result
    latest_result = result

base_options = python.BaseOptions(model_asset_path=MODEL_PATH)
options = vision.PoseLandmarkerOptions(
    base_options=base_options,
    running_mode=vision.RunningMode.LIVE_STREAM,
    num_poses=1,
    min_pose_detection_confidence=0.5,
    min_tracking_confidence=0.5,
    result_callback=on_result,
)
landmarker = vision.PoseLandmarker.create_from_options(options)

# ─── Prepare CSV output ─────────────────────────────────────────────────
# CSV header: label, x0, y0, z0, v0, x1, y1, z1, v1, ..., x32, y32, z32, v32
csv_header = ["label"]
for i in range(33):
    csv_header.extend([f"x{i}", f"y{i}", f"z{i}", f"v{i}"])

file_exists = os.path.exists(OUTPUT_CSV)
csv_file = open(OUTPUT_CSV, "a", newline="")
csv_writer = csv.writer(csv_file)
if not file_exists:
    csv_writer.writerow(csv_header)

# ─── State ───────────────────────────────────────────────────────────────
current_label = "good_form"
is_recording = False
frame_count = 0
total_samples = 0

# Count existing samples if file already exists
if file_exists:
    with open(OUTPUT_CSV, "r") as f:
        total_samples = max(0, sum(1 for _ in f) - 1)  # subtract header

# ─── Initialize webcam ──────────────────────────────────────────────────
cap = cv2.VideoCapture(0)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)

frame_timestamp_ms = 0
pTime = 0

print("=" * 55)
print("  FitSense Data Collector - Dumbbell Shoulder Press")
print("=" * 55)
print("  1 = good_form    2 = elbows_flared")
print("  3 = back_arched  4 = uneven_press")
print("  R = Start/Stop recording   Q = Quit")
print("=" * 55)

while cap.isOpened():
    success, img = cap.read()
    if not success:
        continue

    h, w, c = img.shape

    # Convert and send to MediaPipe
    imgRGB = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=imgRGB)
    frame_timestamp_ms += 33
    landmarker.detect_async(mp_image, frame_timestamp_ms)

    # Draw landmarks
    if latest_result and latest_result.pose_landmarks:
        for pose_landmarks in latest_result.pose_landmarks:
            # Draw connections
            for start_idx, end_idx in POSE_CONNECTIONS:
                if start_idx < len(pose_landmarks) and end_idx < len(pose_landmarks):
                    s = pose_landmarks[start_idx]
                    e = pose_landmarks[end_idx]
                    cv2.line(img,
                             (int(s.x * w), int(s.y * h)),
                             (int(e.x * w), int(e.y * h)),
                             COLOR_CONNECTION, 2)
            # Draw points
            for lm in pose_landmarks:
                cv2.circle(img, (int(lm.x * w), int(lm.y * h)), 4, COLOR_LANDMARK, cv2.FILLED)

            # ─── Record data ─────────────────────────────────────────
            if is_recording:
                row = [current_label]
                for lm in pose_landmarks:
                    row.extend([
                        round(lm.x, 6),
                        round(lm.y, 6),
                        round(lm.z, 6),
                        round(lm.visibility, 4),
                    ])
                csv_writer.writerow(row)
                frame_count += 1
                total_samples += 1

    # ─── Draw HUD overlay ────────────────────────────────────────────
    status_color = COLOR_RECORDING if is_recording else COLOR_STANDBY
    status_text = "● RECORDING" if is_recording else "■ STANDBY"

    # Background panel
    cv2.rectangle(img, (10, 10), (420, 160), (0, 0, 0), -1)
    cv2.rectangle(img, (10, 10), (420, 160), status_color, 2)

    # Status
    cv2.putText(img, status_text, (20, 45),
                cv2.FONT_HERSHEY_SIMPLEX, 0.8, status_color, 2)

    # Label
    cv2.putText(img, f"Label: {current_label}", (20, 80),
                cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)

    # Frame count
    cv2.putText(img, f"Frames this session: {frame_count}", (20, 110),
                cv2.FONT_HERSHEY_SIMPLEX, 0.6, (200, 200, 200), 1)

    # Total samples
    cv2.putText(img, f"Total samples in CSV: {total_samples}", (20, 140),
                cv2.FONT_HERSHEY_SIMPLEX, 0.6, (200, 200, 200), 1)

    # FPS
    cTime = time.time()
    fps = 1 / (cTime - pTime) if (cTime - pTime) > 0 else 0
    pTime = cTime
    cv2.putText(img, f"FPS: {int(fps)}", (w - 140, 40),
                cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)

    # Key hints at bottom
    cv2.putText(img, "1-4: Change Label | R: Record | Q: Quit", (10, h - 20),
                cv2.FONT_HERSHEY_SIMPLEX, 0.6, (180, 180, 180), 1)

    cv2.imshow("FitSense Data Collector", img)

    # ─── Handle key presses ──────────────────────────────────────────
    key = cv2.waitKey(1) & 0xFF

    if key in LABELS:
        current_label = LABELS[key]
        print(f"  >> Label set to: {current_label}")

    elif key == ord("r") or key == ord("R"):
        is_recording = not is_recording
        if is_recording:
            frame_count = 0
            print(f"  >> RECORDING started (label: {current_label})")
        else:
            print(f"  >> RECORDING stopped. {frame_count} frames saved.")

    elif key == ord("q") or key == ord("Q"):
        break

# ─── Cleanup ─────────────────────────────────────────────────────────────
csv_file.close()
landmarker.close()
cap.release()
cv2.destroyAllWindows()

print(f"\n  Done! Total {total_samples} samples saved to {OUTPUT_CSV}")
print("  Next step: Run train_model.py to train the AI!")
