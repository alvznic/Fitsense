"""
Dumbbell Pullover Exercise Module
=================================
Real-time biomechanics form analysis and rep counter for Dumbbell Pullovers.
Tracks shoulder flexion/extension arc, maintains fixed soft-elbow bend (preventing
excessive elbow bending into a skull crusher), and monitors full lat/chest stretch.
"""

import time
import math
import sys
import os

sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "dumbbell_pullover"
DISPLAY_NAME = "Dumbbell Pullover"

FEEDBACK_MESSAGES = {
    "good_form": "Great pullover! Feel the stretch in your lats and chest, then pull over chest.",
    "idling": "Lie back with dumbbell held directly over your chest to begin.",
    "lazy_idling": "Lower the weight slowly behind your head to start your reps!",
    "bending_elbows_too_much": "Keep your elbows locked at a soft angle! Don't turn this into a skull crusher.",
    "incomplete_stretch": "Lower deeper! Lower the dumbbell behind head until you feel a lat stretch.",
    "hips_lifting": "Keep your hips down on the bench! Don't hyperextend your lower back.",
    "too_fast": "Control the stretch! Lower smoothly on a 2-3 second descent.",
    "not_ready": "Position camera side profile to clearly see your bench, torso, and arms!",
    "arms_hidden": "Ensure your arms and dumbbell path are in full view of the camera!"
}

FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),
    "idling": (150, 150, 150),
    "lazy_idling": (150, 150, 150),
    "bending_elbows_too_much": (0, 165, 255),
    "incomplete_stretch": (0, 255, 255),
    "hips_lifting": (0, 0, 255),
    "too_fast": (0, 0, 255),
    "not_ready": (0, 0, 0),
    "arms_hidden": (0, 0, 255)
}


def analyze_form(pose_landmarks, state, current_prediction):
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "idle"  # idle -> chest -> lowering -> stretched -> pulling
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["max_shoulder_angle"] = 0.0
        state["override_error"] = None
        state["override_frames"] = 0
        state["is_rep_valid"] = True
        state["last_error"] = None

    if len(pose_landmarks) <= 24:
        return state, "not_ready"

    ls, rs = pose_landmarks[11], pose_landmarks[12]
    le, re = pose_landmarks[13], pose_landmarks[14]
    lw, rw = pose_landmarks[15], pose_landmarks[16]
    lh, rh = pose_landmarks[23], pose_landmarks[24]

    left_vis = (ls.visibility + le.visibility + lw.visibility) / 3.0
    right_vis = (rs.visibility + re.visibility + rw.visibility) / 3.0

    if left_vis < 0.2 and right_vis < 0.2:
        return state, "arms_hidden"

    shoulder = ls if left_vis >= right_vis else rs
    elbow = le if left_vis >= right_vis else re
    wrist = lw if left_vis >= right_vis else rw
    hip = lh if left_vis >= right_vis else rh

    if shoulder.visibility < 0.25 or elbow.visibility < 0.25:
        return state, "not_ready"

    # Shoulder arc angle: Hip -> Shoulder -> Wrist (Top over chest ~80-100°, Bottom stretch ~155-180°)
    shoulder_angle = calculate_angle(hip, shoulder, wrist)
    shoulder_angle_3d = calculate_angle_3d(hip, shoulder, wrist)
    effective_shoulder = max(shoulder_angle, shoulder_angle_3d)

    # Elbow bend angle (Should stay fixed ~135-165°, not bend < 110°)
    elbow_angle = calculate_angle(shoulder, elbow, wrist)

    active_errors = []

    # 1. Bending elbows excessively into a skull crusher
    if elbow_angle < 115.0 and effective_shoulder > 125.0:
        active_errors.append("bending_elbows_too_much")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # State Machine
    # Top over chest: shoulder angle < 105°
    # Bottom behind head stretch: shoulder angle > 150°
    if state["stage"] in ("idle", "chest"):
        if effective_shoulder < 110.0:
            state["stage"] = "chest"
            state["is_rep_valid"] = True
            state["last_error"] = None

        # Arc descent begins
        if effective_shoulder > 120.0 and state["stage"] == "chest":
            state["stage"] = "lowering"
            state["rep_start_time"] = now
            state["max_shoulder_angle"] = effective_shoulder
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "lowering":
        state["max_shoulder_angle"] = max(state["max_shoulder_angle"], effective_shoulder)

        # Full stretch reached (> 150°)
        if state["max_shoulder_angle"] >= 150.0 and effective_shoulder < 140.0:
            state["stage"] = "pulling"

    elif state["stage"] == "pulling":
        # Returning over chest (< 110°)
        if effective_shoulder <= 110.0:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.65:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["max_shoulder_angle"] < 140.0:
                state["override_error"] = "incomplete_stretch"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Incomplete stretch)", flush=True)
            elif not state.get("is_rep_valid", True):
                state["override_error"] = state.get("last_error", "bending_elbows_too_much")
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
                print(f"  >> Pullover rep counted! Total: {state['reps']}", flush=True)

            state["stage"] = "chest"
            state["max_shoulder_angle"] = 0.0
            state["rep_start_time"] = None

    if active_errors:
        state["override_error"] = active_errors[0]
        state["override_frames"] = 15
        return state, active_errors[0]

    if state.get("override_frames", 0) > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    if state["stage"] == "idle" and effective_shoulder < 110.0:
        return state, "idling"

    return state, "good_form"

