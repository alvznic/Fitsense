"""
Push Up Exercise Module (Bodyweight)
====================================
Real-time biomechanics form analysis and rep counter for Push Ups.
Evaluates chest depth (~90° elbow bend), full plank spinal alignment (no sagging/piking),
elbow tuck (~45° angle, no flaring), and full arm lockout at top.
"""

import time
import math
import sys
import os

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "push_ups"
DISPLAY_NAME = "Push Ups"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Great push up! Push through your palms and maintain a rigid plank.",
    "idling": "Set up in a solid high plank position to begin your push ups.",
    "lazy_idling": "Lower your chest to the floor to begin your reps!",
    "hips_sagging": "Engage your core and glutes! Don't let your hips sag toward the floor.",
    "hips_piked": "Keep your body in a straight line! Lower your hips out of the pike.",
    "elbows_flaring": "Tuck your elbows to a 45-degree angle! Protect your shoulders.",
    "incomplete_depth": "Lower deeper! Lower until your chest is close to the ground.",
    "incomplete_extension": "Push all the way up to full arm extension!",
    "too_fast": "Control your tempo! Lower smoothly without bouncing off the floor.",
    "not_ready": "Step back so your full plank from head to feet is clearly visible!",
    "arms_hidden": "Ensure your arms and shoulders are in full view of the camera!"
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),             # Green
    "idling": (150, 150, 150),            # Gray
    "lazy_idling": (150, 150, 150),       # Gray
    "hips_sagging": (0, 0, 255),          # Red
    "hips_piked": (0, 165, 255),          # Orange
    "elbows_flaring": (0, 165, 255),      # Orange
    "incomplete_depth": (0, 255, 255),    # Yellow
    "incomplete_extension": (0, 255, 255),# Yellow
    "too_fast": (0, 0, 255),              # Red
    "not_ready": (0, 0, 0),               # Black
    "arms_hidden": (0, 0, 255)            # Red
}


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Biomechanical form analysis for Push Ups.
    Tracks elbow flexion/extension, shoulder-hip-ankle line (plank integrity),
    and elbow flare.
    """
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "plank"  # "plank" -> "lowering" -> "pressing"
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["min_elbow_angle"] = 180.0
        state["override_error"] = None
        state["override_frames"] = 0
        state["is_rep_valid"] = True
        state["last_error"] = None

    if len(pose_landmarks) <= 28:
        return state, "not_ready"

    # Key Landmarks
    ls, rs = pose_landmarks[11], pose_landmarks[12]
    le, re = pose_landmarks[13], pose_landmarks[14]
    lw, rw = pose_landmarks[15], pose_landmarks[16]
    lh, rh = pose_landmarks[23], pose_landmarks[24]
    la, ra = pose_landmarks[27], pose_landmarks[28]

    left_vis = (ls.visibility + le.visibility + lw.visibility) / 3.0
    right_vis = (rs.visibility + re.visibility + rw.visibility) / 3.0

    if left_vis < 0.2 and right_vis < 0.2:
        return state, "arms_hidden"

    # Dominant side facing camera
    if left_vis >= right_vis:
        shoulder, elbow, wrist, hip, ankle = ls, le, lw, lh, la
    else:
        shoulder, elbow, wrist, hip, ankle = rs, re, rw, rh, ra

    if shoulder.visibility < 0.25 or hip.visibility < 0.25:
        return state, "not_ready"

    # ─── BIOMECHANICAL ANGLES ──────────────────────────────────────────
    # Elbow angle: Shoulder -> Elbow -> Wrist (180° = straight arm plank, ~70-90° = chest at bottom)
    elbow_angle = calculate_angle(shoulder, elbow, wrist)
    elbow_angle_3d = calculate_angle_3d(shoulder, elbow, wrist)
    effective_elbow = min(elbow_angle, elbow_angle_3d)

    # Plank spine alignment: Shoulder -> Hip -> Ankle (180° = perfect straight plank)
    plank_angle = calculate_angle(shoulder, hip, ankle)

    # ─── FORM RULES & ERROR CHECKS ──────────────────────────────────────
    active_errors = []

    # 1. Hips sagging downward (concave lumbar spine, hip drops below shoulder-ankle line)
    # In camera coordinates, larger y is lower down. If hip.y > shoulder-ankle line
    if ankle.visibility > 0.25:
        line_mid_y = (shoulder.y + ankle.y) / 2.0
        if hip.y > line_mid_y + 0.08 and effective_elbow < 135.0:
            active_errors.append("hips_sagging")
        elif hip.y < line_mid_y - 0.12 and effective_elbow < 135.0:
            active_errors.append("hips_piked")

    # 2. Elbows flaring excessively wide (front / overhead angle)
    shoulder_w = calculate_distance(ls, rs)
    elbow_w = calculate_distance(le, re)
    if shoulder_w > 0.08 and elbow_w > shoulder_w * 1.85:
        active_errors.append("elbows_flaring")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # ─── REP COUNTING STATE MACHINE ─────────────────────────────────────
    # Top Lockout: Arms straight in plank (> 145°)
    # Bottom Depth: Chest lowers until elbow flexes to at least ~95°
    if state["stage"] in ("plank", "idle"):
        if effective_elbow > 140.0:
            state["stage"] = "plank"
            state["is_rep_valid"] = True
            state["last_error"] = None

        # Push up descent begins
        if effective_elbow < 120.0 and state["stage"] == "plank":
            state["stage"] = "lowering"
            state["rep_start_time"] = now
            state["min_elbow_angle"] = effective_elbow
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "lowering":
        state["min_elbow_angle"] = min(state["min_elbow_angle"], effective_elbow)

        # Bottom depth reached (< 95°)
        if state["min_elbow_angle"] <= 95.0 and effective_elbow > 110.0:
            state["stage"] = "pressing"

    elif state["stage"] == "pressing":
        # Returning to top plank lockout
        if effective_elbow >= 145.0:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.55:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["min_elbow_angle"] > 105.0:
                state["override_error"] = "incomplete_depth"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Incomplete depth)", flush=True)
            elif not state.get("is_rep_valid", True):
                state["override_error"] = state.get("last_error", "hips_sagging")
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
                print(f"  >> Push up rep counted! Total: {state['reps']}", flush=True)

            state["stage"] = "plank"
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

    if state["stage"] == "plank" and effective_elbow > 140.0:
        if now - state["last_rep_time"] > 6.0:
            return state, "lazy_idling"
        elif now - state["last_rep_time"] > 3.0:
            return state, "idling"

    return state, "good_form"

