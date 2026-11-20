"""
Bodyweight Crunches Exercise Module
===================================
Real-time biomechanics form analysis and rep counter for Crunches.
Tracks thoracic flexion, scapular elevation off the floor, avoidance of cervical
neck pulling, and controlled lowering.
"""

import time
import math
import sys
import os

sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "bodyweight_crunches"
DISPLAY_NAME = "Crunches"

FEEDBACK_MESSAGES = {
    "good_form": "Great crunch! Curl your ribs toward your hips and squeeze your abs.",
    "idling": "Lie on your back with knees bent and feet flat on the floor.",
    "lazy_idling": "Lift your shoulder blades off the floor to begin your crunches!",
    "pulling_neck": "Don't pull on your neck! Keep space between your chin and chest.",
    "incomplete_crunch": "Curl higher! Lift your shoulder blades completely off the floor.",
    "too_fast": "Control your descent! Lower shoulders smoothly to the mat.",
    "not_ready": "Position camera side profile to view your head, shoulders, and hips!",
    "body_hidden": "Ensure your upper body and knees are visible in frame!"
}

FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),
    "idling": (150, 150, 150),
    "lazy_idling": (150, 150, 150),
    "pulling_neck": (0, 0, 255),
    "incomplete_crunch": (0, 255, 255),
    "too_fast": (0, 0, 255),
    "not_ready": (0, 0, 0),
    "body_hidden": (0, 0, 255)
}


def analyze_form(pose_landmarks, state, current_prediction):
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "idle"  # idle -> down -> crunching -> top -> lowering
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["min_torso_angle"] = 180.0
        state["override_error"] = None
        state["override_frames"] = 0
        state["is_rep_valid"] = True
        state["last_error"] = None

    if len(pose_landmarks) <= 26:
        return state, "not_ready"

    ls, rs = pose_landmarks[11], pose_landmarks[12]
    lh, rh = pose_landmarks[23], pose_landmarks[24]
    lk, rk = pose_landmarks[25], pose_landmarks[26]

    left_vis = (ls.visibility + lh.visibility + lk.visibility) / 3.0
    right_vis = (rs.visibility + rh.visibility + rk.visibility) / 3.0

    if left_vis < 0.2 and right_vis < 0.2:
        return state, "body_hidden"

    shoulder = ls if left_vis >= right_vis else rs
    hip = lh if left_vis >= right_vis else rh
    knee = lk if left_vis >= right_vis else rk

    if shoulder.visibility < 0.25 or hip.visibility < 0.25:
        return state, "not_ready"

    # Torso crunch angle: Shoulder -> Hip -> Knee (Flat on floor ~120-135°, Crunched up ~80-100°)
    torso_angle = calculate_angle(shoulder, hip, knee)
    torso_angle_3d = calculate_angle_3d(shoulder, hip, knee)
    effective_torso = min(torso_angle, torso_angle_3d)

    active_errors = []

    # 1. Pulling neck excessively
    nose = pose_landmarks[0]
    if nose.visibility > 0.3:
        if abs(nose.y - shoulder.y) < 0.05 and effective_torso < 110.0:
            active_errors.append("pulling_neck")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # State Machine
    # Flat on floor: angle > 120°
    # Crunched top: angle < 100°
    if state["stage"] in ("idle", "down"):
        if effective_torso > 120.0:
            state["stage"] = "down"
            state["is_rep_valid"] = True
            state["last_error"] = None

        # Crunch initiated
        if effective_torso < 112.0 and state["stage"] == "down":
            state["stage"] = "crunching"
            state["rep_start_time"] = now
            state["min_torso_angle"] = effective_torso
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "crunching":
        state["min_torso_angle"] = min(state["min_torso_angle"], effective_torso)

        # Peak crunch reached (< 100°)
        if state["min_torso_angle"] <= 100.0 and effective_torso > 108.0:
            state["stage"] = "lowering"

    elif state["stage"] == "lowering":
        # Returning to flat floor
        if effective_torso >= 120.0:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.55:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["min_torso_angle"] > 106.0:
                state["override_error"] = "incomplete_crunch"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Incomplete crunch)", flush=True)
            elif not state.get("is_rep_valid", True):
                state["override_error"] = state.get("last_error", "pulling_neck")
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
                print(f"  >> Crunch rep counted! Total: {state['reps']}", flush=True)

            state["stage"] = "down"
            state["min_torso_angle"] = 180.0
            state["rep_start_time"] = None

    if active_errors:
        state["override_error"] = active_errors[0]
        state["override_frames"] = 15
        return state, active_errors[0]

    if state.get("override_frames", 0) > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    if state["stage"] == "idle" and effective_torso > 120.0:
        return state, "idling"

    return state, "good_form"

