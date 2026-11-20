"""
Dumbbell Hammer Curls Exercise Module
====================================
Isolated configuration and rep-counting logic for Dumbbell Hammer Curls.
In a hammer curl, dumbbells are held with a neutral grip (palms facing inward,
thumbs pointing upwards). Palms are NOT required or expected to face up.

Biomechanical checks:
- Strict arm extension and flexion range of motion
- Elbow pin check (preventing elbows flaring outward)
- Torso stability (preventing swinging and cheating with momentum)
- Shoulder depression (preventing shoulder shrugging)
- Wrist neutrality
"""

import time
import sys
import os

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "dumbbell_hammer_curls"
DISPLAY_NAME = "Dumbbell Hammer Curls"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Good form! Keep it up!",
    "elbows_flaring": "Keep your elbows pinned to your sides!",
    "swinging_body": "Stop swinging your body! Use strict form.",
    "bad_posture": "Stand straight! Keep your chest up!",
    "shoulder_shrugging": "Keep your shoulders down and relaxed!",
    "incomplete_curl": "Curl all the way up!",
    "incomplete_extension": "Extend your arms all the way down! And curl all the way up.",
    "bad_wrist_posture": "Keep your wrists straight!",
    "too_fast": "Slow down your reps!",
    "idling": "Start your hammer curls! Keep posture straight, neutral grip, and elbows close to body.",
    "not_ready": "Please face the camera to start!",
    "arms_hidden": "Please step back to show your full arms!"
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),         # Green
    "elbows_flaring": (0, 100, 255),  # Orange
    "swinging_body": (0, 0, 255),     # Red
    "bad_posture": (255, 0, 0),       # Blue
    "shoulder_shrugging": (128, 0, 128), # Purple
    "incomplete_curl": (0, 255, 255), # Yellow
    "incomplete_extension": (0, 255, 255), # Yellow
    "bad_wrist_posture": (0, 165, 255), # Orange
    "too_fast": (0, 0, 255),          # Red
    "idling": (150, 150, 150),        # Gray
    "not_ready": (0, 0, 0),           # Black / Hidden
    "arms_hidden": (0, 0, 255)        # Red
}


