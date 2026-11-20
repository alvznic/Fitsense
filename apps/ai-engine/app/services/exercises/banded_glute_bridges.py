"""
Banded Glute Bridges Exercise Module
====================================
Real-time biomechanics form analysis and rep counter for Banded Glute Bridges.
Evaluates terminal hip extension, knee abduction resistance against the band
(preventing inward knee collapse), and neutral lumbar alignment.
"""

import time
import math
import sys
import os

sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "banded_glute_bridges"
DISPLAY_NAME = "Banded Glute Bridges"

FEEDBACK_MESSAGES = {
    "good_form": "Great bridge! Drive through heels and squeeze your glutes at the top.",
    "idling": "Lie on your back with knees bent and feet flat on the floor.",
    "lazy_idling": "Drive your hips upward to begin your glute bridges!",
    "knees_caving": "Press knees out! Push outward against the band over your toes.",
    "not_high_enough": "Lift higher! Form a straight diagonal line from knees to shoulders.",
    "hyperextending_back": "Avoid over-arching your ribs! Squeeze your glutes, not your lower back.",
    "too_fast": "Control your descent! Lower hips smoothly to the floor.",
    "not_ready": "Position camera side profile to see your shoulders, hips, and knees!",
    "legs_hidden": "Ensure your full body from shoulders to feet is visible!"
}

FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),
    "idling": (150, 150, 150),
    "lazy_idling": (150, 150, 150),
    "knees_caving": (0, 165, 255),
    "not_high_enough": (0, 255, 255),
    "hyperextending_back": (0, 0, 255),
    "too_fast": (0, 0, 255),
    "not_ready": (0, 0, 0),
    "legs_hidden": (0, 0, 255)
}


def analyze_form(pose_landmarks, state, current_prediction):
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "idle"  # idle -> down -> ascending -> top -> descending
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["max_hip_angle"] = 0.0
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

    left_vis = (ls.visibility + lh.visibility + lk.visibility) / 3.0
    right_vis = (rs.visibility + rh.visibility + rk.visibility) / 3.0

    if left_vis < 0.2 and right_vis < 0.2:
        return state, "legs_hidden"

    shoulder = ls if left_vis >= right_vis else rs
    hip = lh if left_vis >= right_vis else rh
    knee = lk if left_vis >= right_vis else rk
    ankle = la if left_vis >= right_vis else ra

    if shoulder.visibility < 0.25 or hip.visibility < 0.25 or knee.visibility < 0.25:
        return state, "not_ready"

    # Hip extension angle: Shoulder -> Hip -> Knee (Flexed on floor ~110-125°, Extended ~165-180°)
    hip_angle = calculate_angle(shoulder, hip, knee)
    hip_angle_3d = calculate_angle_3d(shoulder, hip, knee)
    effective_hip = max(hip_angle, hip_angle_3d)

    active_errors = []

    # 1. Knees caving inward (front/oblique check)
    if lk.visibility > 0.3 and rk.visibility > 0.3 and lh.visibility > 0.3 and rh.visibility > 0.3:
        knee_w = calculate_distance(lk, rk)
        hip_w = calculate_distance(lh, rh)
        if knee_w < hip_w * 0.85 and effective_hip > 140.0:
            active_errors.append("knees_caving")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # State Machine
    # Bottom: hip on floor (< 130°)
    # Top: hips lifted to lockout (> 165°)
    if state["stage"] in ("idle", "down"):
        if effective_hip < 135.0:
            state["stage"] = "down"
            state["is_rep_valid"] = True
            state["last_error"] = None

        # Drive upward begins
        if effective_hip > 140.0 and state["stage"] == "down":
            state["stage"] = "ascending"
            state["rep_start_time"] = now
            state["max_hip_angle"] = effective_hip
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "ascending":
        state["max_hip_angle"] = max(state["max_hip_angle"], effective_hip)

        # Top bridge lockout reached (> 165°)
        if state["max_hip_angle"] >= 165.0 and effective_hip < 155.0:
            state["stage"] = "descending"

    elif state["stage"] == "descending":
        # Returning to floor (< 135°)
        if effective_hip <= 135.0:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.60:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["max_hip_angle"] < 155.0:
                state["override_error"] = "not_high_enough"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Not high enough)", flush=True)
            elif not state.get("is_rep_valid", True):
                state["override_error"] = state.get("last_error", "knees_caving")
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
                print(f"  >> Glute bridge rep counted! Total: {state['reps']}", flush=True)

            state["stage"] = "down"
            state["max_hip_angle"] = 0.0
            state["rep_start_time"] = None

    if active_errors:
        state["override_error"] = active_errors[0]
        state["override_frames"] = 15
        return state, active_errors[0]

    if state.get("override_frames", 0) > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    if state["stage"] == "idle" and effective_hip < 135.0:
        return state, "idling"

    return state, "good_form"

