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
    "knees_caving": "Push your knees out! Keep your knees tracked over your toes.",
    "hyperextending_back": "Stand tall at lockout! Avoid leaning backwards at the top.",
    "incomplete_rep": "Hinge deeper! Lower the bar down to your knees before standing up.",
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
    "knees_caving": (0, 165, 255),        # Orange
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
        state["min_hip_3d"] = 180.0
        state["max_wrist_y"] = 0.0
        state["min_knee_angle"] = 180.0
        state["rep_start_time"] = None
        state["idling_start"] = None
        state["is_rep_valid"] = True
        state["last_error"] = None

    final_prediction = "good_form"

    # Require minimum landmark count
    if len(pose_landmarks) <= 28:
        return state, "not_ready"

    # Key Landmarks
    ls, rs = pose_landmarks[11], pose_landmarks[12]
    lh, rh = pose_landmarks[23], pose_landmarks[24]
    lk, rk = pose_landmarks[25], pose_landmarks[26]
    la, ra = pose_landmarks[27], pose_landmarks[28]
    lw, rw = pose_landmarks[15], pose_landmarks[16]

    # Detect camera perspective (Front View vs Side/Diagonal Profile)
    shoulder_w = calculate_distance(ls, rs)
    torso_h = calculate_distance(ls, lh)
    is_front_view = (shoulder_w / (torso_h + 1e-5)) > 0.40 or abs(ls.x - rs.x) > 0.12

    # Select the profile facing the camera with highest overall visibility
    left_vis = (lh.visibility + lk.visibility + la.visibility) / 3.0
    right_vis = (rh.visibility + rk.visibility + ra.visibility) / 3.0

    if left_vis >= right_vis:
        shoulder, hip, knee, ankle, wrist = ls, lh, lk, la, lw
    else:
        shoulder, hip, knee, ankle, wrist = rs, rh, rk, ra, rw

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

    # --- ANGLE & DISPLACEMENT MEASUREMENTS ---
    # Hip Angle: Shoulder -> Hip -> Knee (2D and 3D)
    hip_angle = calculate_angle(shoulder, hip, knee)
    hip_angle_3d = calculate_angle_3d(shoulder, hip, knee)

    # Knee Angle: Hip -> Knee -> Ankle (180° = straight leg)
    knee_angle = calculate_angle(hip, knee, ankle_pt)
    knee_angle_3d = calculate_angle_3d(hip, knee, ankle_pt)
    effective_knee_angle = min(knee_angle, knee_angle_3d)

    # Torso Lean: Vertical reference from Hip to Shoulder
    torso_dx = shoulder.x - hip.x
    torso_dy = hip.y - shoulder.y
    torso_lean_angle = math.degrees(math.atan2(abs(torso_dx), max(0.01, torso_dy)))

    # Hand / Barbell vertical heights
    wrist_y = (lw.y + rw.y) / 2.0 if (lw.visibility > 0.2 and rw.visibility > 0.2) else wrist.y
    knee_y = (lk.y + rk.y) / 2.0
    hip_y = (lh.y + rh.y) / 2.0

    # --- DUAL PERSPECTIVE DEADLIFT STATE MACHINE ---
    if is_front_view:
        # 1. Lockout (Top): Wrists at resting hip level, torso upright, full extension
        is_locked_out = (wrist_y < hip_y + 0.04) and (torso_lean_angle < 18.0) and (hip_angle_3d > 115.0 or hip_angle > 158.0)
        # 2. Descent initiated: wrists moving past hips into thigh territory or torso hinging
        is_descending = (wrist_y > hip_y + 0.06) or (torso_lean_angle > 24.0) or (hip_angle < 155.0 and hip_angle_3d < 112.0)
    else:
        # In side/profile view:
        # 1. Lockout (Top): Full hip and knee extension, torso upright
        is_locked_out = hip_angle > 158.0 and knee_angle > 155.0 and torso_lean_angle < 18.0
        # 2. Descent initiated: hips or knees begin hinging downward
        is_descending = hip_angle < 152.0 or knee_angle < 152.0 or torso_lean_angle > 24.0

    if state["stage"] in ("idle", "up"):
        if is_descending:
            state["stage"] = "down"
            state["min_hip_angle"] = hip_angle
            state["min_hip_3d"] = hip_angle_3d
            state["max_wrist_y"] = wrist_y
            state["min_knee_angle"] = knee_angle
            state["rep_start_time"] = now
            state["idling_start"] = None
            state["is_rep_valid"] = True
            state["last_error"] = None
            state["override_error"] = None
            state["override_frames"] = 0
        elif is_locked_out:
            if state.get("idling_start") is None:
                state["idling_start"] = now
            elif now - state["idling_start"] > 3.0:
                final_prediction = "lazy_idling"
            else:
                final_prediction = "idling"

    if state["stage"] == "down":
        state["min_hip_angle"] = min(state["min_hip_angle"], hip_angle)
        state["min_hip_3d"] = min(state["min_hip_3d"], hip_angle_3d)
        state["max_wrist_y"] = max(state["max_wrist_y"], wrist_y)
        state["min_knee_angle"] = min(state["min_knee_angle"], knee_angle)

        # Form Check 1: Premature Knee Lockout (Hips shooting up early)
        if not is_front_view:
            if knee_angle > 165.0 and hip_angle < 120.0 and wrist_y > knee_y:
                state["override_error"] = "knees_locking"
                state["override_frames"] = 18
                state["is_rep_valid"] = False
                state["last_error"] = "knees_locking"
        else:
            if knee_angle > 168.0 and wrist_y > knee_y + 0.04:
                state["override_error"] = "knees_locking"
                state["override_frames"] = 18
                state["is_rep_valid"] = False
                state["last_error"] = "knees_locking"

        # Form Check 2: Knee Valgus (Knees caving inward)
        # Evaluated in front or angled view when both legs are visible
        is_front_or_angled = is_front_view or (abs(ls.x - rs.x) > 0.09 and abs(lk.x - rk.x) > 0.06)
        if is_front_or_angled and (lk.visibility > 0.3 and rk.visibility > 0.3):
            knee_dist = abs(lk.x - rk.x)
            ankle_dist = abs(la.x - ra.x) if (la.visibility > 0.25 and ra.visibility > 0.25) else 0.0
            hip_dist = abs(lh.x - rh.x) if (lh.visibility > 0.3 and rh.visibility > 0.3) else 0.0
            ref_dist = max(ankle_dist, hip_dist)

            is_caving = False
            if ankle_dist > 0.12 and knee_dist < (ankle_dist * 0.80):
                is_caving = True
            elif hip_dist > 0.12 and knee_dist < (hip_dist * 0.76):
                is_caving = True
            elif ref_dist > 0.12 and knee_dist < (ref_dist * 0.78):
                is_caving = True

            # Trigger when knees cave inward while under tension/load (descent or ascent)
            if is_caving and (wrist_y > hip_y + 0.05 or effective_knee_angle < 168.0 or torso_lean_angle > 20.0):
                state["override_error"] = "knees_caving"
                state["override_frames"] = 18
                state["is_rep_valid"] = False
                state["last_error"] = "knees_caving"

        # Form Check 3: Back Rounding (Hunching spine / bending from lower back with stiff knees)
        if not is_front_view:
            # Side Profile: Severe torso lean (> 60°) with stiff knees (> 152°) OR excessive lean (> 68°) with acute hip fold (< 110°)
            is_back_rounded = (torso_lean_angle > 60.0 and effective_knee_angle > 152.0) or (torso_lean_angle > 68.0 and hip_angle < 110.0)
            if is_back_rounded and wrist_y > hip_y + 0.08:
                state["override_error"] = "back_rounded"
                state["override_frames"] = 18
                state["is_rep_valid"] = False
                state["last_error"] = "back_rounded"
        else:
            # Front View: Stiff knees (> 158°) while lowering bar past mid-thigh with forward lean
            is_back_rounded_front = (effective_knee_angle > 158.0 and wrist_y > (hip_y + knee_y) / 2.0 and torso_lean_angle > 30.0) or (effective_knee_angle > 164.0 and wrist_y > knee_y - 0.04 and torso_lean_angle > 20.0)
            if is_back_rounded_front and wrist_y > hip_y + 0.08:
                state["override_error"] = "back_rounded"
                state["override_frames"] = 18
                state["is_rep_valid"] = False
                state["last_error"] = "back_rounded"

        # 3. Ascent to Lockout
        if is_locked_out:
            # Check rep validity: did the bar/hands reach at least knee level?
            if is_front_view:
                # In front view: hands must clearly reach the knees (or below)
                hinge_depth_ok = (state["max_wrist_y"] >= knee_y - 0.03)
            else:
                # In profile view: hands reach knees OR deep hip hinge
                hinge_depth_ok = (state["max_wrist_y"] >= knee_y - 0.03) or (state["min_hip_angle"] <= 125.0)

            rep_duration = now - (state.get("rep_start_time") or now)

            # Check for lumbar hyperextension ONLY if severe (profile view)
            is_hyperextended = False
            if not is_front_view:
                if left_vis >= right_vis:
                    is_hyperextended = shoulder.x < hip.x - 0.14
                else:
                    is_hyperextended = shoulder.x > hip.x + 0.14

            if not hinge_depth_ok:
                # User returned to lockout WITHOUT reaching knee depth -> INCOMPLETE REP!
                state["override_error"] = "incomplete_rep"
                state["override_frames"] = 18
                final_prediction = ["incomplete_rep"]
                print(
                    f"[DEADLIFT] Bad rep ignored! (Incomplete rep: Max wrist_y={state['max_wrist_y']:.2f} vs knee_y={knee_y:.2f})",
                    flush=True
                )
            elif rep_duration < 0.85:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                final_prediction = ["too_fast"]
                print("[DEADLIFT] Bad rep ignored! (Too fast)", flush=True)
            elif is_hyperextended:
                state["override_error"] = "hyperextending_back"
                state["override_frames"] = 18
                final_prediction = ["hyperextending_back"]
                print("[DEADLIFT] Bad rep ignored! (Hyperextending back)", flush=True)
            elif not state.get("is_rep_valid", True):
                err = state.get("last_error") or "back_rounded"
                state["override_error"] = err
                state["override_frames"] = 18
                final_prediction = [err]
                print(f"[DEADLIFT] Bad rep ignored! (Form fault: {err})", flush=True)
            elif current_prediction not in ["good_form", "idling"] and current_prediction is not None:
                state["override_error"] = current_prediction
                state["override_frames"] = 18
                final_prediction = [current_prediction]
                print(f"[DEADLIFT] Bad rep ignored! (ML Form: {current_prediction})", flush=True)
            else:
                # CLEAN GOOD REP! INCREMENT COUNT & CLEAR ALL OVERRIDES AND ERRORS IMMEDIATELY
                state["reps"] += 1
                state["rep_count"] = state["reps"]
                state["last_rep_time"] = now
                state["override_error"] = None
                state["override_frames"] = 0
                state["is_rep_valid"] = True
                state["last_error"] = None
                final_prediction = ["good_form"]
                print(
                    f"[DEADLIFT] Rep counted! Total: {state['reps']} "
                    f"(front={is_front_view}, min_hip2d={state['min_hip_angle']:.1f}°, min_hip3d={state['min_hip_3d']:.1f}°, max_wrist_y={state['max_wrist_y']:.2f})",
                    flush=True
                )

            # Reset for next repetition
            state["stage"] = "up"
            state["min_hip_angle"] = 180.0
            state["min_hip_3d"] = 180.0
            state["max_wrist_y"] = 0.0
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
