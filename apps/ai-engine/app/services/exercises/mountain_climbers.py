"""
Mountain Climbers Exercise Module
=================================
Real-time biomechanics form analysis and rep counter for Mountain Climbers.
Tracks dynamic alternating knee drive depth to chest level, horizontal plank spine
stability (preventing hips from piking or bouncing), and bilateral cadence.
"""

import time
import math
import sys
import os

sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "mountain_climbers"
DISPLAY_NAME = "Mountain Climbers"

FEEDBACK_MESSAGES = {
    "good_form": "Great climbers! Keep hips down and drive knees powerfully forward.",
    "idling": "Set up in a high plank position with hands directly under shoulders.",
    "lazy_idling": "Drive knees alternately toward your chest to begin your reps!",
    "hips_piked": "Keep your hips down! Don't let your hips pike into the air.",
    "hips_sagging": "Brace your core! Don't let your hips sag toward the floor.",
    "short_stride": "Drive knees further forward! Bring knees close to your elbows.",
    "not_ready": "Position camera side profile to view your full plank from head to feet!",
    "body_hidden": "Ensure your arms, torso, and legs are visible in frame!"
}

FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),
    "idling": (150, 150, 150),
    "lazy_idling": (150, 150, 150),
    "hips_piked": (0, 165, 255),
    "hips_sagging": (0, 0, 255),
    "short_stride": (0, 255, 255),
    "not_ready": (0, 0, 0),
    "body_hidden": (0, 0, 255)
}


def analyze_form(pose_landmarks, state, current_prediction):
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "plank"  # plank -> left_drive -> right_drive
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["has_driven_left"] = False
        state["has_driven_right"] = False
        state["override_error"] = None
        state["override_frames"] = 0
        state["is_rep_valid"] = True
        state["last_error"] = None

    if len(pose_landmarks) <= 28:
        return state, "not_ready"

    ls, rs = pose_landmarks[11], pose_landmarks[12]
    lh, rh = pose_landmarks[23], pose_landmarks[24]
    lk, rk = pose_landmarks[25], pose_landmarks[26]
    la, ra = pose_landmarks[27], pose_landmarks[28]

    # Knee drive depth: distance from knee to hip
    l_knee_hip_dist = abs(lk.x - lh.x)
    r_knee_hip_dist = abs(rk.x - rh.x)

    # Hip height line from shoulder to ankle
    avg_s_y = (ls.y + rs.y) / 2.0
    avg_h_y = (lh.y + rh.y) / 2.0
    avg_a_y = (la.y + ra.y) / 2.0
    expected_h_y = avg_s_y + (avg_a_y - avg_s_y) * 0.5
    hip_dev = avg_h_y - expected_h_y

    active_errors = []
    if hip_dev < -0.12:
        active_errors.append("hips_piked")
    elif hip_dev > 0.08:
        active_errors.append("hips_sagging")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # Front drive detection: knee moves forward past hip
    is_left_driven = (lk.y < lh.y + 0.05) and (lk.x > lh.x - 0.05)
    is_right_driven = (rk.y < rh.y + 0.05) and (rk.x > rh.x - 0.05)

    if state["stage"] == "plank":
        if is_left_driven:
            state["stage"] = "left_drive"
            state["has_driven_left"] = True
            if state["rep_start_time"] is None:
                state["rep_start_time"] = now
                state["is_rep_valid"] = True
                state["last_error"] = None
        elif is_right_driven:
            state["stage"] = "right_drive"
            state["has_driven_right"] = True
            if state["rep_start_time"] is None:
                state["rep_start_time"] = now
                state["is_rep_valid"] = True
                state["last_error"] = None

    elif state["stage"] == "left_drive" and is_right_driven:
        state["stage"] = "right_drive"
        state["has_driven_right"] = True

    elif state["stage"] == "right_drive" and is_left_driven:
        state["stage"] = "left_drive"
        state["has_driven_left"] = True

    # Completed bilateral drive
    if state["has_driven_left"] and state["has_driven_right"]:
        if not state.get("is_rep_valid", True):
            state["override_error"] = state.get("last_error", "hips_piked")
            state["override_frames"] = 18
            print(f"  >> Bad rep ignored! (Form fault: {state.get('last_error')})", flush=True)
        elif active_errors:
            state["override_error"] = active_errors[0]
            state["override_frames"] = 18
            print(f"  >> Bad rep ignored! (Active error: {active_errors[0]})", flush=True)
        elif current_prediction not in ["good_form", "idling"] and current_prediction is not None:
            state["override_error"] = current_prediction
            state["override_frames"] = 18
            print(f"  >> Bad rep ignored! (ML Form: {current_prediction})", flush=True)
        else:
            state["reps"] += 1
            state["rep_count"] = state["reps"]
            state["last_rep_time"] = now
            state["override_error"] = None
            state["override_frames"] = 0
            state["is_rep_valid"] = True
            state["last_error"] = None
            print(f"  >> Mountain climber rep counted! Total: {state['reps']}", flush=True)

        state["has_driven_left"] = False
        state["has_driven_right"] = False
        state["rep_start_time"] = None
        state["stage"] = "plank"

    if active_errors:
        state["override_error"] = active_errors[0]
        state["override_frames"] = 15
        return state, active_errors[0]

    if state.get("override_frames", 0) > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    return state, "good_form"

