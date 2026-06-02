import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
from mediapipe import tasks
import time
import numpy as np

# ─── Constants for drawing ───────────────────────────────────────────────
POSE_CONNECTIONS = [
    (0, 1), (1, 2), (2, 3), (3, 7),    # Left eye/ear
    (0, 4), (4, 5), (5, 6), (6, 8),    # Right eye/ear
    (9, 10),                             # Mouth
    (11, 12),                            # Shoulders
    (11, 13), (13, 15),                  # Left arm
    (12, 14), (14, 16),                  # Right arm
    (15, 17), (15, 19), (15, 21),        # Left hand
    (16, 18), (16, 20), (16, 22),        # Right hand
    (11, 23), (12, 24),                  # Torso
    (23, 24),                            # Hips
    (23, 25), (25, 27),                  # Left leg
    (24, 26), (26, 28),                  # Right leg
    (27, 29), (29, 31), (27, 31),        # Left foot
    (28, 30), (30, 32), (28, 32),        # Right foot
]

# Colors (BGR)
LANDMARK_COLOR = (66, 117, 245)   # Orange-ish
CONNECTION_COLOR = (230, 66, 245) # Pink/Purple

# ─── Set up the PoseLandmarker in LIVE_STREAM mode ──────────────────────
latest_result = None

def on_result(result, output_image, timestamp_ms):
    global latest_result
    latest_result = result

base_options = python.BaseOptions(model_asset_path='pose_landmarker_heavy.task')
options = vision.PoseLandmarkerOptions(
    base_options=base_options,
    running_mode=vision.RunningMode.LIVE_STREAM,
    num_poses=1,
    min_pose_detection_confidence=0.5,
    min_tracking_confidence=0.5,
    result_callback=on_result
)

landmarker = vision.PoseLandmarker.create_from_options(options)

# ─── Initialize webcam ──────────────────────────────────────────────────
cap = cv2.VideoCapture(0)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)

pTime = 0
frame_timestamp_ms = 0

print("Press 'q' to quit the webcam feed.")

while cap.isOpened():
    success, img = cap.read()
    if not success:
        print("Ignoring empty camera frame.")
        continue

    # Convert BGR to RGB for MediaPipe
    imgRGB = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=imgRGB)

    # Send frame to the landmarker (async in LIVE_STREAM mode)
    frame_timestamp_ms += 33  # ~30 FPS
    landmarker.detect_async(mp_image, frame_timestamp_ms)

    # Draw landmarks from the latest result
    if latest_result and latest_result.pose_landmarks:
        h, w, c = img.shape
        for pose_landmarks in latest_result.pose_landmarks:
            # Draw connections
            for start_idx, end_idx in POSE_CONNECTIONS:
                if start_idx < len(pose_landmarks) and end_idx < len(pose_landmarks):
                    start = pose_landmarks[start_idx]
                    end = pose_landmarks[end_idx]
                    x1, y1 = int(start.x * w), int(start.y * h)
                    x2, y2 = int(end.x * w), int(end.y * h)
                    cv2.line(img, (x1, y1), (x2, y2), CONNECTION_COLOR, 2)

            # Draw landmarks
            for landmark in pose_landmarks:
                cx, cy = int(landmark.x * w), int(landmark.y * h)
                cv2.circle(img, (cx, cy), 4, LANDMARK_COLOR, cv2.FILLED)

    # Calculate and display FPS
    cTime = time.time()
    fps = 1 / (cTime - pTime) if (cTime - pTime) > 0 else 0
    pTime = cTime
    cv2.putText(img, f'FPS: {int(fps)}', (20, 50), cv2.FONT_HERSHEY_SIMPLEX, 1, (255, 0, 0), 2)

    # Show the image
    cv2.imshow("MediaPipe Pose Tracking", img)

    # Exit when 'q' is pressed
    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

# Clean up
landmarker.close()
cap.release()
cv2.destroyAllWindows()
