"""
Romanian Deadlift Exercise Module (Barbell / Dumbbell / Kettlebell)
===================================================================
Real-time biomechanics form analysis and rep counter for Romanian Deadlifts (RDL).
Evaluates hip hinge depth, vertical shins (minimal knee bend), spine neutrality,
and lockout verticality (no lumbar hyperextension).
"""

import time
import math
import sys
import os

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "barbell_romanian_deadlift"
DISPLAY_NAME = "Romanian Deadlift"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Great RDL! Push your hips back and stand tall at lockout.",
    "idling": "Stand tall with feet hip-width apart to begin your Romanian deadlifts.",
    "lazy_idling": "Push your hips back and lower the weight to begin!",
    "back_rounded": "Keep your back flat and chest proud! Avoid rounding your lower spine.",
    "bending_knees_too_much": "Keep shins nearly vertical! Don't bend your knees into a squat.",
    "hyperextending_back": "Stand tall at the top! Do not lean backwards at lockout.",
    "not_low_enough": "Hinge deeper! Push your hips back until you feel a hamstring stretch.",
    "too_fast": "Control the descent! Lower with a steady 2-3 second tempo.",
    "not_ready": "Step back so your full body from head to feet is clearly visible!",
    "legs_hidden": "Ensure your hips, knees, and feet are visible in frame!"
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),             # Green
    "idling": (150, 150, 150),            # Gray
    "lazy_idling": (150, 150, 150),       # Gray
    "back_rounded": (0, 0, 255),          # Red
    "bending_knees_too_much": (0, 165, 255), # Orange
    "hyperextending_back": (0, 165, 255), # Orange
    "not_low_enough": (0, 255, 255),      # Yellow
    "too_fast": (0, 0, 255),              # Red
    "not_ready": (0, 0, 0),               # Black
    "legs_hidden": (0, 0, 255)            # Red
}


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Biomechanical form analysis for Romanian Deadlifts.
    Tracks hip hinge angle, knee flexion angle, and torso lean.
    """
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "standing"  # "standing" -> "hinging" -> "ascending"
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
    lh, rh = pose_landmarks[23], pose_landmarks[24]
    lk, rk = pose_landmarks[25], pose_landmarks[26]
    la, ra = pose_landmarks[27], pose_landmarks[28]

    left_vis = (lh.visibility + lk.visibility + la.visibility) / 3.0
    right_vis = (rh.visibility + rk.visibility + ra.visibility) / 3.0

    if left_vis < 0.25 and right_vis < 0.25:
        return state, "legs_hidden"

    # Profile side
    if left_vis >= right_vis:
        shoulder, hip, knee, ankle = ls, lh, lk, la
    else:
        shoulder, hip, knee, ankle = rs, rh, rk, ra

    if hip.visibility < 0.25 or shoulder.visibility < 0.25:
        return state, "not_ready"

    # ─── BIOMECHANICAL ANGLES ──────────────────────────────────────────
    # Hip angle: Shoulder -> Hip -> Knee (180° = standing, ~85-110° = bottom stretch)
    hip_angle = calculate_angle(shoulder, hip, knee)
    hip_angle_3d = calculate_angle_3d(shoulder, hip, knee)
    effective_hip = min(hip_angle, hip_angle_3d)

    # Knee angle: Hip -> Knee -> Ankle (in RDL, knees stay between ~145-165°, slight soft bend)
    knee_angle = calculate_angle(hip, knee, ankle)

    # Torso lean at top lockout (0° = vertical upright)
    torso_dx = shoulder.x - hip.x
    torso_dy = hip.y - shoulder.y
    torso_lean_deg = math.degrees(math.atan2(torso_dx, max(0.01, torso_dy)))

    # ─── FORM RULES & ERROR CHECKS ──────────────────────────────────────
    active_errors = []

    # 1. Bending knees too much (squatting the RDL)
    if knee_angle < 130.0 and effective_hip < 135.0:
        active_errors.append("bending_knees_too_much")

    # 2. Lumbar hyperextension at top lockout (leaning backward > 16°)
    if torso_lean_deg < -16.0 and effective_hip > 165.0:
        active_errors.append("hyperextending_back")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # ─── REP COUNTING STATE MACHINE ─────────────────────────────────────
    # Top Lockout: Standing tall, hips extended > 160°
    # Bottom Stretch: Hips pushed back, hip angle < 112°
    if state["stage"] in ("standing", "idle"):
        if effective_hip > 160.0:
            state["stage"] = "standing"
            state["is_rep_valid"] = True
            state["last_error"] = None

        # Hinge descent begins
        if effective_hip < 135.0 and state["stage"] == "standing":
            state["stage"] = "hinging"
            state["rep_start_time"] = now
            state["min_hip_angle"] = effective_hip
            state["min_knee_angle"] = knee_angle
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "hinging":
        state["min_hip_angle"] = min(state["min_hip_angle"], effective_hip)
        state["min_knee_angle"] = min(state["min_knee_angle"], knee_angle)

        # Stretch depth reached (< 112°)
        if state["min_hip_angle"] <= 112.0 and effective_hip > 125.0:
            state["stage"] = "ascending"

    elif state["stage"] == "ascending":
        # Returning to top lockout
        if effective_hip >= 165.0:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.65:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["min_hip_angle"] > 120.0:
                state["override_error"] = "not_low_enough"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Not low enough)", flush=True)
            elif not state.get("is_rep_valid", True):
                state["override_error"] = state.get("last_error", "bending_knees_too_much")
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
                print(f"  >> Romanian deadlift rep counted! Total: {state['reps']}", flush=True)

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