class DummyPoint:
    def __init__(self, x, y):
        self.x = x
        self.y = y


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Form analysis and rep-counting for Dumbbell Hammer Curls.
    Accepts neutral grip (palms facing each other) naturally without demanding palms up.
    Suppresses bad rep increments and avoids spammy audio/visual feedback.
    """
    if "reps" not in state:
        state["reps"] = 0
        state["stage"] = "idle"  # Must fully extend first before counting
        state["both_arms_warning"] = False
        state["last_rep_time"] = time.time()
        state["min_angle"] = 180.0
        state["max_angle"] = 0.0
        state["shoulder_baseline"] = None
        state["torso_baseline"] = None
        state["depth_baseline"] = None
        state["override_error"] = None
        state["override_frames"] = 0
        state["is_rep_valid"] = True
        state["last_error"] = None

    final_prediction = current_prediction

    if len(pose_landmarks) <= 24:  # Need hips (23, 24)
        return state, final_prediction

    # Landmarks
    ls, le, lw, l_index = pose_landmarks[11], pose_landmarks[13], pose_landmarks[15], pose_landmarks[19]
    rs, re, rw, r_index = pose_landmarks[12], pose_landmarks[14], pose_landmarks[16], pose_landmarks[20]
    lh, rh = pose_landmarks[23], pose_landmarks[24]

    # Lowered visibility threshold to 0.1 for arm flexion occlusion
    left_vis = (ls.visibility > 0.1 and le.visibility > 0.1 and lw.visibility > 0.1)
    right_vis = (rs.visibility > 0.1 and re.visibility > 0.1 and rw.visibility > 0.1)

    if not (left_vis and right_vis):
        state["both_arms_warning"] = True
        return state, "arms_hidden"
    
    state["both_arms_warning"] = False

    # Joint angles
    l_elbow_angle = calculate_angle(ls, le, lw)
    r_elbow_angle = calculate_angle(rs, re, rw)
    avg_elbow_angle = (l_elbow_angle + r_elbow_angle) / 2.0

    # User alignment check
    nose = pose_landmarks[0]
    shoulder_width = calculate_distance(ls, rs)
    torso_height = calculate_distance(ls, lh)
    ratio = shoulder_width / (torso_height + 0.0001)

    if nose.visibility < 0.4 or (ratio < 0.45 and avg_elbow_angle > 120.0):
        return state, "not_ready"

    l_wrist_angle = calculate_angle(le, lw, l_index)
    r_wrist_angle = calculate_angle(re, rw, r_index)

    # Track min/max angles for this rep
    state["min_angle"] = min(state["min_angle"], avg_elbow_angle)
    state["max_angle"] = max(state["max_angle"], avg_elbow_angle)

    # --- RULE CHECKS (Priority order) ---
    active_errors = []

    # 1. Single Arm Detected: Both arms must curl together
    if abs(l_elbow_angle - r_elbow_angle) > 30.0:
        active_errors.append("bad_posture")

    # 2. Elbows Flaring: Distance between elbows > 1.60x shoulder width
    elbow_dist = calculate_distance(le, re)
    shoulder_dist = calculate_distance(ls, rs)
    if elbow_dist > shoulder_dist * 1.60:
        active_errors.append("elbows_flaring")

    # 3. Shoulder Shrugging: Ear-to-Shoulder Distance normalized to torso height
    if len(pose_landmarks) > 8:
        l_ear, r_ear = pose_landmarks[7], pose_landmarks[8]
        l_neck_len = calculate_distance(l_ear, ls)
        r_neck_len = calculate_distance(r_ear, rs)
        avg_neck_len = (l_neck_len + r_neck_len) / 2.0
        
        ear_ratio = avg_neck_len / (torso_height + 0.0001)
        
        if state.get("ear_ratio_baseline") is None:
            state["ear_ratio_baseline"] = ear_ratio
        else:
            state["ear_ratio_baseline"] = state["ear_ratio_baseline"] * 0.999 + ear_ratio * 0.001
            
        if ear_ratio < state["ear_ratio_baseline"] * 0.84:
            active_errors.append("shoulder_shrugging")

    # 4. Body Posture & Torso Swinging
    v_left = DummyPoint(lh.x, 0)
    v_right = DummyPoint(rh.x, 0)
    l_torso_angle = calculate_angle(v_left, lh, ls)
    r_torso_angle = calculate_angle(v_right, rh, rs)
    avg_torso_angle = (l_torso_angle + r_torso_angle) / 2.0
    
    if state["torso_baseline"] is None:
        state["torso_baseline"] = avg_torso_angle
    else:
        state["torso_baseline"] = state["torso_baseline"] * 0.99 + avg_torso_angle * 0.01
        
    torso_deviation = abs(avg_torso_angle - state["torso_baseline"])
    
    if torso_deviation > 15.0:
        active_errors.append("swinging_body")   
    elif torso_deviation > 10.0:
        active_errors.append("bad_posture")     

    # 5. Wrist Position: In hammer curls, neutral grip is expected (thumbs up, palms inward).
    # Bent wrist check
    if avg_elbow_angle < 120.0:
        if not (90 < l_wrist_angle < 270) or not (90 < r_wrist_angle < 270):
            active_errors.append("bad_wrist_posture")

    # Invalidate rep if any form faults occurred
    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # --- REP COUNTING & RANGE OF MOTION ---
    # Extension (Down phase): Arms must extend beyond 145 degrees
    if min(l_elbow_angle, r_elbow_angle) > 145.0:
        if state["stage"] == "idle":
            state["stage"] = "down"
            state["is_rep_valid"] = True
            state["last_error"] = None
        elif state["stage"] == "up":
            state["last_rep_time"] = time.time()
            state["stage"] = "down"
            state["is_rep_valid"] = True
            state["last_error"] = None

    # Flexion (Up phase): Angle must drop below 85 degrees to complete curl
    if avg_elbow_angle < 85.0:
        if state["stage"] == "down":
            if abs(l_elbow_angle - r_elbow_angle) > 30.0:
                print(f"  >> Bad hammer curl rep ignored! (Single arm curl detected)", flush=True)
            elif not state.get("is_rep_valid", True):
                print(f"  >> Bad hammer curl rep ignored! (Rule Break: {state.get('last_error', 'unknown')})", flush=True)
            elif active_errors:
                print(f"  >> Bad hammer curl rep ignored! (Rule Break: {active_errors[0]})", flush=True)
            elif current_prediction not in ["good_form", "idling"]:
                print(f"  >> Bad hammer curl rep ignored! (ML Form: {current_prediction})", flush=True)
            else:
                state["reps"] += 1
                # Immediate feedback reset on successful rep
                state["override_error"] = None
                state["override_frames"] = 0
                state["is_rep_valid"] = True
                state["last_error"] = None
                final_prediction = ["good_form"]
                
                time_taken = time.time() - state["last_rep_time"]
                if time_taken < 0.6: 
                    state["override_error"] = "too_fast"
                    state["override_frames"] = 16

                state["stage"] = "up"
                state["max_angle"] = 0.0
                return state, final_prediction

            state["stage"] = "up"
            state["max_angle"] = 0.0
        
        elif state["stage"] == "up" and state["max_angle"] > 100.0:
            state["override_error"] = "incomplete_extension"
            state["override_frames"] = 16
            state["max_angle"] = 0.0

    # --- FINAL VERDICT ---
    if active_errors:
        final_prediction = active_errors
        
    if state.get("override_frames", 0) > 0:
        final_prediction = [state["override_error"]]
        state["override_frames"] -= 1

    if not isinstance(final_prediction, list):
        final_prediction = [final_prediction]

    return state, final_prediction
