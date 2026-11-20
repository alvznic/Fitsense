"""
Banded Pull Aparts Exercise Module
==================================
Real-time biomechanics form analysis and rep counter for Banded Pull Aparts.
Monitors horizontal shoulder abduction, straight arm integrity (avoiding rowing),
and full scapular retraction at peak band stretch.
"""

import time
import math
import sys
import os

sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "banded_pull_aparts"
DISPLAY_NAME = "Banded Pull Aparts"

FEEDBACK_MESSAGES = {
    "good_form": "Great pull apart! Squeeze your shoulder blades together.",
    "idling": "Hold the band with arms straight out in front to begin.",
    "lazy_idling": "Pull the band apart across your chest to begin your reps!",
    "bending_arms": "Keep your arms straight! Do not bend elbows into a row.",
    "shrugging_shoulders": "Depress your shoulders! Keep shoulders relaxed away from ears.",
    "incomplete_spread": "Pull further! Open your arms until the band touches your chest.",
    "too_fast": "Control the return! Don't let the band snap your hands together.",
    "not_ready": "Position camera to clearly show your upper body and arms!",
    "arms_hidden": "Ensure both arms and hands are in full view of the camera!"
}

FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),
    "idling": (150, 150, 150),
    "lazy_idling": (150, 150, 150),
    "bending_arms": (0, 165, 255),
    "shrugging_shoulders": (0, 0, 255),
    "incomplete_spread": (0, 255, 255),
    "too_fast": (0, 0, 255),
    "not_ready": (0, 0, 0),
    "arms_hidden": (0, 0, 255)
}


def analyze_form(pose_landmarks, state, current_prediction):
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "idle"  # idle -> closed -> spreading -> returning
        state["last_rep_time"] = now
        state["rep_start_time"] = None
        state["max_hand_dist"] = 0.0
        state["override_error"] = None
        state["override_frames"] = 0
        state["is_rep_valid"] = True
        state["last_error"] = None

    if len(pose_landmarks) <= 24:
        return state, "not_ready"

    ls, rs = pose_landmarks[11], pose_landmarks[12]
    le, re = pose_landmarks[13], pose_landmarks[14]
    lw, rw = pose_landmarks[15], pose_landmarks[16]

    if (lw.visibility < 0.25 and rw.visibility < 0.25) or (ls.visibility < 0.25 and rs.visibility < 0.25):
        return state, "arms_hidden"

    shoulder_w = calculate_distance(ls, rs)
    hand_dist = calculate_distance(lw, rw)

    l_elbow = calculate_angle(ls, le, lw)
    r_elbow = calculate_angle(rs, re, rw)
    min_elbow = min(l_elbow, r_elbow)

    active_errors = []

    # 1. Bending arms (turning pull apart into a row)
    if min_elbow < 130.0 and hand_dist > shoulder_w * 1.1:
        active_errors.append("bending_arms")

    # 2. Shoulders shrugging upward
    avg_shoulder_y = (ls.y + rs.y) / 2.0
    nose = pose_landmarks[0]
    if nose.visibility > 0.3 and abs(avg_shoulder_y - nose.y) < 0.12:
        active_errors.append("shrugging_shoulders")

    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # Normalized hand spread ratio (relative to shoulder width)
    spread_ratio = hand_dist / max(0.10, shoulder_w)

    # State Machine
    if state["stage"] in ("idle", "closed"):
        if spread_ratio < 1.35 and min_elbow > 135.0:
            state["stage"] = "closed"
            state["is_rep_valid"] = True
            state["last_error"] = None

        # Pull apart initiated
        if spread_ratio > 1.45 and state["stage"] == "closed":
            state["stage"] = "spreading"
            state["rep_start_time"] = now
            state["max_hand_dist"] = spread_ratio
            state["is_rep_valid"] = True
            state["last_error"] = None

    elif state["stage"] == "spreading":
        state["max_hand_dist"] = max(state["max_hand_dist"], spread_ratio)

        # Peak band spread achieved (hands spread > 2.2x shoulder width)
        if state["max_hand_dist"] >= 2.10 and spread_ratio < 1.95:
            state["stage"] = "returning"

    elif state["stage"] == "returning":
        # Returning to center
        if spread_ratio <= 1.35:
            rep_duration = now - (state["rep_start_time"] or now)
            if rep_duration < 0.55:
                state["override_error"] = "too_fast"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Too fast)", flush=True)
            elif state["max_hand_dist"] < 2.0:
                state["override_error"] = "incomplete_spread"
                state["override_frames"] = 18
                print("  >> Bad rep ignored! (Incomplete spread)", flush=True)
            elif not state.get("is_rep_valid", True):
                state["override_error"] = state.get("last_error", "bending_arms")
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
                print(f"  >> Banded pull aparts rep counted! Total: {state['reps']}", flush=True)

            state["stage"] = "closed"
            state["max_hand_dist"] = 0.0
            state["rep_start_time"] = None

    if active_errors:
        state["override_error"] = active_errors[0]
        state["override_frames"] = 15
        return state, active_errors[0]

    if state.get("override_frames", 0) > 0:
        state["override_frames"] -= 1
        return state, state["override_error"]

    if state["stage"] == "idle" and spread_ratio < 1.35:
        return state, "idling"

    return state, "good_form"

