"""
Barbell Deadlift Exercise Module
================================
Real-time biomechanics form analysis and rep counter for Barbell Deadlifts.
Evaluates hip hinge, knee extension, spine neutral alignment, and lockout.
Detects common errors: rounded back, premature knee lockout (hips rising too fast),
and lumbar hyperextension at top.
"""

import time
import math
import sys
import os

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "barbell_deadlift"
DISPLAY_NAME = "Barbell Deadlift"

# Voice Feedback Messages
FEEDBACK_MESSAGES = {
    "good_form": "Great deadlift! Drive through your heels and lock out.",
    "idling": "Stand over the bar with feet hip-width apart to begin.",
    "lazy_idling": "Grip the barbell and begin your deadlifts now!",
    "back_rounded": "Keep your back flat and chest proud! Avoid rounding your spine.",
    "knees_locking": "Drive your hips and knees together! Don't shoot your hips up early.",
    "hyperextending_back": "Stand tall at lockout! Avoid leaning backwards at the top.",
    "incomplete_rep": "Stand all the way up to full hip and knee lockout!",
    "too_fast": "Control the descent! Do not bounce or drop the barbell.",
    "not_ready": "Please step back so your full body from head to feet is visible!",
    "legs_hidden": "Step back so your knees and feet are clearly visible!"
}

# HUD Colors (BGR)
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),             # Green
    "idling": (150, 150, 150),            # Gray
    "lazy_idling": (150, 150, 150),       # Gray
    "back_rounded": (0, 0, 255),          # Red
    "knees_locking": (0, 165, 255),       # Orange
    "hyperextending_back": (0, 165, 255), # Orange
    "incomplete_rep": (0, 255, 255),      # Yellow
    "too_fast": (0, 0, 255),              # Red
    "not_ready": (0, 0, 0),               # Black
    "legs_hidden": (0, 0, 255)            # Red
}


