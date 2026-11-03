"""
Bodyweight Calf Raises Exercise Module
======================================
Real-time biomechanics form analyzer and rep counter for standing
bodyweight calf raises targeting the gastrocnemius and soleus.
Supports front, 45-degree, and side camera views with debounced
continuous posture correction.
"""

import time
import math
import numpy as np
import sys
import os

sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_angle_3d

EXERCISE_NAME = "bodyweight_calf_raises"
DISPLAY_NAME = "Bodyweight Calf Raises"

FEEDBACK_MESSAGES = {
    "good_form": "Great calf raise! Squeeze at the top.",
    "idling": "Stand tall and rise onto the balls of your feet!",
    "lazy_idling": "Start your calf raises now!",
    "knees_bent": "Keep your knees straight! Lift with your calves, not a squat.",
    "incomplete_rep": "Rise higher onto your toes for a full contraction!",
    "leaning_forward": "Stand up straight, don't lean forward!",
    "leaning_backward": "Keep your back straight, don't lean backward!",
    "swinging_body": "Control the movement! Avoid bouncing or swaying.",
    "too_fast": "Slow down and pause at the top contraction!",
    "not_ready": "Please step back so your full body and legs are visible!",
    "legs_hidden": "Please step back so your ankles and feet are visible!",
}

FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),
    "idling": (150, 150, 150),
    "lazy_idling": (150, 150, 150),
    "knees_bent": (0, 165, 255),
    "incomplete_rep": (0, 255, 255),
    "leaning_forward": (0, 0, 255),
    "leaning_backward": (0, 0, 255),
    "swinging_body": (0, 0, 255),
    "too_fast": (0, 0, 255),
    "not_ready": (0, 0, 0),
    "legs_hidden": (0, 0, 0),
}


class DummyPoint3D:
    def __init__(self, x, y, z):
        self.x = x
        self.y = y
        self.z = z


