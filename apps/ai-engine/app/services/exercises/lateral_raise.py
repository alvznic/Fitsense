"""
Lateral Raise Exercise Module
===============================
Isolated configuration and rep-counting logic for the lateral raise.
"""

import time
import sys
import os

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "lateral_raise"
DISPLAY_NAME = "Lateral Raise"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Good form! Keep it up!",
    "idling": "Lift all the way to your shoulders then slowly bring them down",
    "arms_too_high": "Don't lift higher than your shoulders!",
    "bent_arms": "Keep your arms mostly straight!",
    "swinging_body": "Stop swinging your body!",
    "bad_posture": "Keep your back straight, don't lean!",
    "incomplete_rep": "Lift all the way to your shoulders!",
    "crouching": "Stand up straight, don't crouch!",
    "not_ready": "Please face the camera to start!",
    "arms_hidden": "Please step back to show your full arms!"
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),       # Green
    "idling": (150, 150, 150),       # Gray
    "arms_too_high": (0, 0, 255),    # Red
    "bent_arms": (0, 165, 255),      # Orange
    "swinging_body": (0, 0, 255),    # Red
    "bad_posture": (0, 0, 255),      # Red
    "incomplete_rep": (0, 255, 255), # Yellow
    "crouching": (0, 0, 255),        # Red
    "not_ready": (0, 0, 0),          # Black / Hidden
    "arms_hidden": (0, 0, 255)       # Red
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
    Lateral raise rep counter with Hybrid Python Rule logic.
    """
    if "reps" not in state:
        state["reps"] = 0
        state["stage"] = "down"
        state["both_arms_warning"] = False
        state["last_rep_time"] = time.time()
        state["is_rep_valid"] = True
        state["last_error"] = None
        state["override_error"] = None
        state["override_frames"] = 0
        state["torso_baseline"] = None
        state["torso_z_baseline"] = None
        state["torso_ratio_baseline"] = None
        state["lean_baseline"] = None

    final_prediction = current_prediction

    if len(pose_landmarks) <= 24: # Need hips
        return state, final_prediction

    # Landmark aliases
    ls, le, lw = pose_landmarks[11], pose_landmarks[13], pose_landmarks[15]
    rs, re, rw = pose_landmarks[12], pose_landmarks[14], pose_landmarks[16]
    lh, rh = pose_landmarks[23], pose_landmarks[24]

    left_vis = (ls.visibility > 0.4 and le.visibility > 0.4 and lw.visibility > 0.4)
    right_vis = (rs.visibility > 0.4 and re.visibility > 0.4 and rw.visibility > 0.4)

    if not (left_vis and right_vis):
        state["both_arms_warning"] = True
        return state, "arms_hidden"
    
    state["both_arms_warning"] = False

    # Check if user is facing away/sideways (not ready)
    nose = pose_landmarks[0]
    shoulder_width = calculate_distance(ls, rs)
    torso_height = calculate_distance(ls, lh)
    ratio = shoulder_width / (torso_height + 0.0001)
    
    if nose.visibility < 0.4 or ratio < 0.35:
        return state, "not_ready"

    # Calculate Torso Sway (swinging body)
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
    

    
    # Calculate Arm Bend
    l_elbow_angle = calculate_angle(ls, le, lw)
    r_elbow_angle = calculate_angle(rs, re, rw)
    avg_elbow_angle = (l_elbow_angle + r_elbow_angle) / 2.0

    # Calculate Crouching (Knee bend)
    if len(pose_landmarks) > 28:
        lk, rk = pose_landmarks[25], pose_landmarks[26]
        la, ra = pose_landmarks[27], pose_landmarks[28]
        if lk.visibility > 0.4 and la.visibility > 0.4 and rk.visibility > 0.4 and ra.visibility > 0.4:
            l_knee_angle = calculate_angle(lh, lk, la)
            r_knee_angle = calculate_angle(rh, rk, ra)
            avg_knee_angle = (l_knee_angle + r_knee_angle) / 2.0
        else:
            avg_knee_angle = 180.0
    else:
        avg_knee_angle = 180.0

    mid_torso_y_left = (ls.y + lh.y) / 2.0
    mid_torso_y_right = (rs.y + rh.y) / 2.0
    both_down = (lw.y > mid_torso_y_left) and (rw.y > mid_torso_y_right)

    # Calculate absolute 3D torso lean (Pitch) from the vertical axis
    # Project onto the Y-Z plane (by setting X to 0) so we ignore natural shoulder width!
    v_left_yz = DummyPoint3D(0, lh.y - 1.0, lh.z)
    lh_yz = DummyPoint3D(0, lh.y, lh.z)
    ls_yz = DummyPoint3D(0, ls.y, ls.z)
    
    v_right_yz = DummyPoint3D(0, rh.y - 1.0, rh.z)
    rh_yz = DummyPoint3D(0, rh.y, rh.z)
    rs_yz = DummyPoint3D(0, rs.y, rs.z)
    
    l_torso_lean = calculate_angle_3d(v_left_yz, lh_yz, ls_yz)
    r_torso_lean = calculate_angle_3d(v_right_yz, rh_yz, rs_yz)
    avg_torso_lean = (l_torso_lean + r_torso_lean) / 2.0
    
    # Un-cheat-able baseline: Only update the baseline if they stand *straighter*
    if state["lean_baseline"] is None:
        state["lean_baseline"] = avg_torso_lean
    elif avg_torso_lean < state["lean_baseline"]:
        state["lean_baseline"] = avg_torso_lean
        
    lean_deviation = abs(avg_torso_lean - state["lean_baseline"])

    # --- PYTHON RULES (Priority Order) ---
    rule_error = None
    
    # 0. Crouching (Knees excessively bent)
    if avg_knee_angle < 160.0:
        rule_error = "crouching"
    
    # 1. Swinging Body (Deviation from upright posture in X/Y plane)
    if rule_error is None and torso_deviation > 12.0:
        rule_error = "swinging_body"
        
    # 1.5 Absolute 3D Posture (Leaning forward/backward)
    # Give it a generous gap of 20 degrees deviation from their straightest posture
    if rule_error is None and lean_deviation > 20.0:
        rule_error = "bad_posture"
        
    # 2. Bent Arms (Angle should be mostly straight, usually > 135 for lat raise)
    if rule_error is None and avg_elbow_angle < 135.0:
        rule_error = "bent_arms"
        
    # 3. Arms Too High (Wrists going significantly above shoulders. Y decreases as it goes UP)
    if rule_error is None and (lw.y < ls.y - 0.15 or rw.y < rs.y - 0.15):
        rule_error = "arms_too_high"

    # Track if the rep was broken at ANY point during the motion
    if rule_error:
        state["is_rep_valid"] = False
        state["last_error"] = rule_error
        final_prediction = rule_error
    elif final_prediction == "idling" and not both_down:
        # If the ML model mistakenly calls the active motion "idling", force it to good_form
        # as long as they are actively lifting (not in the bottom position).
        final_prediction = "good_form"

    # --- STAGE TRACKING & REP COUNTING ---
    both_up = (lw.y < ls.y + 0.15) and (rw.y < rs.y + 0.15)
    
    if both_down:
        if state["stage"] == "up":
            state["last_rep_time"] = time.time()
        state["stage"] = "down"
        state["is_rep_valid"] = True
        state["last_error"] = None

    if both_up:
        if state["stage"] == "down":
            if not state["is_rep_valid"]:
                print(f"  >> Bad rep ignored! (Rule Break: {state['last_error']})")
            elif current_prediction not in ["good_form", "idling"]:
                print(f"  >> Bad rep ignored! (ML Form: {current_prediction})")
            else:
                state["reps"] += 1
                print(f"  >> Rep counted! Total: {state['reps']}")
            state["stage"] = "up"
            
    return state, final_prediction
