"""
Plank Exercise Module (Bodyweight / Forearm Plank)
==================================================
Real-time biomechanics form analysis and hold timer for Planks.
Monitors rigid line alignment from shoulders to ankles, detects lumbar hyperextension
(hips sagging toward floor) and thoracic compensations (hips piked in the air).
"""

import time
import math
import sys
import os

sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "bodyweight_plank"
DISPLAY_NAME = "Plank"

FEEDBACK_MESSAGES = {
    "good_form": "Solid plank! Keep core braced and glutes squeezed tight.",
    "idling": "Get into a plank position with elbows under shoulders to begin.",
    "lazy_idling": "Step feet back into a straight plank line to start!",
    "hips_sagging": "Lift your hips! Don't let your lower back sag toward the floor.",
    "hips_piked": "Lower your hips! Keep your body in a straight flat line.",
    "head_dropping": "Keep neck neutral! Don't drop your chin to your chest.",
    "not_ready": "Position camera side profile to view your full body from head to heels!",
    "body_hidden": "Ensure your shoulders, hips, and feet are visible in frame!"
}

FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),
    "idling": (150, 150, 150),
    "lazy_idling": (150, 150, 150),
    "hips_sagging": (0, 0, 255),
    "hips_piked": (0, 165, 255),
    "head_dropping": (0, 255, 255),
    "not_ready": (0, 0, 0),
    "body_hidden": (0, 0, 255)
}


def analyze_form(pose_landmarks, state, current_prediction):
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "idle"  # idle -> holding
        state["last_rep_time"] = now
        state["hold_start_time"] = None
        state["total_hold_seconds"] = 0.0
        state["override_error"] = None
        state["override_frames"] = 0
        state["is_rep_valid"] = True
        state["last_error"] = None

    if len(pose_landmarks) <= 28:
        return state, "not_ready"

    ls, rs = pose_landmarks[11], pose_landmarks[12]
    lh, rh = pose_landmarks[23], pose_landmarks[24]
    lk, rk = pose_landmarks[25], pose_landmarks[26]
    la, ra = pose_landmarks[27], pose_landmarks[28]

    left_vis = (ls.visibility + lh.visibility + la.visibility) / 3.0
    right_vis = (rs.visibility + rh.visibility + ra.visibility) / 3.0

    if left_vis < 0.2 and right_vis < 0.2:
        return state, "body_hidden"

    shoulder = ls if left_vis >= right_vis else rs
    hip = lh if left_vis >= right_vis else rh
    ankle = la if left_vis >= right_vis else ra

    if shoulder.visibility < 0.25 or hip.visibility < 0.25 or ankle.visibility < 0.25:
        return state, "not_ready"

    # Line from shoulder to ankle
    expected_hip_y = shoulder.y + (ankle.y - shoulder.y) * 0.5
    hip_deviation = hip.y - expected_hip_y  # positive = sagging, negative = piked

    active_errors = []

    # 1. Hips sagging
    if hip_deviation > 0.07:
        active_errors.append("hips_sagging")
    # 2. Hips piked
    elif hip_deviation < -0.10:
        active_errors.append("hips_piked")

    # In plank hold position (horizontal body, shoulder and ankle at similar height)
    is_plank = abs(shoulder.y - ankle.y) < 0.35 and abs(shoulder.x - ankle.x) > 0.30

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]
        state["hold_start_time"] = None
        state["stage"] = "idle"
        state["override_error"] = active_errors[0]
        state["override_frames"] = 15
        return state, active_errors[0]

    if is_plank:
        state["is_rep_valid"] = True
        state["last_error"] = None
        state["override_error"] = None
        state["override_frames"] = 0

        if state["stage"] != "holding":
            state["stage"] = "holding"
            state["hold_start_time"] = now

        # Increment rep counter every 5 seconds of solid hold
        hold_time = now - (state["hold_start_time"] or now)
        if hold_time >= 5.0:
            state["reps"] += 1
            state["rep_count"] = state["reps"]
            state["hold_start_time"] = now
            state["last_rep_time"] = now
            state["override_error"] = None
            state["override_frames"] = 0
            print(f"  >> Plank 5s hold counted! Total: {state['reps']}", flush=True)

        return state, "good_form"
    else:
        state["stage"] = "idle"
        state["hold_start_time"] = None

    if state.get("override_frames", 0) > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    return state, "idling"

