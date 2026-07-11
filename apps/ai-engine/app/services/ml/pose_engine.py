"""
FitSense Pose Engine
====================
Shared MediaPipe setup, skeleton drawing, and feature extraction.
Used by live_test.py and any future tools that need pose detection.
"""

import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import numpy as np
import os

# ─── Pose Connections (MediaPipe 33-landmark topology) ───────────────────
POSE_CONNECTIONS = [
    # Face
    (0, 1), (1, 2), (2, 3), (3, 7),
    (0, 4), (4, 5), (5, 6), (6, 8),
    (9, 10),
    # Torso
    (11, 12),
    # Left arm
    (11, 13), (13, 15),
    # Right arm
    (12, 14), (14, 16),
    # Left hand
    (15, 17), (15, 19), (15, 21),
    # Right hand
    (16, 18), (16, 20), (16, 22),
    # Torso to hips
    (11, 23), (12, 24),
    (23, 24),
    # Left leg
    (23, 25), (25, 27),
    # Right leg
    (24, 26), (26, 28),
    # Left foot
    (27, 29), (29, 31), (27, 31),
    # Right foot
    (28, 30), (30, 32), (28, 32),
]

# Skeleton drawing colors
SKELETON_LINE_COLOR = (230, 66, 245)   # Purple
SKELETON_DOT_COLOR = (66, 117, 245)    # Orange-ish


def get_model_path():
    """Return the absolute path to the MediaPipe pose model file."""
    return os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pose_landmarker_heavy.task"))


def create_landmarker(callback):
    """
    Create and return a PoseLandmarker in LIVE_STREAM mode.
    
    Args:
        callback: function(result, output_image, timestamp_ms) called on each detection.
    
    Returns:
        A PoseLandmarker instance.
    """
    base_options = python.BaseOptions(model_asset_path=get_model_path())
    options = vision.PoseLandmarkerOptions(
        base_options=base_options,
        running_mode=vision.RunningMode.LIVE_STREAM,
        num_poses=1,
        min_pose_detection_confidence=0.5,
        min_tracking_confidence=0.5,
        result_callback=callback,
    )
    return vision.PoseLandmarker.create_from_options(options)


def draw_skeleton(img, pose_landmarks, w, h):
    """
    Draw the pose skeleton on the image.
    
    Args:
        img: OpenCV image (BGR).
        pose_landmarks: List of landmarks from MediaPipe.
        w, h: Image width and height.
    """
    for s_idx, e_idx in POSE_CONNECTIONS:
        if s_idx < len(pose_landmarks) and e_idx < len(pose_landmarks):
            s = pose_landmarks[s_idx]
            e = pose_landmarks[e_idx]
            cv2.line(img,
                     (int(s.x * w), int(s.y * h)),
                     (int(e.x * w), int(e.y * h)),
                     SKELETON_LINE_COLOR, 2)

    for lm in pose_landmarks:
        cv2.circle(img, (int(lm.x * w), int(lm.y * h)), 4, SKELETON_DOT_COLOR, cv2.FILLED)


def extract_features(pose_landmarks):
    """
    Flatten pose landmarks into a 1D feature vector: [x0, y0, z0, v0, x1, y1, ...].
    
    Args:
        pose_landmarks: List of landmarks from MediaPipe.
    
    Returns:
        numpy array of shape (1, num_features).
    """
    features = []
    for lm in pose_landmarks:
        features.extend([lm.x, lm.y, lm.z, lm.visibility])
    return np.array(features).reshape(1, -1)


def calculate_angle(a, b, c):
    """
    Calculate the 2D angle (in degrees) between three points (a, b, c) using their x and y coordinates.
    Point 'b' is the vertex.
    """
    a = np.array([a.x, a.y])
    b = np.array([b.x, b.y])
    c = np.array([c.x, c.y])

    radians = np.arctan2(c[1]-b[1], c[0]-b[0]) - np.arctan2(a[1]-b[1], a[0]-b[0])
    angle = np.abs(radians * 180.0 / np.pi)

    if angle > 180.0:
        angle = 360 - angle

    return angle


def calculate_angle_3d(a, b, c):
    """
    Calculate the 3D angle (in degrees) between three points (a, b, c) using their x, y, and z coordinates.
    Point 'b' is the vertex. This is invariant to camera perspective!
    """
    a_vec = np.array([a.x, a.y, a.z])
    b_vec = np.array([b.x, b.y, b.z])
    c_vec = np.array([c.x, c.y, c.z])

    ba = a_vec - b_vec
    bc = c_vec - b_vec

    cosine_angle = np.dot(ba, bc) / (np.linalg.norm(ba) * np.linalg.norm(bc) + 1e-6)
    angle = np.arccos(np.clip(cosine_angle, -1.0, 1.0))
    return np.degrees(angle)

def calculate_distance(a, b):
    """Calculate the 2D Euclidean distance between two points (a, b)."""
    return np.sqrt((a.x - b.x)**2 + (a.y - b.y)**2)

