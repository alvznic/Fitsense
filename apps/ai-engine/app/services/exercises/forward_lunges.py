"""
Lunges Exercise Module (Forward / Reverse / Walking / Dumbbell / Kettlebell)
============================================================================
Real-time biomechanics form analysis and rep counter for Lunges.
Evaluates front knee depth (~90°), knee-over-toe alignment (no knee caving),
torso upright posture, and full standing lockout.
"""

import time
import math
import sys
import os

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "forward_lunges"
DISPLAY_NAME = "Lunges"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Great lunge! Push through your front heel and stand tall.",
    "idling": "Stand tall with feet hip-width apart to begin your lunges.",
    "lazy_idling": "Take a controlled stride forward and drop your hips to begin!",
    "knee_caving": "Push your front knee out! Keep it tracked over your toes.",
    "not_low_enough": "Lunge deeper! Drop your back knee down close to the floor.",
    "torso_leaning": "Keep your chest proud and torso upright!",
    "knee_past_toes": "Take a longer stride! Avoid jamming your knee past your toes.",
    "too_fast": "Control your descent! Step and lower smoothly.",
    "not_ready": "Step back so your full body from head to feet is clearly visible!",
    "legs_hidden": "Step back so your knees and feet are in full view!"
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),             # Green
    "idling": (150, 150, 150),            # Gray
    "lazy_idling": (150, 150, 150),       # Gray
    "knee_caving": (0, 165, 255),         # Orange
    "not_low_enough": (0, 255, 255),      # Yellow
    "torso_leaning": (0, 165, 255),       # Orange
    "knee_past_toes": (0, 165, 255),      # Orange
    "too_fast": (0, 0, 255),              # Red
    "not_ready": (0, 0, 0),               # Black
    "legs_hidden": (0, 0, 255)            # Red
}


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Biomechanical form analysis for Lunges.
    Tracks knee angles of both legs, hip drop, torso lean, and knee tracking.
    """
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "standing"  # "standing" -> "descending" -> "bottom" -> "ascending"
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["min_front_knee"] = 180.0
        state["override_error"] = None
        state["override_frames"] = 0
        state["is_rep_valid"] = True
        state["last_error"] = None

    if len(pose_landmarks) <= 28:
        return state, "not_ready"

    # Key Landmarks
    ls, rs = pose_landmarks[11], pose_landmarks[12]
    lh, rh = pose_landmarks[23], pose_landmarks[24]
    lk, rk = pose_landmarks[25], pose_landmarks[26]
    la, ra = pose_landmarks[27], pose_landmarks[28]

    # Guard: knees and hips must be visible
    if lk.visibility < 0.25 and rk.visibility < 0.25:
        return state, "legs_hidden"
    if lh.visibility < 0.25 or rh.visibility < 0.25:
        return state, "not_ready"

    # ─── BIOMECHANICAL ANGLES ──────────────────────────────────────────
    # Left & Right knee angles: Hip -> Knee -> Ankle
    l_knee_angle = calculate_angle(lh, lk, la)
    r_knee_angle = calculate_angle(rh, rk, ra)
    l_knee_3d = calculate_angle_3d(lh, lk, la)
    r_knee_3d = calculate_angle_3d(rh, rk, ra)

    effective_l_knee = min(l_knee_angle, l_knee_3d)
    effective_r_knee = min(r_knee_angle, r_knee_3d)

    # In a lunge, the working/front knee bends deeper
    if effective_l_knee < effective_r_knee:
        front_knee = effective_l_knee
        front_k_pt, front_a_pt, front_h_pt = lk, la, lh
        back_knee = effective_r_knee
    else:
        front_knee = effective_r_knee
        front_k_pt, front_a_pt, front_h_pt = rk, ra, rh
        back_knee = effective_l_knee

    # Torso lean angle relative to vertical
    torso_mid_shoulder_x = (ls.x + rs.x) / 2.0
    torso_mid_shoulder_y = (ls.y + rs.y) / 2.0
    torso_mid_hip_x = (lh.x + rh.x) / 2.0
    torso_mid_hip_y = (lh.y + rh.y) / 2.0

    torso_dx = abs(torso_mid_shoulder_x - torso_mid_hip_x)
    torso_dy = abs(torso_mid_hip_y - torso_mid_shoulder_y)
    torso_lean_deg = math.degrees(math.atan2(torso_dx, max(0.01, torso_dy)))

    # ─── FORM RULES & ERROR CHECKS ──────────────────────────────────────
    active_errors = []

    # 1. Torso leaning excessively forward (> 26°)
    if torso_lean_deg > 26.0 and front_knee < 125.0:
        active_errors.append("torso_leaning")

    # 2. Knee caving inward (front view check: knee x deviates significantly inward relative to ankle and hip)
    # If front knee deviates inside hip-ankle line
    hip_ankle_mid_x = (front_h_pt.x + front_a_pt.x) / 2.0
    if abs(front_k_pt.x - hip_ankle_mid_x) > 0.08 and front_knee < 120.0:
        active_errors.append("knee_caving")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # ─── REP COUNTING STATE MACHINE ─────────────────────────────────────
    # Standing Top Lockout: Both knees straight (> 155°)
    # Bottom Depth: Front knee flexes to at least ~105° (target ~90°)
    if state["stage"] in ("standing", "idle"):
        if effective_l_knee > 155.0 and effective_r_knee > 155.0:
            state["stage"] = "standing"
            state["is_rep_valid"] = True
            state["last_error"] = None

        # Lunge descent begins
        if front_knee < 130.0 and state["stage"] == "standing":
            state["stage"] = "descending"
            state["rep_start_time"] = now
            state["min_front_knee"] = front_knee
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "descending":
        state["min_front_knee"] = min(state["min_front_knee"], front_knee)

        # Depth achieved (< 105°)
        if state["min_front_knee"] <= 105.0 and front_knee > 115.0:
            state["stage"] = "ascending"

    elif state["stage"] == "ascending":
        # Returning to standing lockout
        if effective_l_knee >= 155.0 and effective_r_knee >= 155.0:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.65:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["min_front_knee"] > 112.0:
                state["override_error"] = "not_low_enough"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Not low enough)", flush=True)
            elif not state.get("is_rep_valid", True):
                state["override_error"] = state.get("last_error", "knee_caving")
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
                print(f"  >> Lunge rep counted! Total: {state['reps']}", flush=True)

            state["stage"] = "standing"
            state["min_front_knee"] = 180.0
            state["rep_start_time"] = None

    # Display override holding
    if active_errors:
        state["override_error"] = active_errors[0]
        state["override_frames"] = 15
        return state, active_errors[0]

    if state.get("override_frames", 0) > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    if state["stage"] == "standing" and effective_l_knee > 155.0 and effective_r_knee > 155.0:
        if now - state["last_rep_time"] > 6.0:
            return state, "lazy_idling"
        elif now - state["last_rep_time"] > 3.0:
            return state, "idling"

    return state, "good_form"