def analyze_form(pose_landmarks, state: dict, current_prediction: str):
    """
    Analyzes bodyweight calf raises form and counts repetitions.
    Returns (state, final_prediction_list).
    """
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["stage"] = "down"
        state["rep_state"] = "down"
        state["idle_start_time"] = now
        state["last_rep_time"] = now
        state["override_error"] = None
        state["override_frames"] = 0
        state["knees_bent_frames"] = 0
        state["lean_fwd_frames"] = 0
        state["lean_bwd_frames"] = 0
        state["swing_frames"] = 0
        state["attempting_rep"] = False
        state["max_raise"] = 0.0

    if len(pose_landmarks) <= 28:
        state["idle_start_time"] = now
        return state, ["not_ready"]

    nose = pose_landmarks[0]
    ls, rs = pose_landmarks[11], pose_landmarks[12]
    lh, rh = pose_landmarks[23], pose_landmarks[24]
    lk, rk = pose_landmarks[25], pose_landmarks[26]
    la, ra = pose_landmarks[27], pose_landmarks[28]

    # Visibility checks with forgiving thresholds for mobile camera placements
    upper_vis = max(min(ls.visibility, lh.visibility), min(rs.visibility, rh.visibility))
    if upper_vis < 0.20:
        state["idle_start_time"] = now
        return state, ["not_ready"]

    left_vis = min(lk.visibility, la.visibility)
    right_vis = min(rk.visibility, ra.visibility)
    if max(left_vis, right_vis) < 0.20:
        state["idle_start_time"] = now
        return state, ["legs_hidden"]

    mid_sh_x = (ls.x + rs.x) / 2.0
    mid_sh_y = (ls.y + rs.y) / 2.0
    mid_hip_x = (lh.x + rh.x) / 2.0
    mid_hip_y = (lh.y + rh.y) / 2.0

    # Side-view resilience: track the more visible leg if one is occluded
    if left_vis >= 0.25 and right_vis >= 0.25:
        mid_knee_y = (lk.y + rk.y) / 2.0
        mid_ank_y = (la.y + ra.y) / 2.0
        mid_ank_x = (la.x + ra.x) / 2.0
        knee_angle = (calculate_angle(lh, lk, la) + calculate_angle(rh, rk, ra)) / 2.0
    elif left_vis >= right_vis:
        mid_knee_y = lk.y
        mid_ank_y = la.y
        mid_ank_x = la.x
        knee_angle = calculate_angle(lh, lk, la)
    else:
        mid_knee_y = rk.y
        mid_ank_y = ra.y
        mid_ank_x = ra.x
        knee_angle = calculate_angle(rh, rk, ra)

    torso_len = max(0.12, abs(mid_hip_y - mid_sh_y))

    # Initialize and adapt baseline standing position
    if "baseline_hip_y" not in state:
        state["baseline_hip_y"] = mid_hip_y
        state["baseline_knee_y"] = mid_knee_y
        state["baseline_ank_y"] = mid_ank_y
        state["baseline_torso_len"] = torso_len
        state["lean_baseline"] = None
        state["torso_baseline"] = None

    # Reset baseline if user moved significantly closer or further
    if abs(torso_len - state["baseline_torso_len"]) / state["baseline_torso_len"] > 0.22:
        state["baseline_hip_y"] = mid_hip_y
        state["baseline_knee_y"] = mid_knee_y
        state["baseline_ank_y"] = mid_ank_y
        state["baseline_torso_len"] = torso_len
        state["stage"] = "down"
        state["rep_state"] = "down"

    # Adapt baseline in down stage when feet are flat and knees are straight
    if state["stage"] == "down" and knee_angle > 152:
        if mid_hip_y >= state["baseline_hip_y"] - 0.004:
            state["baseline_hip_y"] = 0.92 * state["baseline_hip_y"] + 0.08 * mid_hip_y
            state["baseline_knee_y"] = 0.92 * state["baseline_knee_y"] + 0.08 * mid_knee_y
            state["baseline_ank_y"] = 0.92 * state["baseline_ank_y"] + 0.08 * mid_ank_y

    hip_lift = max(0.0, (state["baseline_hip_y"] - mid_hip_y) / torso_len)
    knee_lift = max(0.0, (state["baseline_knee_y"] - mid_knee_y) / torso_len)
    ank_lift = max(0.0, (state["baseline_ank_y"] - mid_ank_y) / torso_len)
    lower_lift = max(knee_lift, ank_lift)

    # Require straight knees and synchronized lower-body and hip elevation
    if knee_angle < 148 or lower_lift < 0.028 or hip_lift < 0.028:
        raw_raise = 0.0
    else:
        raw_raise = 0.50 * lower_lift + 0.50 * hip_lift

    prev_smooth = state.get("smooth_raise", raw_raise)
    smooth_raise = 0.55 * raw_raise + 0.45 * prev_smooth
    state["smooth_raise"] = smooth_raise

    # Continuous posture evaluation on every frame
    active_errors = []

    # Rule 1: Bent knees during calf raises
    if knee_angle < 150:
        state["knees_bent_frames"] += 1
    else:
        state["knees_bent_frames"] = 0

    if state["knees_bent_frames"] >= 4:
        active_errors.append("knees_bent")

    # Rule 2: Multi-angle directional lean and sway checks
    shoulder_span = abs(ls.x - rs.x)
    is_side_profile = shoulder_span < 0.08

    is_lean_fwd = False
    is_lean_bwd = False
    is_sway = False

    if is_side_profile:
        # Side view: pitch is measured in camera plane (X-Y)
        facing_right = nose.x > mid_sh_x
        sh_hip_dx = mid_sh_x - mid_hip_x
        pitch_deg = math.degrees(math.atan2(abs(sh_hip_dx), torso_len))
        if pitch_deg > 14.0:
            if (facing_right and sh_hip_dx > 0) or (not facing_right and sh_hip_dx < 0):
                is_lean_fwd = True
            else:
                is_lean_bwd = True
    else:
        # Front / 45-degree view: pitch in 3D Y-Z plane
        v_left_yz = DummyPoint3D(0, lh.y - 1.0, lh.z)
        lh_yz = DummyPoint3D(0, lh.y, lh.z)
        ls_yz = DummyPoint3D(0, ls.y, ls.z)
        l_torso_lean = calculate_angle_3d(v_left_yz, lh_yz, ls_yz)
        v_right_yz = DummyPoint3D(0, rh.y - 1.0, rh.z)
        rh_yz = DummyPoint3D(0, rh.y, rh.z)
        rs_yz = DummyPoint3D(0, rs.y, rs.z)
        r_torso_lean = calculate_angle_3d(v_right_yz, rh_yz, rs_yz)
        avg_torso_lean = (l_torso_lean + r_torso_lean) / 2.0

        if state["lean_baseline"] is None:
            state["lean_baseline"] = avg_torso_lean
        elif state["stage"] == "down" and not active_errors:
            state["lean_baseline"] = state["lean_baseline"] * 0.95 + avg_torso_lean * 0.05

        lean_dev = abs(avg_torso_lean - state["lean_baseline"])
        z_diff = ((ls.z + rs.z) / 2.0) - ((lh.z + rh.z) / 2.0)
        if z_diff < -0.04 and lean_dev > 12.0:
            is_lean_fwd = True
        elif z_diff > 0.04 and lean_dev > 11.0:
            is_lean_bwd = True

        lateral_offset = abs(mid_sh_x - mid_hip_x) / torso_len
        if lateral_offset > 0.24:
            is_sway = True

    if is_lean_fwd:
        state["lean_fwd_frames"] += 1
        state["lean_bwd_frames"] = 0
        state["swing_frames"] = 0
    elif is_lean_bwd:
        state["lean_bwd_frames"] += 1
        state["lean_fwd_frames"] = 0
        state["swing_frames"] = 0
    elif is_sway:
        state["swing_frames"] += 1
        state["lean_fwd_frames"] = 0
        state["lean_bwd_frames"] = 0
    else:
        state["lean_fwd_frames"] = 0
        state["lean_bwd_frames"] = 0
        state["swing_frames"] = 0

    if state["lean_fwd_frames"] >= 5:
        active_errors.append("leaning_forward")
    elif state["lean_bwd_frames"] >= 5:
        active_errors.append("leaning_backward")
    elif state["swing_frames"] >= 5:
        active_errors.append("swinging_body")

    # Rep state machine
    UP_THRESH = 0.045
    DOWN_THRESH = 0.020

    if state["stage"] == "down":
        if smooth_raise >= 0.030 and not active_errors:
            if not state.get("attempting_rep", False):
                state["attempting_rep"] = True
                state["rep_start_time"] = now
            state["max_raise"] = max(state.get("max_raise", 0.0), smooth_raise)

        if smooth_raise >= UP_THRESH and not active_errors:
            state["stage"] = "up"
            state["rep_state"] = "up"
            state["rep_start_time"] = state.get("rep_start_time", now)
            state["max_raise"] = max(state.get("max_raise", 0.0), smooth_raise)
            state["rep_has_error"] = False
            state["idle_start_time"] = now
            state["attempting_rep"] = False
        elif state.get("attempting_rep", False) and smooth_raise <= DOWN_THRESH:
            if state.get("max_raise", 0.0) >= 0.030:
                state["override_error"] = "incomplete_rep"
                state["override_frames"] = 14
            state["attempting_rep"] = False
            state["max_raise"] = 0.0
            state.pop("rep_start_time", None)

    elif state["stage"] == "up":
        state["idle_start_time"] = now
        state["max_raise"] = max(state.get("max_raise", 0.0), smooth_raise)
        if len(active_errors) > 0:
            state["rep_has_error"] = True

        if smooth_raise <= DOWN_THRESH:
            state["stage"] = "down"
            state["rep_state"] = "down"
            rep_dur = now - state.get("rep_start_time", now - 1.2)
            if state.get("max_raise", 0.0) < 0.052:
                state["override_error"] = "incomplete_rep"
                state["override_frames"] = 14
            elif rep_dur < 0.50:
                state["override_error"] = "too_fast"
                state["override_frames"] = 14
            else:
                state["reps"] += 1
                if state.get("rep_has_error", False) and active_errors:
                    state["override_error"] = active_errors[0]
                else:
                    state["override_error"] = "good_form"
                state["override_frames"] = 14
            state.pop("rep_start_time", None)
            state["max_raise"] = 0.0
            state["attempting_rep"] = False

    # Resolve final prediction list
    if state["override_frames"] > 0:
        final_prediction = [state["override_error"]]
        state["override_frames"] -= 1
    elif active_errors:
        final_prediction = active_errors
        state["idle_start_time"] = now
    elif state["stage"] == "up" or smooth_raise > 0.030:
        final_prediction = ["good_form"]
        state["idle_start_time"] = now
    elif now - state["idle_start_time"] > 4.5:
        final_prediction = ["lazy_idling"]
    else:
        final_prediction = ["idling"]

    return state, final_prediction
