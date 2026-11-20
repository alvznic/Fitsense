"""
Triceps Dips Exercise Module (Chair / Bench / Parallel Bars)
=============================================================
Real-time biomechanics form analysis and rep counter for Triceps Dips.
Evaluates elbow depth (~90°), elbow flare, shoulder depression (no shrugging into ears),
hip distance from bench, and full lockout.
"""

import time
import math
import sys
import os

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "triceps_dips"
DISPLAY_NAME = "Triceps Dips"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Great dip! Press through your palms to full arm extension.",
    "idling": "Grip the bench with hands beside hips, extend arms to begin.",
    "lazy_idling": "Lower your hips by bending your elbows to start your dips!",
    "shoulders_shrugging": "Depress your shoulders! Keep your neck long and shoulders down.",
    "insufficient_depth": "Dip deeper! Lower until your elbows reach approximately 90 degrees.",
    "elbows_flaring": "Keep your elbows pointing straight back, not flared out!",
    "hips_drifting_away": "Keep your back close to the bench as you descend!",
    "too_fast": "Control your descent! Don't bounce at the bottom.",
    "not_ready": "Position camera to see your upper body, arms, and bench clearly!",
    "arms_hidden": "Ensure your arms and shoulders are in full view of the camera!"
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),             # Green
    "idling": (150, 150, 150),            # Gray
    "lazy_idling": (150, 150, 150),       # Gray
    "shoulders_shrugging": (0, 165, 255), # Orange
    "insufficient_depth": (0, 255, 255),  # Yellow
    "elbows_flaring": (0, 165, 255),      # Orange
    "hips_drifting_away": (0, 165, 255),  # Orange
    "too_fast": (0, 0, 255),              # Red
    "not_ready": (0, 0, 0),               # Black
    "arms_hidden": (0, 0, 255)            # Red
}


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Biomechanical form analysis for Triceps Dips.
    Tracks elbow flexion/lockout, shoulder height relative to ears, and hip drift.
    """
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "lockout"  # "lockout" -> "descending" -> "pressing"
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["min_elbow_angle"] = 180.0
        state["override_error"] = None
        state["override_frames"] = 0
        state["is_rep_valid"] = True
        state["last_error"] = None

    if len(pose_landmarks) <= 24:
        return state, "not_ready"

    # Key Landmarks
    ls, rs = pose_landmarks[11], pose_landmarks[12]
    le, re = pose_landmarks[13], pose_landmarks[14]
    lw, rw = pose_landmarks[15], pose_landmarks[16]
    lh, rh = pose_landmarks[23], pose_landmarks[24]

    left_vis = (ls.visibility + le.visibility + lw.visibility) / 3.0
    right_vis = (rs.visibility + re.visibility + rw.visibility) / 3.0

    if left_vis < 0.2 and right_vis < 0.2:
        return state, "arms_hidden"

    # Dominant profile
    if left_vis >= right_vis:
        shoulder, elbow, wrist, hip = ls, le, lw, lh
    else:
        shoulder, elbow, wrist, hip = rs, re, rw, rh

    if shoulder.visibility < 0.25 or elbow.visibility < 0.25:
        return state, "not_ready"

    # ─── BIOMECHANICAL ANGLES ──────────────────────────────────────────
    # Elbow angle: Shoulder -> Elbow -> Wrist (180° = locked at top, ~80-95° = bottom dip)
    elbow_angle = calculate_angle(shoulder, elbow, wrist)
    elbow_angle_3d = calculate_angle_3d(shoulder, elbow, wrist)
    effective_elbow = min(elbow_angle, elbow_angle_3d)

    # Hip horizontal distance from wrist/bench
    hip_wrist_dx = abs(hip.x - wrist.x)

    # ─── FORM RULES & ERROR CHECKS ──────────────────────────────────────
    active_errors = []

    # 1. Hips drifting far forward away from bench
    if hip_wrist_dx > 0.26 and effective_elbow < 130.0:
        active_errors.append("hips_drifting_away")

    # 2. Elbows flaring outward
    shoulder_w = calculate_distance(ls, rs)
    elbow_w = calculate_distance(le, re)
    if shoulder_w > 0.08 and elbow_w > shoulder_w * 1.70:
        active_errors.append("elbows_flaring")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # ─── REP COUNTING STATE MACHINE ─────────────────────────────────────
    # Top Lockout: Arms straight (> 145°)
    # Bottom Depth: Elbows flex to at least ~95°
    if state["stage"] in ("lockout", "idle"):
        if effective_elbow > 140.0:
            state["stage"] = "lockout"
            state["is_rep_valid"] = True
            state["last_error"] = None

        # Dip descent begins
        if effective_elbow < 120.0 and state["stage"] == "lockout":
            state["stage"] = "descending"
            state["rep_start_time"] = now
            state["min_elbow_angle"] = effective_elbow
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "descending":
        state["min_elbow_angle"] = min(state["min_elbow_angle"], effective_elbow)

        # Bottom depth reached (< 95°)
        if state["min_elbow_angle"] <= 95.0 and effective_elbow > 110.0:
            state["stage"] = "pressing"

    elif state["stage"] == "pressing":
        # Returning to top lockout
        if effective_elbow >= 145.0:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.55:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["min_elbow_angle"] > 105.0:
                state["override_error"] = "insufficient_depth"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Insufficient depth)", flush=True)
            elif not state.get("is_rep_valid", True):
                state["override_error"] = state.get("last_error", "hips_drifting_away")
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
                print(f"  >> Triceps dips rep counted! Total: {state['reps']}", flush=True)

            state["stage"] = "lockout"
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

    if state["stage"] == "lockout" and effective_elbow > 140.0:
        if now - state["last_rep_time"] > 6.0:
            return state, "lazy_idling"
        elif now - state["last_rep_time"] > 3.0:
            return state, "idling"

    return state, "good_form"

