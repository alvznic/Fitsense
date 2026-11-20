"""
Banded Face Pulls Exercise Module
=================================
Real-time biomechanics form analysis and rep counter for Banded Face Pulls.
Evaluates elbow elevation (elbows high and wide to target rear deltoids and rotators),
depth of pull to eye/forehead level, and full arm extension on the eccentric return.
"""

import time
import math
import sys
import os

sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "banded_face_pulls"
DISPLAY_NAME = "Banded Face Pulls"

FEEDBACK_MESSAGES = {
    "good_form": "Great face pull! Keep elbows high and squeeze your rear delts.",
    "idling": "Hold the band with arms extended forward to begin.",
    "lazy_idling": "Pull the band towards your eyes to start!",
    "elbows_too_low": "Keep your elbows high! Drive them out and up level with your ears.",
    "leaning_back": "Stay tall with braced core! Don't lean back to yank the band.",
    "incomplete_pull": "Pull further! Bring your hands all the way to eye level.",
    "too_fast": "Control the return! Don't let the band snap your arms forward.",
    "not_ready": "Position camera to clearly show your upper body and arms!",
    "arms_hidden": "Ensure your arms and the resistance band are in full view!"
}

FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),
    "idling": (150, 150, 150),
    "lazy_idling": (150, 150, 150),
    "elbows_too_low": (0, 165, 255),
    "leaning_back": (0, 0, 255),
    "incomplete_pull": (0, 255, 255),
    "too_fast": (0, 0, 255),
    "not_ready": (0, 0, 0),
    "arms_hidden": (0, 0, 255)
}


def analyze_form(pose_landmarks, state, current_prediction):
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "idle"  # idle -> extended -> pulling -> returning
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["min_elbow_angle"] = 180.0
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

    # 1. Elbows too low (dropping elbows below shoulder level during pull)
    avg_elbow_y = (le.y + re.y) / 2.0
    avg_shoulder_y = (ls.y + rs.y) / 2.0
    if avg_elbow_y > avg_shoulder_y + 0.08 and effective_elbow < 115.0:
        active_errors.append("elbows_too_low")

    # 2. Leaning back / swaying torso backwards
    torso_dx = abs(shoulder.x - hip.x)
    torso_dy = abs(hip.y - shoulder.y)
    torso_lean = math.degrees(math.atan2(torso_dx, max(0.01, torso_dy)))
    if torso_lean > 22.0:
        active_errors.append("leaning_back")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # State Machine
    if state["stage"] in ("idle", "extended"):
        if effective_elbow > 140.0:
            state["stage"] = "extended"
            state["is_rep_valid"] = True
            state["last_error"] = None

        if effective_elbow < 120.0 and state["stage"] == "extended":
            state["stage"] = "pulling"
            state["rep_start_time"] = now
            state["min_elbow_angle"] = effective_elbow
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "pulling":
        state["min_elbow_angle"] = min(state["min_elbow_angle"], effective_elbow)

        if state["min_elbow_angle"] <= 90.0 and effective_elbow > 105.0:
            state["stage"] = "returning"

    elif state["stage"] == "returning":
        if effective_elbow >= 140.0:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.55:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["min_elbow_angle"] > 100.0:
                state["override_error"] = "incomplete_pull"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Incomplete pull)", flush=True)
            elif not state.get("is_rep_valid", True):
                state["override_error"] = state.get("last_error", "elbows_too_low")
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
                print(f"  >> Banded face pull rep counted! Total: {state['reps']}", flush=True)

            state["stage"] = "extended"
            state["min_elbow_angle"] = 180.0
            state["rep_start_time"] = None

    if active_errors:
        state["override_error"] = active_errors[0]
        state["override_frames"] = 15
        return state, active_errors[0]

    if state.get("override_frames", 0) > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    if state["stage"] == "idle" and effective_elbow > 140.0:
        return state, "idling"

    return state, "good_form"

