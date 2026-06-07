"""
Bicep Curl Exercise Module
===========================
Isolated configuration and rep-counting logic for the bicep curl.

This module is completely independent — editing it cannot affect
any other exercise. To add a new bad-form label:
  1. Add videos to training_videos/bicep_curl/<new_label>/
  2. Re-run batch_processor.py and train_model.py
  3. Add an entry to FEEDBACK_MESSAGES and FEEDBACK_COLORS below
"""

import time
import sys
import os

# Add backend to path to allow importing core
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from core.pose_engine import calculate_angle, calculate_distance

EXERCISE_NAME = "bicep_curl"
DISPLAY_NAME = "Bicep Curl"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Good form! Keep it up!",
    "elbows_flaring": "Keep your elbows pinned to your sides!",
    "swinging_body": "Stop swinging your body! Use strict form.",
    "bad_posture": "Stand straight! Keep your chest up!",
    "shoulder_shrugging": "Keep your shoulders down and relaxed!",
    "incomplete_curl": "Curl all the way up!",
    "incomplete_extension": "Extend your arms all the way down!",
    "bad_wrist_posture": "Keep your wrists straight!",
    "too_fast": "Slow down your reps!",
    "idling": "",
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),       # Green
    "elbows_flaring": (0, 100, 255),  # Orange
    "swinging_body": (0, 0, 255),    # Red
    "bad_posture": (255, 0, 0),      # Blue
    "shoulder_shrugging": (128, 0, 128), # Purple
    "incomplete_curl": (0, 255, 255), # Yellow
    "incomplete_extension": (0, 255, 255), # Yellow
    "bad_wrist_posture": (0, 165, 255), # Orange
    "too_fast": (0, 0, 255), # Red
    "idling": (150, 150, 150),       # Gray
}


class DummyPoint:
    def __init__(self, x, y):
        self.x = x
        self.y = y


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Hybrid Form Analysis for Bicep Curls.
    Runs heuristic rules to catch specific form errors. If a rule triggers,
    it overrides the ML model's prediction.
    """
    if "rep_count" not in state:
        state["rep_count"] = 0
        state["stage"] = "down"
        state["both_arms_warning"] = False
        state["last_rep_time"] = time.time()
        state["min_angle"] = 180.0
        state["max_angle"] = 0.0
        state["shoulder_baseline"] = None

    final_prediction = current_prediction

    if len(pose_landmarks) <= 24: # need hips (23, 24)
        return state, final_prediction

    # Landmarks
    ls, le, lw, l_index = pose_landmarks[11], pose_landmarks[13], pose_landmarks[15], pose_landmarks[19]
    rs, re, rw, r_index = pose_landmarks[12], pose_landmarks[14], pose_landmarks[16], pose_landmarks[20]
    lh, rh = pose_landmarks[23], pose_landmarks[24]

    left_vis = (ls.visibility > 0.4 and le.visibility > 0.4 and lw.visibility > 0.4)
    right_vis = (rs.visibility > 0.4 and re.visibility > 0.4 and rw.visibility > 0.4)

    if not (left_vis and right_vis):
        state["both_arms_warning"] = True
        return state, final_prediction
    
    state["both_arms_warning"] = False

    # Calculate metrics
    l_elbow_angle = calculate_angle(ls, le, lw)
    r_elbow_angle = calculate_angle(rs, re, rw)
    avg_elbow_angle = (l_elbow_angle + r_elbow_angle) / 2.0

    l_wrist_angle = calculate_angle(le, lw, l_index)
    r_wrist_angle = calculate_angle(re, rw, r_index)

    # Track min/max angles for this rep
    state["min_angle"] = min(state["min_angle"], avg_elbow_angle)
    state["max_angle"] = max(state["max_angle"], avg_elbow_angle)

    # Establish shoulder baseline on first frame
    avg_shoulder_y = (ls.y + rs.y) / 2.0
    if state["shoulder_baseline"] is None:
        state["shoulder_baseline"] = avg_shoulder_y
    else:
        # Slowly adapt the baseline to avoid getting stuck if user steps back
        state["shoulder_baseline"] = state["shoulder_baseline"] * 0.99 + avg_shoulder_y * 0.01

    # --- RULE CHECKS (Priority order) ---
    rule_error = None

    # 1. Body Swinging: Torso leans from a perfectly vertical line (X-Y plane)
    v_left = DummyPoint(lh.x, 0)
    v_right = DummyPoint(rh.x, 0)
    l_torso_angle = calculate_angle(v_left, lh, ls)
    r_torso_angle = calculate_angle(v_right, rh, rs)
    
    # Penalize excessive side-to-side or profile swinging
    if l_torso_angle > 12.0 or r_torso_angle > 12.0:
        rule_error = "swinging_body"
        
    # 1b. Leaning Backwards: Check Z-depth (shoulders further from camera than hips)
    # MediaPipe Z is negative when closer to camera. If shoulder Z is much higher than hip Z, they are leaning back.
    if (ls.z - lh.z) > 0.15 or (rs.z - rh.z) > 0.15:
        rule_error = "bad_posture"

    # 2. Elbows Flaring: Distance between elbows > 1.5x shoulder width
    elbow_dist = calculate_distance(le, re)
    shoulder_dist = calculate_distance(ls, rs)
    if elbow_dist > shoulder_dist * 1.6:
        rule_error = "elbows_flaring"

    # 3. Shoulder Shrugging: Shoulders move significantly UP (Y decreases)
    # MediaPipe Y goes from 0 (top) to 1 (bottom). 
    if avg_shoulder_y < state["shoulder_baseline"] - 0.05:
        rule_error = "shoulder_shrugging"

    # 4. Wrist Position: Wrist angle < 140 (curled) or > 220 (extended)
    if not (140 < l_wrist_angle < 220) or not (140 < r_wrist_angle < 220):
        rule_error = "bad_wrist_posture"

    # --- REP COUNTING & RANGE OF MOTION ---
    # Down state logic (extension)
    if avg_elbow_angle > 145.0:
        if state["stage"] == "up":
            # They went all the way down. Reset speed tracker.
            state["last_rep_time"] = time.time()
        state["stage"] = "down"

    # Up state logic (curl)
    if avg_elbow_angle < 75.0:
        if state["stage"] == "down":
            # They successfully curled all the way up!
            if current_prediction not in ["good_form", "idling"]:
                print(f"  >> Bad rep ignored! (ML Form: {current_prediction})")
            else:
                # Good rep! Count it instantly at the top.
                state["rep_count"] += 1
                print(f"  >> Rep counted! Total: {state['rep_count']}")

                # Check if the rep was way too fast (e.g. throwing the weight)
                time_taken = time.time() - state["last_rep_time"]
                if time_taken < 0.6: 
                    rule_error = "too_fast"
                
        state["stage"] = "up"

    # --- FINAL VERDICT ---
    # If a rule was broken, override the ML prediction!
    if rule_error:
        final_prediction = rule_error

    return state, final_prediction

