"""
Bench Press Exercise Module (Barbell / Dumbbell)
=================================================
Real-time biomechanics form analysis and rep counter for Bench Press.
Evaluates chest depth (~90° elbow bend), elbow flare angle (tucked ~45-75° vs flared 90°),
full top lockout, and controlled eccentric tempo.
"""

import time
import math
import sys
import os

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "barbell_bench_press"
DISPLAY_NAME = "Bench Press"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Great bench press! Drive through your chest to full arm lockout.",
    "idling": "Lie back on the bench and extend arms straight up to begin.",
    "lazy_idling": "Lower the bar to your chest to begin your bench press!",
    "elbows_flaring": "Tuck your elbows to a 45 to 75 degree angle! Protect your shoulders.",
    "incomplete_depth": "Lower the weight all the way down until it touches your chest!",
    "incomplete_lockout": "Press all the way up to full arm extension!",
    "too_fast": "Control your descent! Don't bounce the weight off your chest.",
    "not_ready": "Position camera to see the bench, your torso, and arms clearly!",
    "arms_hidden": "Ensure your arms and shoulders are in full view of the camera!"
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),             # Green
    "idling": (150, 150, 150),            # Gray
    "lazy_idling": (150, 150, 150),       # Gray
    "elbows_flaring": (0, 165, 255),      # Orange
    "incomplete_depth": (0, 255, 255),    # Yellow
    "incomplete_lockout": (0, 255, 255),  # Yellow
    "too_fast": (0, 0, 255),              # Red
    "not_ready": (0, 0, 0),               # Black
    "arms_hidden": (0, 0, 255)            # Red
}


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Biomechanical form analysis for Bench Press.
    Tracks elbow flexion/lockout, elbow flare angle relative to torso, and tempo.
    """
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "lockout"  # "lockout" -> "lowering" -> "pressing"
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

    # Profile side
    if left_vis >= right_vis:
        shoulder, elbow, wrist, hip = ls, le, lw, lh
    else:
        shoulder, elbow, wrist, hip = rs, re, rw, rh

    if shoulder.visibility < 0.25 or elbow.visibility < 0.25:
        return state, "not_ready"

    # ─── BIOMECHANICAL ANGLES ──────────────────────────────────────────
    # Elbow angle: Shoulder -> Elbow -> Wrist (180° = locked overhead, ~70-90° = at chest)
    elbow_angle = calculate_angle(shoulder, elbow, wrist)
    elbow_angle_3d = calculate_angle_3d(shoulder, elbow, wrist)
    effective_elbow = min(elbow_angle, elbow_angle_3d)

    # ─── FORM RULES & ERROR CHECKS ──────────────────────────────────────
    active_errors = []

    # 1. Elbows flaring excessively wide (perpendicular to torso)
    shoulder_w = calculate_distance(ls, rs)
    elbow_w = calculate_distance(le, re)
    if shoulder_w > 0.08 and elbow_w > shoulder_w * 1.85:
        active_errors.append("elbows_flaring")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # ─── REP COUNTING STATE MACHINE ─────────────────────────────────────
    # Top Lockout: Arms straight (> 145°)
    # Bottom Depth: Lowered to chest (Elbows bent < 90°)
    if state["stage"] in ("lockout", "idle"):
        if effective_elbow > 140.0:
            state["stage"] = "lockout"
            state["is_rep_valid"] = True
            state["last_error"] = None

        # Bench descent begins
        if effective_elbow < 120.0 and state["stage"] == "lockout":
            state["stage"] = "lowering"
            state["rep_start_time"] = now
            state["min_elbow_angle"] = effective_elbow
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "lowering":
        state["min_elbow_angle"] = min(state["min_elbow_angle"], effective_elbow)

        # Bottom chest touch reached (< 90°)
        if state["min_elbow_angle"] <= 90.0 and effective_elbow > 105.0:
            state["stage"] = "pressing"

    elif state["stage"] == "pressing":
        # Returning to top lockout
        if effective_elbow >= 145.0:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.55:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["min_elbow_angle"] > 100.0:
                state["override_error"] = "incomplete_depth"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Incomplete depth)", flush=True)
            elif not state.get("is_rep_valid", True):
                state["override_error"] = state.get("last_error", "elbows_flaring")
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
                print(f"  >> Bench press rep counted! Total: {state['reps']}", flush=True)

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

