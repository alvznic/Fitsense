"""
Dumbbell Shrugs Exercise Module
===============================
Clinical-grade configuration, real-time biomechanics form analyzer,
and forgiving rep counter for dumbbell shrugs targeting the upper trapezius.
Includes debounced directional posture checks (leaning forward / backward)
with strict anti-spam rate limiting.
"""

import time
import math
import sys
import os

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "dumbbell_shrugs"
DISPLAY_NAME = "Dumbbell Shrugs"

# Voice Feedback
FEEDBACK_MESSAGES = {
    "good_form": "Great shrug! Squeeze your traps at the top.",
    "idling": "Let's do some dumbbell shrugs! Shrug your shoulders toward your ears.",
    "lazy_idling": "Start your dumbbell shrugs now!",
    "bent_arms": "Keep your arms down and mostly straight!",
    "swinging_body": "Stop swinging your body! Stand straight.",
    "leaning_forward": "Stand up straight, don't lean forward!",
    "leaning_backward": "Keep your back straight, don't lean backward!",
    "uneven_shrug": "Shrug both shoulders up evenly!",
    "incomplete_rep": "Shrug all the way up towards your ears!",
    "too_fast": "Slow down and pause at the top!",
    "not_ready": "Please face the camera to start!",
    "arms_hidden": "Please step back so your arms and shoulders are visible!"
}

# HUD Colors (BGR)
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),         # Green
    "idling": (150, 150, 150),        # Gray
    "lazy_idling": (150, 150, 150),   # Gray
    "bent_arms": (0, 165, 255),       # Orange
    "swinging_body": (0, 0, 255),     # Red
    "leaning_forward": (0, 0, 255),   # Red
    "leaning_backward": (0, 0, 255),  # Red
    "uneven_shrug": (0, 165, 255),    # Orange
    "incomplete_rep": (0, 255, 255),  # Yellow
    "too_fast": (0, 0, 255),          # Red
    "not_ready": (0, 0, 0),           # Black
    "arms_hidden": (0, 0, 255)        # Red
}


class DummyPoint:
    def __init__(self, x, y):
        self.x = x
        self.y = y


