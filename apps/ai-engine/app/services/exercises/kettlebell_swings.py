"""
Kettlebell Swing Exercise Module
================================
Real-time biomechanics form analysis and rep counter for Kettlebell Swings.
Evaluates hip hinge mechanics vs squatting error, spine neutrality,
lockout verticality (no lumbar hyperextension), and explosive hip drive.
"""

import time
import math
import sys
import os

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "kettlebell_swings"
DISPLAY_NAME = "Kettlebell Swings"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Great swing! Snap your hips and squeeze your glutes at the top.",
    "idling": "Stand tall over the kettlebell with feet shoulder-width apart to begin.",
    "lazy_idling": "Hike the kettlebell back between your thighs to start swinging!",
    "squatting_swing": "Hinge at your hips! Don't bend your knees into a squat.",
    "back_rounded": "Keep your back flat and chest proud! Avoid rounding your spine.",
    "hyperextending_back": "Stand tall at the top! Do not lean backwards at lockout.",
    "lifting_with_arms": "Drive power through your hips and glutes, not your arms!",
    "insufficient_hinge": "Hinge deeper! Push your hips back as the bell descends.",
    "too_fast": "Maintain rhythm! Snap hips with power and control the return.",
    "not_ready": "Step back so your full body from head to feet is clearly visible!",
    "legs_hidden": "Ensure your hips, knees, and feet are visible in frame!"
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),             # Green
    "idling": (150, 150, 150),            # Gray
    "lazy_idling": (150, 150, 150),       # Gray
    "squatting_swing": (0, 165, 255),     # Orange
    "back_rounded": (0, 0, 255),          # Red
    "hyperextending_back": (0, 165, 255), # Orange
    "lifting_with_arms": (0, 255, 255),   # Yellow
    "insufficient_hinge": (0, 255, 255),  # Yellow
    "too_fast": (0, 0, 255),              # Red
    "not_ready": (0, 0, 0),               # Black
    "legs_hidden": (0, 0, 255)            # Red
}


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Biomechanical form analysis for Kettlebell Swings.
    Tracks hip hinge angle, knee flexion (detects squatting error),
    torso angle at top lockout, and wrist trajectory.
    """
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "standing"  # "standing" -> "hike" -> "drive"
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["min_hip_angle"] = 180.0
        state["min_knee_angle"] = 180.0
        state["override_error"] = None
        state["override_frames"] = 0
        state["is_rep_valid"] = True
        state["last_error"] = None

    if len(pose_landmarks) <= 28:
        return state, "not_ready"

    # Key Landmarks
    ls, rs = pose_landmarks[11], pose_landmarks[12]
    lw, rw = pose_landmarks[15], pose_landmarks[16]
    lh, rh = pose_landmarks[23], pose_landmarks[24]
    lk, rk = pose_landmarks[25], pose_landmarks[26]
    la, ra = pose_landmarks[27], pose_landmarks[28]

    left_vis = (lh.visibility + lk.visibility + la.visibility) / 3.0
    right_vis = (rh.visibility + rk.visibility + ra.visibility) / 3.0

    if left_vis < 0.25 and right_vis < 0.25:
        return state, "legs_hidden"

    # Dominant side for profile / hinge analysis
    if left_vis >= right_vis:
        shoulder, hip, knee, ankle, wrist = ls, lh, lk, la, lw
    else:
        shoulder, hip, knee, ankle, wrist = rs, rh, rk, ra, rw

    if hip.visibility < 0.25 or shoulder.visibility < 0.25:
        return state, "not_ready"

    # ─── BIOMECHANICAL ANGLES ──────────────────────────────────────────
    # Hip angle: Shoulder -> Hip -> Knee (180° = tall standing lockout, ~95-120° = bottom hike)
    hip_angle = calculate_angle(shoulder, hip, knee)
    hip_angle_3d = calculate_angle_3d(shoulder, hip, knee)
    effective_hip = min(hip_angle, hip_angle_3d)

    # Knee angle: Hip -> Knee -> Ankle (in a swing, knees stay relatively extended > 135°)
    knee_angle = calculate_angle(hip, knee, ankle)

    # Torso lean at top lockout (0° = vertical upright)
    torso_dx = shoulder.x - hip.x
    torso_dy = hip.y - shoulder.y
    torso_lean_deg = math.degrees(math.atan2(torso_dx, max(0.01, torso_dy)))

    # ─── FORM RULES & ERROR CHECKS ──────────────────────────────────────
    active_errors = []

    # 1. Squatting the swing: Knee bends deeply (< 125°) while hinging
    if knee_angle < 125.0 and effective_hip < 135.0:
        active_errors.append("squatting_swing")

    # 2. Lumbar hyperextension at top: Torso leans backwards (> 16° backward)
    if torso_lean_deg < -16.0 and effective_hip > 165.0:
        active_errors.append("hyperextending_back")

    # 3. Arms lifting too high above shoulders
    wrist_y = (lw.y + rw.y) / 2.0 if (lw.visibility > 0.2 and rw.visibility > 0.2) else wrist.y
    shoulder_y = (ls.y + rs.y) / 2.0
    if wrist_y < shoulder_y - 0.12 and effective_hip > 160.0:
        active_errors.append("lifting_with_arms")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # ─── REP COUNTING STATE MACHINE ─────────────────────────────────────
    # Bottom Hike: Hips pushed back, hip angle < 125°
    # Top Float: Hips snap forward to full lockout > 165°, standing tall
    if state["stage"] in ("standing", "idle"):
        if effective_hip > 160.0:
            state["stage"] = "standing"
            state["is_rep_valid"] = True
            state["last_error"] = None

        # Hike initiation
        if effective_hip < 135.0 and state["stage"] == "standing":
            state["stage"] = "hike"
            state["rep_start_time"] = now
            state["min_hip_angle"] = effective_hip
            state["min_knee_angle"] = knee_angle
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "hike":
        state["min_hip_angle"] = min(state["min_hip_angle"], effective_hip)
        state["min_knee_angle"] = min(state["min_knee_angle"], knee_angle)

        # Bottom inflection reached (< 125° hip hinge)
        if state["min_hip_angle"] <= 125.0 and effective_hip > 140.0:
            state["stage"] = "drive"

    elif state["stage"] == "drive":
        # Snap through to top lockout
        if effective_hip >= 165.0:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.55:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["min_hip_angle"] > 132.0:
                state["override_error"] = "insufficient_hinge"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Insufficient hinge)", flush=True)
            elif not state.get("is_rep_valid", True):
                state["override_error"] = state.get("last_error", "squatting_swing")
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
                print(f"  >> Kettlebell swing rep counted! Total: {state['reps']}", flush=True)

            state["stage"] = "standing"
            state["min_hip_angle"] = 180.0
            state["rep_start_time"] = None

    # Display override holding
    if active_errors:
        state["override_error"] = active_errors[0]
        state["override_frames"] = 15
        return state, active_errors[0]

    if state.get("override_frames", 0) > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    if state["stage"] == "standing" and effective_hip > 160.0:
        if now - state["last_rep_time"] > 6.0:
            return state, "lazy_idling"
        elif now - state["last_rep_time"] > 3.0:
            return state, "idling"

    return state, "good_form"

