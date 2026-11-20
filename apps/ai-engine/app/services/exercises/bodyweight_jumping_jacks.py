"""
Jumping Jacks Exercise Module
=============================
Real-time biomechanics form analysis and rep counter for Jumping Jacks.
Monitors full overhead arm abduction, coordinated leg jumping width, and full
cadence return to the standing baseline.
"""

import time
import math
import sys
import os

sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "bodyweight_jumping_jacks"
DISPLAY_NAME = "Jumping Jacks"

FEEDBACK_MESSAGES = {
    "good_form": "Great jumping jacks! Bring hands overhead and jump feet wide.",
    "idling": "Stand tall with feet together and arms at your sides to begin.",
    "lazy_idling": "Jump feet out and bring arms overhead to start your jacks!",
    "arms_not_overhead": "Bring arms higher! Clap or touch hands above your head.",
    "narrow_stance": "Jump feet wider! Spread legs at least shoulder-width apart.",
    "too_fast": "Keep a steady rhythm! Don't flail your arms erratically.",
    "not_ready": "Position camera front view to view your full standing body head-to-toe!",
    "body_hidden": "Ensure your entire body from head to feet is visible in frame!"
}

FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),
    "idling": (150, 150, 150),
    "lazy_idling": (150, 150, 150),
    "arms_not_overhead": (0, 165, 255),
    "narrow_stance": (0, 255, 255),
    "too_fast": (0, 0, 255),
    "not_ready": (0, 0, 0),
    "body_hidden": (0, 0, 255)
}


def analyze_form(pose_landmarks, state, current_prediction):
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "closed"  # closed -> opening -> open -> closing
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["max_arm_angle"] = 0.0
        state["max_stance_ratio"] = 0.0
        state["override_error"] = None
        state["override_frames"] = 0
        state["is_rep_valid"] = True
        state["last_error"] = None

    if len(pose_landmarks) <= 28:
        return state, "not_ready"

    ls, rs = pose_landmarks[11], pose_landmarks[12]
    lh, rh = pose_landmarks[23], pose_landmarks[24]
    la, ra = pose_landmarks[27], pose_landmarks[28]
    lw, rw = pose_landmarks[15], pose_landmarks[16]

    if (la.visibility < 0.25 and ra.visibility < 0.25) or (ls.visibility < 0.25 and rs.visibility < 0.25):
        return state, "body_hidden"

    # Arm elevation: Hip -> Shoulder -> Wrist angle
    l_arm_angle = calculate_angle(lh, ls, lw)
    r_arm_angle = calculate_angle(rh, rs, rw)
    avg_arm_angle = (l_arm_angle + r_arm_angle) / 2.0

    # Foot spread width relative to shoulder width
    shoulder_w = calculate_distance(ls, rs)
    foot_w = calculate_distance(la, ra)
    stance_ratio = foot_w / max(0.10, shoulder_w)

    active_errors = []

    # State Machine
    # Closed: arms down (< 50°) and feet together (stance_ratio < 1.3)
    # Open: arms overhead (> 135°) and feet wide (stance_ratio > 1.4)
    if state["stage"] in ("idle", "closed"):
        if avg_arm_angle < 50.0 and stance_ratio < 1.35:
            state["stage"] = "closed"
            state["is_rep_valid"] = True
            state["last_error"] = None

        # Jump open begins
        if avg_arm_angle > 65.0 and state["stage"] == "closed":
            state["stage"] = "opening"
            state["rep_start_time"] = now
            state["max_arm_angle"] = avg_arm_angle
            state["max_stance_ratio"] = stance_ratio
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "opening":
        state["max_arm_angle"] = max(state["max_arm_angle"], avg_arm_angle)
        state["max_stance_ratio"] = max(state.get("max_stance_ratio", 0.0), stance_ratio)

        # Peak overhead open reached (> 135°)
        if state["max_arm_angle"] >= 135.0 and avg_arm_angle < 120.0:
            state["stage"] = "closing"

    elif state["stage"] == "closing":
        # Returning to closed stance
        if avg_arm_angle <= 50.0 and stance_ratio <= 1.35:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.40:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["max_arm_angle"] < 130.0:
                state["override_error"] = "arms_not_overhead"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Arms not overhead)", flush=True)
            elif state.get("max_stance_ratio", 1.5) < 1.25:
                state["override_error"] = "narrow_stance"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Narrow stance)", flush=True)
            elif not state.get("is_rep_valid", True):
                state["override_error"] = state.get("last_error", "arms_not_overhead")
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
                print(f"  >> Jumping jack rep counted! Total: {state['reps']}", flush=True)

            state["stage"] = "closed"
            state["max_arm_angle"] = 0.0
            state["max_stance_ratio"] = 0.0
            state["rep_start_time"] = None

    if active_errors:
        state["override_error"] = active_errors[0]
        state["override_frames"] = 15
        return state, active_errors[0]

    if state.get("override_frames", 0) > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    if state["stage"] == "idle" and avg_arm_angle < 50.0:
        return state, "idling"

    return state, "good_form"