class DummyPoint3D:
    def __init__(self, x, y, z):
        self.x = x
        self.y = y
        self.z = z


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Real-time biomechanics form analysis and rep counter for Dumbbell Shrugs.
    Features debounced posture evaluation to prevent feedback spam,
    protected baselines immune to bad-posture poisoning, and forgiving rep counting.
    """
    now = time.time()

    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "down"
        state["last_rep_time"] = now
        state["is_rep_valid"] = True
        state["last_error"] = None
        state["override_error"] = None
        state["override_frames"] = 0
        state["both_arms_warning"] = False
        state["idling_start"] = None
        state["baseline_dist"] = None
        state["shoulder_hip_baseline"] = None
        state["torso_baseline"] = None
        state["lean_baseline"] = None
        state["max_rep_delta"] = 0.0
        # Anti-spam persistence & cooldown counters
        state["lean_fwd_frames"] = 0
        state["lean_bwd_frames"] = 0
        state["bent_arms_frames"] = 0
        state["swing_frames"] = 0
        state["last_posture_warn_time"] = 0.0
        state["last_arm_warn_time"] = 0.0
        state["last_swing_warn_time"] = 0.0

    if len(pose_landmarks) <= 24:
        return state, "not_ready"

    # Landmark aliases
    nose = pose_landmarks[0]
    lear = pose_landmarks[7]
    rear = pose_landmarks[8]
    ls, rs = pose_landmarks[11], pose_landmarks[12]
    le, re = pose_landmarks[13], pose_landmarks[14]
    lw, rw = pose_landmarks[15], pose_landmarks[16]
    lh, rh = pose_landmarks[23], pose_landmarks[24]

    # 1. Camera Framing & Readiness Checks
    if ls.visibility < 0.28 or rs.visibility < 0.28:
        return state, "not_ready"

    shoulder_width = calculate_distance(ls, rs)
    torso_height = calculate_distance(ls, lh)
    ratio = shoulder_width / (torso_height + 0.0001)

    # User standing sideways or turned away
    if nose.visibility < 0.28 or ratio < 0.32:
        return state, "not_ready"

    # Upper limbs visibility (forgiving 0.22 threshold to prevent dropped tracking)
    left_vis = (ls.visibility > 0.22 and le.visibility > 0.22 and lw.visibility > 0.22)
    right_vis = (rs.visibility > 0.22 and re.visibility > 0.22 and rw.visibility > 0.22)
    if not (left_vis and right_vis):
        state["both_arms_warning"] = True
        return state, "arms_hidden"

    state["both_arms_warning"] = False

    # 2. Reference Points for Shrug Elevation
    avg_s_y = (ls.y + rs.y) / 2.0
    avg_h_y = (lh.y + rh.y) / 2.0
    torso_h = max(abs(avg_s_y - avg_h_y), 0.15)

    if lear.visibility > 0.25 and rear.visibility > 0.25:
        ear_y = (lear.y + rear.y) / 2.0
        l_ear_y = lear.y
        r_ear_y = rear.y
    else:
        ear_y = nose.y
        l_ear_y = nose.y
        r_ear_y = nose.y

    # Normalized ear-to-shoulder vertical distance (smaller = shoulders raised toward ears)
    norm_dist = (avg_s_y - ear_y) / torso_h
    l_norm_dist = (ls.y - l_ear_y) / torso_h
    r_norm_dist = (rs.y - r_ear_y) / torso_h

    # Adaptive baseline: in resting 'down' state, smoothly track relaxed shoulder baseline
    if state["stage"] == "down":
        if state["baseline_dist"] is None:
            state["baseline_dist"] = norm_dist
        else:
            state["baseline_dist"] = state["baseline_dist"] * 0.90 + norm_dist * 0.10
    else:
        # During upward shrug, preserve baseline with minimal drift
        if norm_dist > state["baseline_dist"]:
            state["baseline_dist"] = state["baseline_dist"] * 0.96 + norm_dist * 0.04
        else:
            state["baseline_dist"] = state["baseline_dist"] * 0.999 + norm_dist * 0.001

    shrug_delta = state["baseline_dist"] - norm_dist
    l_shrug_delta = state["baseline_dist"] - l_norm_dist
    r_shrug_delta = state["baseline_dist"] - r_norm_dist

    # Verify actual upward shoulder displacement relative to hips (immune to head nodding)
    torso_len = avg_h_y - avg_s_y
    if state.get("shoulder_hip_baseline") is None:
        state["shoulder_hip_baseline"] = torso_len
    elif state["stage"] == "down":
        state["shoulder_hip_baseline"] = state["shoulder_hip_baseline"] * 0.95 + torso_len * 0.05

    shoulder_lift = (torso_len - state["shoulder_hip_baseline"]) / torso_h

    # Track maximum shrug elevation reached during current repetition
    if state["stage"] == "up":
        if shrug_delta > state["max_rep_delta"]:
            state["max_rep_delta"] = shrug_delta

    # Wrists must hang down near/below hips during a shrug (not curled or lifted)
    wrists_down = (lw.y > lh.y - 0.08) and (rw.y > rh.y - 0.08)

    # An actual shrug requires genuine upward scapular elevation:
    # 1. Ears-to-shoulders contraction (shrug_delta > 0.048)
    # 2. Both shoulders participating (l_shrug_delta > 0.030 and r_shrug_delta > 0.030)
    # 3. True upward lift of shoulders relative to hips (shoulder_lift > 0.015), immune to head nod
    # 4. Arms hanging down (wrists_down)
    is_actively_shrugging = (
        shrug_delta > 0.048 and
        l_shrug_delta > 0.030 and
        r_shrug_delta > 0.030 and
        shoulder_lift > 0.015 and
        wrists_down
    )

    # 3. Biomechanics & Posture Form Rules
    active_errors = []

    # Rule A: Arm Form (Arms must hang DOWN and stay mostly straight, not flared)
    l_elbow_angle = calculate_angle(ls, le, lw)
    r_elbow_angle = calculate_angle(rs, re, rw)

    shoulder_w = max(calculate_distance(ls, rs), 0.15)
    elbow_w = calculate_distance(le, re)
    l_flare = abs(le.x - ls.x) / shoulder_w
    r_flare = abs(re.x - rs.x) / shoulder_w

    # Trigger when flaring arms out, excessively bending elbows, or lifting hands up
    is_flared = (elbow_w > shoulder_w * 1.32) or (l_flare > 0.30) or (r_flare > 0.30)
    is_bent = (l_elbow_angle < 148.0) or (r_elbow_angle < 148.0)
    is_hands_up = (lw.y < lh.y - 0.06) or (rw.y < rh.y - 0.06)

    is_arm_fault = is_bent or is_flared or is_hands_up

    if is_arm_fault:
        state["bent_arms_frames"] = state.get("bent_arms_frames", 0) + 1
    else:
        state["bent_arms_frames"] = 0
        if state.get("override_error") == "bent_arms":
            state["override_frames"] = 0
            state["override_error"] = None

    if state.get("bent_arms_frames", 0) >= 5:
        active_errors.append("bent_arms")
        if now - state.get("last_arm_warn_time", 0.0) > 6.0:
            state["last_arm_warn_time"] = now

    # Rule B: Directional Torso Leaning (Pitch in Y-Z plane)
    avg_s_z = (ls.z + rs.z) / 2.0
    avg_h_z = (lh.z + rh.z) / 2.0

    v_left_yz = DummyPoint3D(0, lh.y - 1.0, lh.z)
    lh_yz = DummyPoint3D(0, lh.y, lh.z)
    ls_yz = DummyPoint3D(0, ls.y, ls.z)

    v_right_yz = DummyPoint3D(0, rh.y - 1.0, rh.z)
    rh_yz = DummyPoint3D(0, rh.y, rh.z)
    rs_yz = DummyPoint3D(0, rs.y, rs.z)

    l_torso_lean = calculate_angle_3d(v_left_yz, lh_yz, ls_yz)
    r_torso_lean = calculate_angle_3d(v_right_yz, rh_yz, rs_yz)
    avg_torso_lean = (l_torso_lean + r_torso_lean) / 2.0

    # PROTECTED BASELINE: Only calibrate during calm, upright rest.
    # Recovers automatically if user shifted or picked up dumbbells from the floor.
    if state.get("lean_baseline") is None:
        state["lean_baseline"] = avg_torso_lean
    elif state["stage"] == "down":
        if abs(avg_torso_lean - state["lean_baseline"]) > 16.0:
            state["lean_baseline"] = state["lean_baseline"] * 0.88 + avg_torso_lean * 0.12
        else:
            state["lean_baseline"] = state["lean_baseline"] * 0.98 + avg_torso_lean * 0.02

    lean_deviation = abs(avg_torso_lean - state["lean_baseline"])
    z_diff = avg_s_z - avg_h_z

    # Forward lean: shoulders in front of hips (z_diff < -0.04) and pitch deviation > 14.0
    # Backward lean: shoulders behind hips (z_diff > 0.04) and pitch deviation > 12.0
    is_leaning_fwd = (z_diff < -0.04 and lean_deviation > 14.0)
    is_leaning_bwd = (z_diff > 0.04 and lean_deviation > 12.0)

    if is_leaning_fwd:
        state["lean_fwd_frames"] = state.get("lean_fwd_frames", 0) + 1
        state["lean_bwd_frames"] = 0
    elif is_leaning_bwd:
        state["lean_bwd_frames"] = state.get("lean_bwd_frames", 0) + 1
        state["lean_fwd_frames"] = 0
    else:
        # Immediate reset when posture is upright
        state["lean_fwd_frames"] = 0
        state["lean_bwd_frames"] = 0
        if state.get("override_error") in ["leaning_forward", "leaning_backward"]:
            state["override_frames"] = 0
            state["override_error"] = None

    if state.get("lean_fwd_frames", 0) >= 6:
        active_errors.append("leaning_forward")
        if now - state.get("last_posture_warn_time", 0.0) > 6.0:
            state["last_posture_warn_time"] = now
    elif state.get("lean_bwd_frames", 0) >= 6:
        active_errors.append("leaning_backward")
        if now - state.get("last_posture_warn_time", 0.0) > 6.0:
            state["last_posture_warn_time"] = now

    # Rule C: Torso Sway / Lateral Body Swing (Rock-solid spine vector)
    # Uses midpoint of hips to midpoint of shoulders to eliminate false triggers
    # from dumbbell occlusion around hips and scapular elevation during shrugs.
    mid_hip_x = (lh.x + rh.x) / 2.0
    mid_hip_y = (lh.y + rh.y) / 2.0
    mid_shoulder_x = (ls.x + rs.x) / 2.0
    mid_shoulder_y = (ls.y + rs.y) / 2.0

    dx = mid_shoulder_x - mid_hip_x
    dy = mid_shoulder_y - mid_hip_y
    spine_sway_angle = abs(math.degrees(math.atan2(dx, -dy))) if dy != 0 else 0.0

    if state.get("torso_baseline") is None:
        state["torso_baseline"] = spine_sway_angle
    elif state["stage"] == "down":
        if abs(spine_sway_angle - state["torso_baseline"]) > 10.0:
            state["torso_baseline"] = state["torso_baseline"] * 0.85 + spine_sway_angle * 0.15
        else:
            state["torso_baseline"] = state["torso_baseline"] * 0.98 + spine_sway_angle * 0.02

    torso_dev = abs(spine_sway_angle - state["torso_baseline"])
    if torso_dev > 18.0:
        state["swing_frames"] = state.get("swing_frames", 0) + 1
    else:
        # Immediate reset when torso is stable / upright
        state["swing_frames"] = 0
        if state.get("override_error") == "swinging_body":
            state["override_frames"] = 0
            state["override_error"] = None

    # Anti-spam: Require 18 consecutive frames (~0.6s) of sustained sway
    # and ONLY trigger feedback once per 8 seconds!
    if state.get("swing_frames", 0) >= 18:
        if now - state.get("last_swing_warn_time", 0.0) > 8.0:
            active_errors.append("swinging_body")
            state["last_swing_warn_time"] = now

    # Rule D: Uneven Shrug (one shoulder significantly higher than the other)
    if shrug_delta > 0.038 and abs(l_shrug_delta - r_shrug_delta) > 0.10:
        active_errors.append("uneven_shrug")

    # 4. Form Verdict & HUD Feedback
    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]
        final_prediction = active_errors
        state["idling_start"] = None
    elif is_actively_shrugging or shrug_delta > 0.035:
        # User is actively contracting traps with good form
        final_prediction = ["good_form"]
        state["idling_start"] = None
    else:
        # User is resting between reps
        if state.get("idling_start") is None:
            state["idling_start"] = now
            final_prediction = [current_prediction]
        elif now - state["idling_start"] > 3.0:
            final_prediction = ["lazy_idling"]
        else:
            final_prediction = [current_prediction]

    # 5. Stage Transitions & Rep Counting (Only counts when actually shrugging)
    UP_THRESHOLD = 0.048
    DOWN_THRESHOLD = 0.022

    if is_actively_shrugging:
        if state["stage"] == "down":
            state["stage"] = "up"
            state["max_rep_delta"] = shrug_delta

    elif shrug_delta < DOWN_THRESHOLD:
        if state["stage"] == "up":
            # Finishing contraction cycle back to neutral
            rep_elapsed = now - state["last_rep_time"]

            # Only count if user achieved genuine shrug contraction
            if state["max_rep_delta"] < 0.042:
                state["override_error"] = "incomplete_rep"
                state["override_frames"] = 15
            else:
                # Always increment rep count upon completing contraction cycle
                state["reps"] += 1
                state["rep_count"] = state["reps"]
                print(f"  >> Dumbbell shrug rep counted! Total: {state['reps']}", flush=True)

                # Pace and form coaching without swallowing completed rep
                if rep_elapsed < 0.70:
                    state["override_error"] = "too_fast"
                    state["override_frames"] = 15
                elif not state["is_rep_valid"] and state.get("last_error"):
                    # Only override with error if fault is actively ongoing
                    if state.get("last_error") == "swinging_body" and state.get("swing_frames", 0) == 0:
                        pass
                    elif state.get("last_error") == "bent_arms" and state.get("bent_arms_frames", 0) == 0:
                        pass
                    else:
                        state["override_error"] = state["last_error"]
                        state["override_frames"] = 15

            state["last_rep_time"] = now
            state["stage"] = "down"
            state["is_rep_valid"] = True
            state["last_error"] = None
            state["max_rep_delta"] = 0.0

    # 6. Apply Transient Overrides (e.g. too_fast, incomplete_rep)
    if state["override_frames"] > 0:
        final_prediction = [state["override_error"]]
        state["override_frames"] -= 1

    if not isinstance(final_prediction, list):
        final_prediction = [final_prediction]

    return state, final_prediction
