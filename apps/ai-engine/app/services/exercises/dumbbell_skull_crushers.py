"""
Skull Crushers Exercise Module (Lying Triceps Extensions)
=========================================================
Real-time biomechanics form analysis and rep counter for Skull Crushers.
Evaluates elbow lock, upper arm stability (no forward/backward shoulder drift),
elbow flare, full tricep extension, and controlled cadence.
"""

import time
import math
import sys
import os

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "dumbbell_skull_crushers"
DISPLAY_NAME = "Skull Crushers"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Great skull crusher! Lock your triceps at the top.",
    "idling": "Lie back, extend arms straight up over your chest to begin.",
    "lazy_idling": "Lower the weight toward your forehead to start your reps!",
    "elbows_drifting": "Lock your upper arms in place! Don't let elbows drift.",
    "elbows_flaring": "Keep your elbows narrow! Avoid flaring them outward.",
    "incomplete_extension": "Extend your arms all the way up for full tricep lockout!",
    "incomplete_descent": "Lower the weight with control to at least a 90 degree elbow bend!",
    "too_fast": "Control the descent! Protect your joints and forehead.",
    "not_ready": "Position camera to capture your bench/mat and upper body clearly!",
    "arms_hidden": "Step back so both arms and elbows are fully in frame!"
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),             # Green
    "idling": (150, 150, 150),            # Gray
    "lazy_idling": (150, 150, 150),       # Gray
    "elbows_drifting": (0, 165, 255),     # Orange
    "elbows_flaring": (0, 165, 255),      # Orange
    "incomplete_extension": (0, 255, 255),# Yellow
    "incomplete_descent": (0, 255, 255),  # Yellow
    "too_fast": (0, 0, 255),              # Red
    "not_ready": (0, 0, 0),               # Black
    "arms_hidden": (0, 0, 255)            # Red
}


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Biomechanical form analysis for Skull Crushers.
    Tracks elbow flexion/extension, upper arm angle stability, and cadence.
    """
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "idle"  # "idle" -> "extended" -> "lowering" -> "pressing"
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["min_elbow_angle"] = 180.0
        state["max_elbow_angle"] = 0.0
        state["baseline_humerus_angle"] = None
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

    # Pick clearer side
    if left_vis >= right_vis:
        shoulder, elbow, wrist, hip = ls, le, lw, lh
    else:
        shoulder, elbow, wrist, hip = rs, re, rw, rh

    if shoulder.visibility < 0.25 or elbow.visibility < 0.25:
        return state, "not_ready"

    # ─── BIOMECHANICAL ANGLES ──────────────────────────────────────────
    # Elbow angle: Shoulder -> Elbow -> Wrist (180° = locked overhead, ~60-80° = forehead/bottom)
    elbow_angle = calculate_angle(shoulder, elbow, wrist)
    elbow_angle_3d = calculate_angle_3d(shoulder, elbow, wrist)
    effective_elbow = min(elbow_angle, elbow_angle_3d)

    # Upper arm (humerus) angle relative to torso line (Hip -> Shoulder -> Elbow)
    humerus_angle = calculate_angle(hip, shoulder, elbow)

    if state["baseline_humerus_angle"] is None and effective_elbow > 135.0:
        state["baseline_humerus_angle"] = humerus_angle

    # ─── FORM RULES & ERROR CHECKS ──────────────────────────────────────
    active_errors = []

    # 1. Elbows drifting (upper arms swaying forward or backward)
    if state["baseline_humerus_angle"] is not None:
        if abs(humerus_angle - state["baseline_humerus_angle"]) > 28.0:
            active_errors.append("elbows_drifting")

    # 2. Elbows flaring excessively wide (front / overhead view)
    shoulder_w = calculate_distance(ls, rs)
    elbow_w = calculate_distance(le, re)
    if shoulder_w > 0.08 and elbow_w > shoulder_w * 1.70:
        active_errors.append("elbows_flaring")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # ─── REP COUNTING STATE MACHINE ─────────────────────────────────────
    # Top Lockout: Elbows straight (> 145°)
    # Bottom: Lowered toward forehead/crown (Elbows bent < 85°)
    if state["stage"] in ("idle", "extended"):
        if effective_elbow > 140.0:
            state["stage"] = "extended"
            state["is_rep_valid"] = True
            state["last_error"] = None

        # Descent begins
        if effective_elbow < 120.0 and state["stage"] == "extended":
            state["stage"] = "lowering"
            state["rep_start_time"] = now
            state["min_elbow_angle"] = effective_elbow
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "lowering":
        state["min_elbow_angle"] = min(state["min_elbow_angle"], effective_elbow)

        # Deep stretch achieved (< 85°)
        if state["min_elbow_angle"] <= 85.0 and effective_elbow > 105.0:
            state["stage"] = "pressing"

    elif state["stage"] == "pressing":
        # Returning to top lockout
        if effective_elbow >= 145.0:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.60:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["min_elbow_angle"] > 95.0:
                state["override_error"] = "incomplete_descent"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Incomplete descent)", flush=True)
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
                print(f"  >> Skull crusher rep counted! Total: {state['reps']}", flush=True)

            state["stage"] = "extended"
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

    if state["stage"] == "idle" and effective_elbow > 140.0:
        if now - state["last_rep_time"] > 6.0:
            return state, "lazy_idling"
        elif now - state["last_rep_time"] > 3.0:
            return state, "idling"

    return state, "good_form"

