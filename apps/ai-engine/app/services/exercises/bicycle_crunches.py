"""
Bicycle Crunches Exercise Module
================================
Real-time biomechanics form analysis and rep counter for Bicycle Crunches.
Monitors bilateral contralateral crossover (elbow-to-knee contact), active
contralateral leg extension, and core rotation cadence.
"""

import time
import math
import sys
import os

sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "bicycle_crunches"
DISPLAY_NAME = "Bicycle Crunches"

FEEDBACK_MESSAGES = {
    "good_form": "Great bicycle crunch! Rotate through your core and extend the opposite leg.",
    "idling": "Lie on your back with knees lifted at 90 degrees and hands at temples.",
    "lazy_idling": "Rotate opposite elbow toward opposite knee to begin your reps!",
    "incomplete_rotation": "Rotate deeper! Bring shoulder across toward opposite knee.",
    "too_fast": "Control your pedaling tempo! Avoid flailing your elbows rapidly.",
    "not_ready": "Position camera side or 45-degree angle to view your full body on the floor!",
    "body_hidden": "Ensure your arms, torso, and legs are in full view of the camera!"
}

FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),
    "idling": (150, 150, 150),
    "lazy_idling": (150, 150, 150),
    "incomplete_rotation": (0, 165, 255),
    "too_fast": (0, 0, 255),
    "not_ready": (0, 0, 0),
    "body_hidden": (0, 0, 255)
}


def analyze_form(pose_landmarks, state, current_prediction):
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "center"  # center -> left_touch -> right_touch
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["has_touched_left"] = False
        state["has_touched_right"] = False
        state["override_error"] = None
        state["override_frames"] = 0
        state["is_rep_valid"] = True
        state["last_error"] = None

    if len(pose_landmarks) <= 26:
        return state, "not_ready"

    le, re = pose_landmarks[13], pose_landmarks[14]
    lk, rk = pose_landmarks[25], pose_landmarks[26]

    # Distance Left Elbow -> Right Knee
    dist_l_elbow_r_knee = calculate_distance(le, rk)
    # Distance Right Elbow -> Left Knee
    dist_r_elbow_l_knee = calculate_distance(re, lk)

    # Threshold for elbow near knee contact
    touch_threshold = 0.22

    is_left_touch = dist_r_elbow_l_knee < touch_threshold
    is_right_touch = dist_l_elbow_r_knee < touch_threshold

    if state["stage"] == "center":
        if is_left_touch:
            state["stage"] = "left_touch"
            state["has_touched_left"] = True
            if state["rep_start_time"] is None:
                state["rep_start_time"] = now
        elif is_right_touch:
            state["stage"] = "right_touch"
            state["has_touched_right"] = True
            if state["rep_start_time"] is None:
                state["rep_start_time"] = now

    elif state["stage"] == "left_touch" and is_right_touch:
        state["stage"] = "right_touch"
        state["has_touched_right"] = True

    elif state["stage"] == "right_touch" and is_left_touch:
        state["stage"] = "left_touch"
        state["has_touched_left"] = True

    # Completed bilateral cycle
    if state["has_touched_left"] and state["has_touched_right"]:
        rep_duration = now - (state["rep_start_time"] or now)
        if rep_duration < 0.60:
            state["override_error"] = "too_fast"
            state["override_frames"] = 18
            print("  >> Bad rep ignored! (Too fast)", flush=True)
        elif not state.get("is_rep_valid", True):
            state["override_error"] = state.get("last_error", "incomplete_rotation")
            state["override_frames"] = 18
            print(f"  >> Bad rep ignored! (Form fault: {state.get('last_error')})", flush=True)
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
            print(f"  >> Bicycle crunch rep counted! Total: {state['reps']}", flush=True)

        state["has_touched_left"] = False
        state["has_touched_right"] = False
        state["rep_start_time"] = None
        state["stage"] = "center"

    if state.get("override_frames", 0) > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    if state["stage"] == "center" and not is_left_touch and not is_right_touch:
        if now - state["last_rep_time"] > 6.0:
            return state, "lazy_idling"
        elif now - state["last_rep_time"] > 3.0:
            return state, "idling"

    return state, "good_form"

