"""
Pull Up Exercise Module (Bodyweight)
====================================
Real-time biomechanics form analysis and rep counter for Pull Ups.
Evaluates chin over bar height, full bottom extension (dead hang),
kipping momentum suppression, and controlled eccentric descent.
"""

import time
import math
import sys
import os

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "pull_ups"
DISPLAY_NAME = "Pull Ups"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Great pull up! Drive elbows down and clear the bar.",
    "idling": "Grip the bar in a full dead hang to begin your pull ups.",
    "lazy_idling": "Pull your chest up to the bar to begin your reps!",
    "kipping_swinging": "Stop kipping! Use strict pulling strength without swinging your legs.",
    "incomplete_pull": "Pull higher! Get your chin clearly over the bar.",
    "incomplete_descent": "Lower all the way down to a full arm dead hang!",
    "shoulder_shrugging": "Depress your shoulder blades! Keep shoulders away from your ears.",
    "too_fast": "Control your descent! Don't drop abruptly from the bar.",
    "not_ready": "Position camera so the pull-up bar, torso, and legs are visible!",
    "arms_hidden": "Ensure your arms and the bar are in full view of the camera!"
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),             # Green
    "idling": (150, 150, 150),            # Gray
    "lazy_idling": (150, 150, 150),       # Gray
    "kipping_swinging": (0, 0, 255),      # Red
    "incomplete_pull": (0, 255, 255),     # Yellow
    "incomplete_descent": (0, 255, 255),  # Yellow
    "shoulder_shrugging": (0, 165, 255),  # Orange
    "too_fast": (0, 0, 255),              # Red
    "not_ready": (0, 0, 0),               # Black
    "arms_hidden": (0, 0, 255)            # Red
}


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Biomechanical form analysis for Pull Ups.
    Tracks elbow flexion/extension, chin height relative to hands, and swinging momentum.
    """
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "hang"  # "hang" -> "pulling" -> "lowering"
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["min_elbow_angle"] = 180.0
        state["override_error"] = None
        state["override_frames"] = 0
        state["baseline_hip_x"] = None
        state["is_rep_valid"] = True
        state["last_error"] = None

    if len(pose_landmarks) <= 24:
        return state, "not_ready"

    # Key Landmarks
    nose = pose_landmarks[0]
    ls, rs = pose_landmarks[11], pose_landmarks[12]
    le, re = pose_landmarks[13], pose_landmarks[14]
    lw, rw = pose_landmarks[15], pose_landmarks[16]
    lh, rh = pose_landmarks[23], pose_landmarks[24]

    left_vis = (ls.visibility + le.visibility + lw.visibility) / 3.0
    right_vis = (rs.visibility + re.visibility + rw.visibility) / 3.0

    if left_vis < 0.2 and right_vis < 0.2:
        return state, "arms_hidden"

    # Dominant side
    if left_vis >= right_vis:
        shoulder, elbow, wrist, hip = ls, le, lw, lh
    else:
        shoulder, elbow, wrist, hip = rs, re, rw, rh

    if shoulder.visibility < 0.25 or elbow.visibility < 0.25:
        return state, "not_ready"

    # ─── BIOMECHANICAL ANGLES ──────────────────────────────────────────
    # Elbow angle: Shoulder -> Elbow -> Wrist (180° = dead hang, ~50-70° = top chin over bar)
    elbow_angle = calculate_angle(shoulder, elbow, wrist)
    elbow_angle_3d = calculate_angle_3d(shoulder, elbow, wrist)
    effective_elbow = min(elbow_angle, elbow_angle_3d)

    # Hip drift (detects kipping / excessive body swinging)
    hip_mid_x = (lh.x + rh.x) / 2.0
    if state["baseline_hip_x"] is None and effective_elbow > 140.0:
        state["baseline_hip_x"] = hip_mid_x

    # ─── FORM RULES & ERROR CHECKS ──────────────────────────────────────
    active_errors = []

    # 1. Kipping / body swinging
    if state["baseline_hip_x"] is not None and abs(hip_mid_x - state["baseline_hip_x"]) > 0.16:
        active_errors.append("kipping_swinging")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # ─── REP COUNTING STATE MACHINE ─────────────────────────────────────
    # Bottom: Full dead hang (Elbows > 140°)
    # Top: Chin over bar (Elbows bent < 75°, or nose.y <= wrist.y + 0.05)
    if state["stage"] in ("hang", "idle"):
        if effective_elbow > 140.0:
            state["stage"] = "hang"
            state["is_rep_valid"] = True
            state["last_error"] = None

        # Pull initiated
        if effective_elbow < 120.0 and state["stage"] == "hang":
            state["stage"] = "pulling"
            state["rep_start_time"] = now
            state["min_elbow_angle"] = effective_elbow
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "pulling":
        state["min_elbow_angle"] = min(state["min_elbow_angle"], effective_elbow)

        # Top chin over bar reached (< 75°)
        if state["min_elbow_angle"] <= 75.0 and effective_elbow > 105.0:
            state["stage"] = "lowering"

    elif state["stage"] == "lowering":
        # Returning to full bottom hang
        if effective_elbow >= 140.0:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.60:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["min_elbow_angle"] > 88.0:
                state["override_error"] = "incomplete_pull"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Incomplete pull)", flush=True)
            elif not state.get("is_rep_valid", True):
                state["override_error"] = state.get("last_error", "kipping_swinging")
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
                print(f"  >> Pull up rep counted! Total: {state['reps']}", flush=True)

            state["stage"] = "hang"
            state["min_elbow_angle"] = 180.0
            state["rep_start_time"] = None

    # Display override holding
    if active_errors:
        state["override_error"] = active_errors[0]
        state["override_frames"] = 15
        return state, active_errors[0]

    if state.get("override_frames", 0) > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    if state["stage"] == "hang" and effective_elbow > 140.0:
        if now - state["last_rep_time"] > 6.0:
            return state, "lazy_idling"
        elif now - state["last_rep_time"] > 3.0:
            return state, "idling"

    return state, "good_form"

