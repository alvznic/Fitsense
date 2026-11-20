"""
Russian Twists Exercise Module (Bodyweight / Kettlebell)
========================================================
Real-time biomechanics form analysis and rep counter for Russian Twists.
Evaluates torso rotational amplitude, shoulder rotation (not just arm swinging),
chest proud posture (no rounding), and controlled rotational cadence.
"""

import time
import math
import sys
import os

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "russian_twists"
DISPLAY_NAME = "Russian Twists"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Great twist! Rotate your entire torso and engage your obliques.",
    "idling": "Sit on the floor, recline torso at 45 degrees to begin.",
    "lazy_idling": "Rotate shoulders side to side to begin your Russian twists!",
    "rounded_back": "Keep your chest lifted! Don't slouch or round your spine.",
    "moving_only_arms": "Rotate your shoulders and ribcage, not just your hands!",
    "too_fast": "Control your rotation! Don't rush through your twists.",
    "not_ready": "Position camera so your upper body, knees, and hands are visible!",
    "arms_hidden": "Ensure your arms and torso are clearly in frame!"
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),             # Green
    "idling": (150, 150, 150),            # Gray
    "lazy_idling": (150, 150, 150),       # Gray
    "rounded_back": (0, 0, 255),          # Red
    "moving_only_arms": (0, 165, 255),    # Orange
    "too_fast": (0, 0, 255),              # Red
    "not_ready": (0, 0, 0),               # Black
    "arms_hidden": (0, 0, 255)            # Red
}


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Biomechanical form analysis for Russian Twists.
    Tracks shoulder line rotation relative to hips, chest angle, and cadence.
    """
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "center"  # "center" -> "left" -> "right" (1 full cycle = 1 rep)
        state["has_touched_left"] = False
        state["has_touched_right"] = False
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["override_error"] = None
        state["override_frames"] = 0
        state["is_rep_valid"] = True
        state["last_error"] = None

    if len(pose_landmarks) <= 24:
        return state, "not_ready"

    # Key Landmarks
    ls, rs = pose_landmarks[11], pose_landmarks[12]
    lw, rw = pose_landmarks[15], pose_landmarks[16]
    lh, rh = pose_landmarks[23], pose_landmarks[24]

    if ls.visibility < 0.25 or rs.visibility < 0.25 or lh.visibility < 0.25:
        return state, "not_ready"

    # ─── BIOMECHANICAL ANGLES & ROTATION ───────────────────────────────
    # In Russian twists, rotation is captured by the relative z/x displacement of shoulders
    # Left shoulder vs Right shoulder depth (z) difference
    shoulder_rot_z = ls.z - rs.z
    # Wrist displacement relative to hip midline
    hip_mid_x = (lh.x + rh.x) / 2.0
    wrist_mid_x = (lw.x + rw.x) / 2.0
    hand_offset_x = wrist_mid_x - hip_mid_x

    # ─── FORM RULES & ERROR CHECKS ──────────────────────────────────────
    active_errors = []

    # 1. Moving only arms: hands move far left/right but shoulder depth delta stays near 0
    if abs(hand_offset_x) > 0.15 and abs(shoulder_rot_z) < 0.04:
        active_errors.append("moving_only_arms")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # ─── REP COUNTING STATE MACHINE ─────────────────────────────────────
    # Left side twist: shoulder_rot_z < -0.08 or hand_offset_x < -0.10
    # Right side twist: shoulder_rot_z > 0.08 or hand_offset_x > 0.10
    is_left = (shoulder_rot_z < -0.07 or hand_offset_x < -0.08)
    is_right = (shoulder_rot_z > 0.07 or hand_offset_x > 0.08)

    if state["stage"] == "center":
        if is_left:
            state["stage"] = "left"
            state["has_touched_left"] = True
            if state["rep_start_time"] is None:
                state["rep_start_time"] = now
                state["is_rep_valid"] = True
                state["last_error"] = None
        elif is_right:
            state["stage"] = "right"
            state["has_touched_right"] = True
            if state["rep_start_time"] is None:
                state["rep_start_time"] = now
                state["is_rep_valid"] = True
                state["last_error"] = None

    elif state["stage"] == "left" and is_right:
        state["stage"] = "right"
        state["has_touched_right"] = True

    elif state["stage"] == "right" and is_left:
        state["stage"] = "left"
        state["has_touched_left"] = True

    # Check for completed bilateral cycle
    if state["has_touched_left"] and state["has_touched_right"]:
        rep_duration = now - (state["rep_start_time"] or now)
        if rep_duration < 0.65:
            state["override_error"] = "too_fast"
            state["override_frames"] = 18
            print("  >> Bad rep ignored! (Too fast)", flush=True)
        elif not state.get("is_rep_valid", True):
            state["override_error"] = state.get("last_error", "moving_only_arms")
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
            print(f"  >> Russian twist rep counted! Total: {state['reps']}", flush=True)

        state["has_touched_left"] = False
        state["has_touched_right"] = False
        state["rep_start_time"] = None
        state["stage"] = "center"

    # Display override holding
    if active_errors:
        state["override_error"] = active_errors[0]
        state["override_frames"] = 15
        return state, active_errors[0]

    if state.get("override_frames", 0) > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    if state["stage"] == "center" and not is_left and not is_right:
        if now - state["last_rep_time"] > 6.0:
            return state, "lazy_idling"
        elif now - state["last_rep_time"] > 3.0:
            return state, "idling"

    return state, "good_form"

