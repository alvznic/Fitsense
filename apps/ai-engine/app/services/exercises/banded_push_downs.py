"""
Banded Push-Downs Exercise Module
=================================
Real-time biomechanics form analysis and rep counter for Banded Tricep Push-Downs.
Monitors pinned elbow stability (no swinging elbows forward/back), full bottom
tricep lockout, and controlled return to 90 degrees elbow flexion.
"""

import time
import math
import sys
import os

sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "banded_push_downs"
DISPLAY_NAME = "Banded Push-Downs"

FEEDBACK_MESSAGES = {
    "good_form": "Great push-down! Lock elbows at your sides and squeeze triceps.",
    "idling": "Grip the band at chest level with elbows at your ribs.",
    "lazy_idling": "Push the band down to full arm extension to begin!",
    "elbows_drifting": "Keep your elbows pinned at your sides! Don't swing your arms.",
    "incomplete_lockout": "Lock out fully! Extend your arms all the way down.",
    "incomplete_descent": "Bring hands all the way back up to chest height on the return.",
    "too_fast": "Control your return! Don't let the band pull your hands up quickly.",
    "not_ready": "Position camera to clearly show your torso, arms, and hips!",
    "arms_hidden": "Ensure your arms and hands are in full view of the camera!"
}

FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),
    "idling": (150, 150, 150),
    "lazy_idling": (150, 150, 150),
    "elbows_drifting": (0, 165, 255),
    "incomplete_lockout": (0, 255, 255),
    "incomplete_descent": (0, 255, 255),
    "too_fast": (0, 0, 255),
    "not_ready": (0, 0, 0),
    "arms_hidden": (0, 0, 255)
}


def analyze_form(pose_landmarks, state, current_prediction):
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "idle"  # idle -> flexed -> pushing -> locked -> returning
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["max_elbow_angle"] = 0.0
        state["baseline_elbow_x"] = None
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

    elbow_angle = calculate_angle(shoulder, elbow, wrist)
    elbow_angle_3d = calculate_angle_3d(shoulder, elbow, wrist)
    effective_elbow = min(elbow_angle, elbow_angle_3d)

    active_errors = []

    # 1. Elbows drifting forward or backwards from ribs
    if state["baseline_elbow_x"] is None and effective_elbow < 110.0:
        state["baseline_elbow_x"] = elbow.x
    elif state["baseline_elbow_x"] is not None:
        if abs(elbow.x - state["baseline_elbow_x"]) > 0.09:
            active_errors.append("elbows_drifting")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # State Machine
    # Top flexed: elbow < 90°
    # Bottom lockout: elbow > 145°
    if state["stage"] in ("idle", "flexed"):
        if effective_elbow < 95.0:
            state["stage"] = "flexed"
            state["is_rep_valid"] = True
            state["last_error"] = None

        # Push initiated
        if effective_elbow > 110.0 and state["stage"] == "flexed":
            state["stage"] = "pushing"
            state["rep_start_time"] = now
            state["max_elbow_angle"] = effective_elbow
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "pushing":
        state["max_elbow_angle"] = max(state["max_elbow_angle"], effective_elbow)

        # Bottom lockout reached (> 145°)
        if state["max_elbow_angle"] >= 145.0 and effective_elbow < 130.0:
            state["stage"] = "returning"

    elif state["stage"] == "returning":
        # Returning to top 90° flex
        if effective_elbow <= 95.0:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.55:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["max_elbow_angle"] < 135.0:
                state["override_error"] = "incomplete_lockout"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Incomplete lockout)", flush=True)
            elif not state.get("is_rep_valid", True):
                state["override_error"] = state.get("last_error", "elbows_drifting")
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
                print(f"  >> Banded push down rep counted! Total: {state['reps']}", flush=True)

            state["stage"] = "flexed"
            state["max_elbow_angle"] = 0.0
            state["rep_start_time"] = None

    if active_errors:
        state["override_error"] = active_errors[0]
        state["override_frames"] = 15
        return state, active_errors[0]

    if state.get("override_frames", 0) > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    if state["stage"] == "idle" and effective_elbow < 95.0:
        return state, "idling"

    return state, "good_form"

