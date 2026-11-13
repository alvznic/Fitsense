"""
Bulgarian Split Squat Exercise Module (Bodyweight / Kettlebell / Dumbbell)
==========================================================================
Real-time biomechanics form analysis and rep counter for Bulgarian Split Squats.
Evaluates single-leg depth (front thigh parallel to floor, knee ~90°),
knee-over-toe alignment, spinal posture, and full standing lockout.
"""

import time
import math
import sys
import os

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "bulgarian_split_squats"
DISPLAY_NAME = "Bulgarian Split Squats"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Great split squat! Drive through your front heel and stand tall.",
    "idling": "Elevate rear foot on bench and stand tall to begin.",
    "lazy_idling": "Lower your hips down to start your split squats!",
    "knee_caving": "Push your front knee out! Keep it aligned with your toes.",
    "not_low_enough": "Descend deeper! Lower until your front thigh is parallel to the ground.",
    "chest_collapsing": "Keep your chest proud and spine neutral! Avoid slouching forward.",
    "too_fast": "Control your descent! Lower smoothly on your front leg.",
    "not_ready": "Step back so your full body from head to feet is clearly visible!",
    "legs_hidden": "Ensure your front knee and both feet are visible in frame!"
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),             # Green
    "idling": (150, 150, 150),            # Gray
    "lazy_idling": (150, 150, 150),       # Gray
    "knee_caving": (0, 165, 255),         # Orange
    "not_low_enough": (0, 255, 255),      # Yellow
    "chest_collapsing": (0, 165, 255),    # Orange
    "too_fast": (0, 0, 255),              # Red
    "not_ready": (0, 0, 0),               # Black
    "legs_hidden": (0, 0, 255)            # Red
}


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Biomechanical form analysis for Bulgarian Split Squats.
    Tracks front working knee angle, depth, torso posture, and cadence.
    """
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["stage"] = "standing"  # "standing" -> "descending" -> "ascending"
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["min_front_knee"] = 180.0
        state["override_error"] = None
        state["override_frames"] = 0

    if len(pose_landmarks) <= 28:
        return state, "not_ready"

    # Key Landmarks
    ls, rs = pose_landmarks[11], pose_landmarks[12]
    lh, rh = pose_landmarks[23], pose_landmarks[24]
    lk, rk = pose_landmarks[25], pose_landmarks[26]
    la, ra = pose_landmarks[27], pose_landmarks[28]

    if lk.visibility < 0.25 and rk.visibility < 0.25:
        return state, "legs_hidden"
    if lh.visibility < 0.25 or rh.visibility < 0.25:
        return state, "not_ready"

    # ─── BIOMECHANICAL ANGLES ──────────────────────────────────────────
    l_knee_angle = calculate_angle(lh, lk, la)
    r_knee_angle = calculate_angle(rh, rk, ra)
    l_knee_3d = calculate_angle_3d(lh, lk, la)
    r_knee_3d = calculate_angle_3d(rh, rk, ra)

    effective_l_knee = min(l_knee_angle, l_knee_3d)
    effective_r_knee = min(r_knee_angle, r_knee_3d)

    # Front working leg vs back elevated leg
    # Front foot is lower in frame (larger y) and front knee flexes during the rep
    if la.y > ra.y:
        front_knee = effective_l_knee
        front_k_pt, front_a_pt, front_h_pt = lk, la, lh
    else:
        front_knee = effective_r_knee
        front_k_pt, front_a_pt, front_h_pt = rk, ra, rh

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

    # 1. Torso slouching / collapsing excessively forward (> 28°)
    if torso_lean_deg > 28.0 and front_knee < 125.0:
        active_errors.append("chest_collapsing")

    # 2. Knee caving inward
    hip_ankle_mid_x = (front_h_pt.x + front_a_pt.x) / 2.0
    if abs(front_k_pt.x - hip_ankle_mid_x) > 0.08 and front_knee < 120.0:
        active_errors.append("knee_caving")

    # ─── REP COUNTING STATE MACHINE ─────────────────────────────────────
    # Standing Top Lockout: Front knee extended (> 150°)
    # Bottom Depth: Front knee flexes to at least ~100° (parallel thigh)
    if state["stage"] in ("standing", "idle"):
        if front_knee > 150.0:
            state["stage"] = "standing"

        # Descent begins
        if front_knee < 130.0 and state["stage"] == "standing":
            state["stage"] = "descending"
            state["rep_start_time"] = now
            state["min_front_knee"] = front_knee

    elif state["stage"] == "descending":
        state["min_front_knee"] = min(state["min_front_knee"], front_knee)

        # Bottom depth achieved (< 100°)
        if state["min_front_knee"] <= 100.0 and front_knee > 115.0:
            state["stage"] = "ascending"

    elif state["stage"] == "ascending":
        # Returning to standing lockout
        if front_knee >= 150.0:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.65:
                state["override_error"] = "too_fast"
                state["override_frames"] = 25
            elif state["min_front_knee"] > 108.0:
                state["override_error"] = "not_low_enough"
                state["override_frames"] = 25
            else:
                state["reps"] += 1
                state["last_rep_time"] = now

            state["stage"] = "standing"
            state["min_front_knee"] = 180.0

    # Display override holding
    if active_errors:
        state["override_error"] = active_errors[0]
        state["override_frames"] = 18

    if state["override_frames"] > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    if state["stage"] == "standing" and front_knee > 150.0:
        if now - state["last_rep_time"] > 3.5:
            return state, "idling"

    return state, "good_form"

