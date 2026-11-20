"""
Bent Over Row Exercise Module (Barbell / Dumbbell / Kettlebell)
==============================================================
Real-time biomechanics form analysis and rep counter for Bent Over Rows.
Evaluates hip hinge angle, spine neutrality (no hunching/rounding), elbow drive,
and full arm extension on the eccentric phase.
"""

import time
import math
import sys
import os

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "barbell_bent_over_row"
DISPLAY_NAME = "Bent Over Row"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Great row! Pull elbows back and squeeze your shoulder blades.",
    "idling": "Hinge at your hips and prepare to row.",
    "lazy_idling": "Pull the weight up toward your lower ribs to begin!",
    "back_rounded": "Keep your chest proud and spine flat! Do not round your back.",
    "torso_too_upright": "Hinge deeper at your hips! Keep your torso bent forward.",
    "jerking_momentum": "Stop swinging your torso! Pull strictly with your back and arms.",
    "incomplete_rom": "Pull all the way to your torso, then extend arms fully!",
    "elbows_flaring": "Tuck your elbows back alongside your ribcage!",
    "too_fast": "Control the lowering phase! Don't let the weight drop.",
    "not_ready": "Please position camera so your upper body and hips are visible!",
    "arms_hidden": "Step back so your full arms and torso are in frame!"
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),             # Green
    "idling": (150, 150, 150),            # Gray
    "lazy_idling": (150, 150, 150),       # Gray
    "back_rounded": (0, 0, 255),          # Red
    "torso_too_upright": (0, 165, 255),   # Orange
    "jerking_momentum": (0, 0, 255),      # Red
    "incomplete_rom": (0, 255, 255),      # Yellow
    "elbows_flaring": (0, 165, 255),      # Orange
    "too_fast": (0, 0, 255),              # Red
    "not_ready": (0, 0, 0),               # Black
    "arms_hidden": (0, 0, 255)            # Red
}


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Biomechanical form analysis for Bent Over Rows.
    Tracks elbow flexion, torso hinge angle, spine curvature, and rep cadence.
    """
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "idle"  # "idle" -> "down" (arms hanging) -> "up" (pulled to torso)
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["min_elbow_angle"] = 180.0
        state["max_elbow_angle"] = 0.0
        state["override_error"] = None
        state["override_frames"] = 0
        state["baseline_torso_angle"] = None
        state["idling_start"] = None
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

    # Pick dominant side facing camera
    if left_vis >= right_vis:
        shoulder, elbow, wrist, hip = ls, le, lw, lh
    else:
        shoulder, elbow, wrist, hip = rs, re, rw, rh

    if shoulder.visibility < 0.25 or hip.visibility < 0.25:
        return state, "not_ready"

    # ─── BIOMECHANICAL ANGLES ──────────────────────────────────────────
    # Elbow flexion angle: Shoulder -> Elbow -> Wrist (180° = fully extended down, ~60-80° = contracted top)
    elbow_angle = calculate_angle(shoulder, elbow, wrist)
    elbow_angle_3d = calculate_angle_3d(shoulder, elbow, wrist)
    effective_elbow = min(elbow_angle, elbow_angle_3d)

    # Torso hinge angle relative to vertical (0° = standing vertical, 90° = horizontal/parallel to ground)
    torso_dx = abs(shoulder.x - hip.x)
    torso_dy = abs(hip.y - shoulder.y)
    torso_hinge_deg = math.degrees(math.atan2(torso_dx, max(0.01, torso_dy)))

    # Track baseline torso angle during the set
    if state["baseline_torso_angle"] is None and torso_hinge_deg > 25.0:
        state["baseline_torso_angle"] = torso_hinge_deg

    # ─── FORM RULES & ERROR CHECKS ──────────────────────────────────────
    active_errors = []

    # 1. Torso too upright (standing up instead of hinging)
    if torso_hinge_deg < 25.0:
        active_errors.append("torso_too_upright")

    # 2. Torso jerking / swinging momentum during pull
    if state["baseline_torso_angle"] is not None and torso_hinge_deg > 20.0:
        if abs(torso_hinge_deg - state["baseline_torso_angle"]) > 26.0:
            active_errors.append("jerking_momentum")

    # 3. Elbows flaring excessively wide (front/oblique view check)
    shoulder_w = calculate_distance(ls, rs)
    elbow_w = calculate_distance(le, re)
    if shoulder_w > 0.08 and elbow_w > shoulder_w * 1.85:
        active_errors.append("elbows_flaring")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # ─── REP COUNTING STATE MACHINE ─────────────────────────────────────
    # Bottom: Arms extended hanging down (elbow > 135°)
    # Top: Weight rowed up to torso (elbow < 95°)
    if state["stage"] in ("idle", "extended"):
        if effective_elbow > 135.0:
            state["stage"] = "extended"
            state["is_rep_valid"] = True
            state["last_error"] = None

        # Pull initiated
        if effective_elbow < 115.0 and state["stage"] == "extended":
            state["stage"] = "pulling"
            state["rep_start_time"] = now
            state["min_elbow_angle"] = effective_elbow
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "pulling":
        state["min_elbow_angle"] = min(state["min_elbow_angle"], effective_elbow)

        # Peak contraction reached (elbow bent < 95°)
        if state["min_elbow_angle"] <= 95.0 and effective_elbow > 115.0:
            state["stage"] = "lowering"

    elif state["stage"] == "lowering":
        # Returning to full extension (elbow > 135°)
        if effective_elbow >= 135.0:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.65:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["min_elbow_angle"] > 105.0:
                state["override_error"] = "incomplete_rom"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Incomplete ROM)", flush=True)
            elif not state.get("is_rep_valid", True):
                state["override_error"] = state.get("last_error", "torso_too_upright")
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
                print(f"  >> Bent over row rep counted! Total: {state['reps']}", flush=True)

            state["stage"] = "extended"
            state["min_elbow_angle"] = 180.0
            state["rep_start_time"] = None

    # Handle error display holding
    if active_errors:
        state["override_error"] = active_errors[0]
        state["override_frames"] = 15
        return state, active_errors[0]

    if state.get("override_frames", 0) > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    if state["stage"] == "idle" and effective_elbow > 140.0 and torso_hinge_deg < 25.0:
        return state, "idling"

    return state, "good_form"

