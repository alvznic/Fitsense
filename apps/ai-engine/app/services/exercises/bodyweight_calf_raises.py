"""
Bodyweight Calf Raises Exercise Module
======================================
Clinical-grade configuration, real-time biomechanics form analyzer,
and rep counter for standing bodyweight calf raises targeting the
gastrocnemius and soleus. Supports front, 45-degree, and side camera views.
"""

import time
import sys
import os

sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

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


def analyze_form(pose_landmarks, state: dict, current_prediction: str):
    """
    Analyzes Bodyweight Calf Raises form and counts repetitions.
    Tracks coordinated plantarflexion (ankle/heel/knee rise relative to grounded toes)
    and vertical hip/shoulder elevation while enforcing straight knee alignment.
    Supports both front-facing and side-profile camera angles.
    Returns (state, final_prediction).
    """
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
    if "idle_start_time" not in state:
        state["idle_start_time"] = now
    if "rep_state" not in state:
        state["rep_state"] = "down"
    if "stage" not in state:
        state["stage"] = "down"

    if len(pose_landmarks) <= 30:
        state["idle_start_time"] = now
        return state, ["not_ready"]

    nose = pose_landmarks[0]
    l_sh, r_sh = pose_landmarks[11], pose_landmarks[12]
    l_hip, r_hip = pose_landmarks[23], pose_landmarks[24]
    l_knee, r_knee = pose_landmarks[25], pose_landmarks[26]
    l_ank, r_ank = pose_landmarks[27], pose_landmarks[28]
    l_heel, r_heel = pose_landmarks[29], pose_landmarks[30]
    l_toe, r_toe = pose_landmarks[31], pose_landmarks[32]

    # 1. Visibility Checks (Supports both front view and side view where one leg occludes the other)
    upper_vis = max(min(l_sh.visibility, l_hip.visibility), min(r_sh.visibility, r_hip.visibility))
    if upper_vis < 0.45:
        state["idle_start_time"] = now
        return state, ["not_ready"]

    left_leg_vis = min(l_knee.visibility, l_ank.visibility)
    right_leg_vis = min(r_knee.visibility, r_ank.visibility)
    if max(left_leg_vis, right_leg_vis) < 0.35:
        state["idle_start_time"] = now
        return state, ["legs_hidden"]

    # 2. Geometric Reference Points (Visibility-weighted for side-view resilience)
    mid_sh_x = (l_sh.x + r_sh.x) / 2.0
    mid_sh_y = (l_sh.y + r_sh.y) / 2.0
    mid_hip_x = (l_hip.x + r_hip.x) / 2.0
    mid_hip_y = (l_hip.y + r_hip.y) / 2.0

    if left_leg_vis >= 0.45 and right_leg_vis >= 0.45:
        mid_knee_y = (l_knee.y + r_knee.y) / 2.0
        mid_ank_x = (l_ank.x + r_ank.x) / 2.0
        mid_ank_y = (l_ank.y + r_ank.y) / 2.0
        mid_heel_y = (l_heel.y + r_heel.y) / 2.0
        mid_toe_y = (l_toe.y + r_toe.y) / 2.0
        knee_angle = (calculate_angle(l_hip, l_knee, l_ank) + calculate_angle(r_hip, r_knee, r_ank)) / 2.0
    elif left_leg_vis >= right_leg_vis:
        mid_knee_y = l_knee.y
        mid_ank_x = l_ank.x
        mid_ank_y = l_ank.y
        mid_heel_y = l_heel.y
        mid_toe_y = l_toe.y
        knee_angle = calculate_angle(l_hip, l_knee, l_ank)
    else:
        mid_knee_y = r_knee.y
        mid_ank_x = r_ank.x
        mid_ank_y = r_ank.y
        mid_heel_y = r_heel.y
        mid_toe_y = r_toe.y
        knee_angle = calculate_angle(r_hip, r_knee, r_ank)

    torso_len = max(0.12, abs(mid_hip_y - mid_sh_y))

    # Plantarflexion gap: vertical distance between grounded toes and ankle/heel
    toe_ank_gap = mid_toe_y - mid_ank_y
    toe_heel_gap = mid_toe_y - mid_heel_y

    # 3. Initialize & Adapt Resting Standing Baseline
    if "baseline_ank_y" not in state:
        state["baseline_ank_y"] = mid_ank_y
        state["baseline_knee_y"] = mid_knee_y
        state["baseline_hip_y"] = mid_hip_y
        state["baseline_sh_y"] = mid_sh_y
        state["baseline_toe_ank_gap"] = toe_ank_gap
        state["baseline_toe_heel_gap"] = toe_heel_gap
        state["baseline_torso_len"] = torso_len

    prev_hip_y = state.get("prev_hip_y", mid_hip_y)
    hip_vel = abs(mid_hip_y - prev_hip_y)
    state["prev_hip_y"] = mid_hip_y

    # Reset baseline if user steps significantly closer/further from camera
    if abs(torso_len - state["baseline_torso_len"]) / max(0.12, state["baseline_torso_len"]) > 0.20:
        state["baseline_ank_y"] = mid_ank_y
        state["baseline_knee_y"] = mid_knee_y
        state["baseline_hip_y"] = mid_hip_y
        state["baseline_sh_y"] = mid_sh_y
        state["baseline_toe_ank_gap"] = toe_ank_gap
        state["baseline_toe_heel_gap"] = toe_heel_gap
        state["baseline_torso_len"] = torso_len
        state["rep_state"] = "down"
        state["stage"] = "down"
        state["smooth_raise"] = 0.0

    # If user is standing with straight knees at a lower position than initial baseline
    # (e.g., tracking started while already on toes), quickly lock baseline to floor level.
    if knee_angle > 155 and mid_hip_y > state["baseline_hip_y"] and mid_ank_y >= state["baseline_ank_y"] - 0.01:
        state["baseline_ank_y"] = 0.65 * state["baseline_ank_y"] + 0.35 * mid_ank_y
        state["baseline_knee_y"] = 0.65 * state["baseline_knee_y"] + 0.35 * mid_knee_y
        state["baseline_hip_y"] = 0.65 * state["baseline_hip_y"] + 0.35 * mid_hip_y
        state["baseline_sh_y"] = 0.65 * state["baseline_sh_y"] + 0.35 * mid_sh_y
        state["baseline_toe_ank_gap"] = 0.65 * state["baseline_toe_ank_gap"] + 0.35 * toe_ank_gap
        state["baseline_toe_heel_gap"] = 0.65 * state["baseline_toe_heel_gap"] + 0.35 * toe_heel_gap
    elif state.get("rep_state", "down") == "down" and knee_angle > 154 and hip_vel < 0.008:
        if mid_hip_y >= state["baseline_hip_y"] - 0.006:
            state["baseline_ank_y"] = 0.90 * state["baseline_ank_y"] + 0.10 * mid_ank_y
            state["baseline_knee_y"] = 0.90 * state["baseline_knee_y"] + 0.10 * mid_knee_y
            state["baseline_hip_y"] = 0.90 * state["baseline_hip_y"] + 0.10 * mid_hip_y
            state["baseline_sh_y"] = 0.90 * state["baseline_sh_y"] + 0.10 * mid_sh_y
            state["baseline_toe_ank_gap"] = 0.90 * state["baseline_toe_ank_gap"] + 0.10 * toe_ank_gap
            state["baseline_toe_heel_gap"] = 0.90 * state["baseline_toe_heel_gap"] + 0.10 * toe_heel_gap
            state["baseline_torso_len"] = 0.92 * state["baseline_torso_len"] + 0.08 * torso_len
        else:
            state["baseline_ank_y"] = 0.994 * state["baseline_ank_y"] + 0.006 * mid_ank_y
            state["baseline_knee_y"] = 0.994 * state["baseline_knee_y"] + 0.006 * mid_knee_y
            state["baseline_hip_y"] = 0.994 * state["baseline_hip_y"] + 0.006 * mid_hip_y
            state["baseline_sh_y"] = 0.994 * state["baseline_sh_y"] + 0.006 * mid_sh_y
            state["baseline_toe_ank_gap"] = 0.994 * state["baseline_toe_ank_gap"] + 0.006 * toe_ank_gap
            state["baseline_toe_heel_gap"] = 0.994 * state["baseline_toe_heel_gap"] + 0.006 * toe_heel_gap

    # 4. Compute Normalized Calf Raise Elevation
    # In MediaPipe, smaller Y means higher up on screen
    ank_lift_norm = max(0.0, (state["baseline_ank_y"] - mid_ank_y) / torso_len)
    knee_lift_norm = max(0.0, (state["baseline_knee_y"] - mid_knee_y) / torso_len)
    hip_lift_norm = max(0.0, (state["baseline_hip_y"] - mid_hip_y) / torso_len)
    sh_lift_norm = max(0.0, (state["baseline_sh_y"] - mid_sh_y) / torso_len)
    plantar_ank_norm = max(0.0, (toe_ank_gap - state["baseline_toe_ank_gap"]) / torso_len)
    plantar_heel_norm = max(0.0, (toe_heel_gap - state["baseline_toe_heel_gap"]) / torso_len)

    # Cap shoulder lift by hip lift so shoulder shrugging cannot masquerade as whole-body calf elevation
    effective_sh_lift = min(sh_lift_norm, hip_lift_norm * 1.15)
    upper_column_lift = 0.60 * hip_lift_norm + 0.40 * effective_sh_lift
    lower_ankle_lift = max(ank_lift_norm, plantar_ank_norm, plantar_heel_norm)
    lower_plantar_lift = max(lower_ankle_lift, knee_lift_norm)

    # Require straight knees AND genuine ankle/plantar + hip upward lift
    if knee_angle < 146 or hip_lift_norm < 0.018 or lower_ankle_lift < 0.018:
        raw_raise = 0.0
    else:
        raw_raise = 0.45 * lower_plantar_lift + 0.55 * upper_column_lift

    prev_smooth = state.get("smooth_raise", raw_raise)
    smooth_raise = 0.50 * raw_raise + 0.50 * prev_smooth
    state["smooth_raise"] = smooth_raise

    # 5. Form & Posture Checks (Debounced)
    is_knees_bent_frame = (knee_angle < 148) and (mid_hip_y > state["baseline_hip_y"] + 0.025 * torso_len)
    state["knees_bent_frames"] = state.get("knees_bent_frames", 0) + 1 if is_knees_bent_frame else 0
    is_knees_bent = state["knees_bent_frames"] >= 5

    # Torso lean / sway checks
    torso_dx = abs(mid_sh_x - mid_hip_x) / torso_len
    ank_sh_dx = abs(mid_sh_x - mid_ank_x) / torso_len
    torso_ratio = torso_len / max(0.12, state.get("baseline_torso_len", torso_len))
    nose_sh_gap = (mid_sh_y - nose.y) / torso_len

    is_leaning_forward_frame = (torso_ratio < 0.76 and nose_sh_gap < 0.42) or (torso_dx > 0.34 and nose.y > l_sh.y - 0.08 * torso_len)
    is_leaning_backward_frame = (torso_dx > 0.34 and nose_sh_gap > 0.82)

    state["lean_fwd_frames"] = state.get("lean_fwd_frames", 0) + 1 if is_leaning_forward_frame else 0
    state["lean_bwd_frames"] = state.get("lean_bwd_frames", 0) + 1 if is_leaning_backward_frame else 0
    is_leaning_forward = state["lean_fwd_frames"] >= 6
    is_leaning_backward = state["lean_bwd_frames"] >= 6

    prev_hip_x = state.get("prev_hip_x", mid_hip_x)
    hip_lateral_vel = abs(mid_hip_x - prev_hip_x) / torso_len
    state["prev_hip_x"] = mid_hip_x
    is_swinging_frame = (hip_lateral_vel > 0.14) or (ank_sh_dx > 0.42)
    state["swing_frames"] = state.get("swing_frames", 0) + 1 if is_swinging_frame else 0
    is_swinging = state["swing_frames"] >= 5

    is_active = smooth_raise > 0.032 or state.get("rep_state", "down") == "up" or state.get("attempting_rep", False)

    current_violations = []
    if is_knees_bent:
        current_violations.append("knees_bent")
    elif is_active:
        if is_swinging:
            current_violations.append("swinging_body")
        elif is_leaning_forward:
            current_violations.append("leaning_forward")
        elif is_leaning_backward:
            current_violations.append("leaning_backward")

    if current_violations:
        state["rep_has_error"] = True

    # 6. Rep Counting State Machine
    PEAK_THRESHOLD = 0.068
    BOTTOM_THRESHOLD = 0.036
    ATTEMPT_THRESHOLD = 0.042

    if state["rep_state"] == "down":
        if smooth_raise > ATTEMPT_THRESHOLD and not is_knees_bent:
            if not state.get("attempting_rep", False):
                state["attempting_rep"] = True
                state["rep_start_time"] = now
            state["max_raise"] = max(state.get("max_raise", 0.0), smooth_raise)

        if smooth_raise >= PEAK_THRESHOLD and not is_knees_bent:
            state["up_confirm_frames"] = state.get("up_confirm_frames", 0) + 1
            if state["up_confirm_frames"] >= 2:
                state["rep_state"] = "up"
                state["stage"] = "up"
                state["down_confirm_frames"] = 0
                state["rep_has_error"] = len(current_violations) > 0
                state["idle_start_time"] = now
        else:
            state["up_confirm_frames"] = 0
            if state.get("attempting_rep", False) and smooth_raise < 0.024:
                if state.get("max_raise", 0.0) > 0.044:
                    state["Feedback_override"] = "incomplete_rep"
                    state["override_time"] = now
                state["attempting_rep"] = False
                state["max_raise"] = 0.0

    elif state["rep_state"] == "up":
        state["idle_start_time"] = now
        state["max_raise"] = max(state.get("max_raise", 0.0), smooth_raise)

        if smooth_raise <= BOTTOM_THRESHOLD:
            state["down_confirm_frames"] = state.get("down_confirm_frames", 0) + 1
            if state["down_confirm_frames"] >= 2:
                state["rep_state"] = "down"
                state["stage"] = "down"
                state["up_confirm_frames"] = 0
                state["attempting_rep"] = False
                state["max_raise"] = 0.0

                rep_duration = now - state.get("rep_start_time", now - 1.5)
                if rep_duration < 0.50:
                    state["Feedback_override"] = "too_fast"
                    state["override_time"] = now
                else:
                    state["reps"] = state.get("reps", 0) + 1
                    state["Feedback_override"] = "good_form"
                    state["override_time"] = now
                state["rep_has_error"] = False
        else:
            state["down_confirm_frames"] = 0

    # 7. Final Feedback Priority Resolution
    if "Feedback_override" in state and (now - state.get("override_time", 0) < 1.4):
        if state["Feedback_override"] in ["incomplete_rep", "too_fast"] and not current_violations:
            return state, [state["Feedback_override"]]

    if current_violations:
        state["idle_start_time"] = now
        return state, current_violations

    if state["rep_state"] == "up" or smooth_raise > 0.036:
        state["idle_start_time"] = now
        return state, ["good_form"]

    if "Feedback_override" in state and state["Feedback_override"] == "good_form" and (now - state.get("override_time", 0) < 1.2):
        return state, ["good_form"]

    if now - state["idle_start_time"] > 5.0:
        return state, ["lazy_idling"]
    return state, ["idling"]