class VirtualPoint:
    def __init__(self, x, y):
        self.x = x
        self.y = y


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Real-time biomechanics form analysis and rep counter for Barbell Deadlift.
    Tracks hip-hinge mechanics and knee angles.
    """
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "idle"
        state["last_rep_time"] = now
        state["override_error"] = None
        state["override_frames"] = 0
        state["min_hip_angle"] = 180.0
        state["min_knee_angle"] = 180.0
        state["rep_start_time"] = None
        state["idling_start"] = None

    final_prediction = "good_form"

    # Require minimum landmark count
    if len(pose_landmarks) <= 28:
        return state, "not_ready"

    # Key Landmarks
    ls, rs = pose_landmarks[11], pose_landmarks[12]
    lh, rh = pose_landmarks[23], pose_landmarks[24]
    lk, rk = pose_landmarks[25], pose_landmarks[26]
    la, ra = pose_landmarks[27], pose_landmarks[28]

    # Select the profile facing the camera with highest overall visibility
    left_vis = (lh.visibility + lk.visibility + la.visibility) / 3.0
    right_vis = (rh.visibility + rk.visibility + ra.visibility) / 3.0

    if left_vis >= right_vis:
        shoulder, hip, knee, ankle = ls, lh, lk, la
    else:
        shoulder, hip, knee, ankle = rs, rh, rk, ra

    # Guard: key joint visibility
    if hip.visibility < 0.25 or shoulder.visibility < 0.25:
        return state, "not_ready"
    if knee.visibility < 0.25 or ankle.visibility < 0.20 or knee.y > 0.95:
        return state, "legs_hidden"

    # Virtual ankle if right on frame boundary
    if ankle.y > 0.98:
        ankle_pt = VirtualPoint(knee.x, min(1.0, knee.y + max(0.2, (knee.y - hip.y) * 0.9)))
    else:
        ankle_pt = ankle

    # --- ANGLE MEASUREMENTS ---
    # Hip Angle: Shoulder -> Hip -> Knee (180° = fully upright, <120° = hinged down)
    hip_angle = calculate_angle(shoulder, hip, knee)

    # Knee Angle: Hip -> Knee -> Ankle (180° = straight leg, ~110-135° = bent for pull)
    knee_angle = calculate_angle(hip, knee, ankle_pt)

    # Torso Lean: Vertical reference from Hip to Shoulder
    torso_dx = shoulder.x - hip.x
    torso_dy = hip.y - shoulder.y
    torso_lean_angle = math.degrees(math.atan2(abs(torso_dx), max(0.01, torso_dy)))

    # --- DEADLIFT STATE MACHINE ---
    # 1. STANDING / LOCKOUT (Top of deadlift)
    is_locked_out = hip_angle > 162.0 and knee_angle > 160.0

    # 2. HINGED / BOTTOM (Setup or bar passing knees)
    is_hinged_down = hip_angle < 135.0 and knee_angle < 162.0

    if state["stage"] in ("idle", "up"):
        if is_hinged_down:
            state["stage"] = "down"
            state["min_hip_angle"] = hip_angle
            state["min_knee_angle"] = knee_angle
            state["rep_start_time"] = now
            state["idling_start"] = None
        elif is_locked_out:
            if state.get("idling_start") is None:
                state["idling_start"] = now
            elif now - state["idling_start"] > 3.0:
                final_prediction = "lazy_idling"
            else:
                final_prediction = "idling"

    elif state["stage"] == "down":
        state["min_hip_angle"] = min(state["min_hip_angle"], hip_angle)
        state["min_knee_angle"] = min(state["min_knee_angle"], knee_angle)

        # Form Check 1: Premature Knee Lockout (Hips shooting up first)
        # If knees have straightened (>162°) while hips are still bent (<125°)
        if knee_angle > 162.0 and hip_angle < 125.0:
            state["override_error"] = "knees_locking"
            state["override_frames"] = 35

        # Form Check 2: Severe Back Rounding / Excessive Forward Torso Angle
        # If torso is almost horizontal (>75° forward) while knees barely bent
        if torso_lean_angle > 78.0 and knee_angle > 155.0:
            state["override_error"] = "back_rounded"
            state["override_frames"] = 35

        # 3. Ascent to Lockout
        if is_locked_out:
            # Check rep validity
            hinge_depth_ok = state["min_hip_angle"] <= 135.0
            rep_duration = now - (state.get("rep_start_time") or now)

            if hinge_depth_ok:
                if rep_duration < 0.7:
                    state["override_error"] = "too_fast"
                    state["override_frames"] = 30
                else:
                    # Check for lumbar hyperextension at lockout
                    # (Shoulders leaning far behind hips)
                    if shoulder.x < hip.x - 0.08 if left_vis >= right_vis else shoulder.x > hip.x + 0.08:
                        state["override_error"] = "hyperextending_back"
                        state["override_frames"] = 35

                    state["reps"] += 1
                    state["rep_count"] = state["reps"]
                    state["last_rep_time"] = now
                    print(
                        f"[DEADLIFT] Rep counted! Total: {state['reps']} "
                        f"(min_hip={state['min_hip_angle']:.1f}°, min_knee={state['min_knee_angle']:.1f}°)",
                        flush=True
                    )
            else:
                state["override_error"] = "incomplete_rep"
                state["override_frames"] = 40

            # Reset for next repetition
            state["stage"] = "up"
            state["min_hip_angle"] = 180.0
            state["min_knee_angle"] = 180.0
            state["rep_start_time"] = None

    # --- PRIORITY HUD OVERRIDES ---
    if state["override_frames"] > 0:
        final_prediction = [state["override_error"]]
        state["override_frames"] -= 1
    elif state["stage"] == "down":
        final_prediction = ["good_form"]
    elif state["stage"] in ("idle", "up") and (now - state.get("last_rep_time", now)) > 3.5:
        final_prediction = ["lazy_idling" if (now - state.get("last_rep_time", now)) > 6.0 else "idling"]
    else:
        final_prediction = ["good_form"]

    if not isinstance(final_prediction, list):
        final_prediction = [final_prediction]

    return state, final_prediction
