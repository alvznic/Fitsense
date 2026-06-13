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

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance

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
    "incomplete_extension": "Extend your arms all the way down! And curl the way up",
    "bad_wrist_posture": "Keep your wrists straight!",
    "palm_down": "Keep your palms facing UP!",
    "too_fast": "Slow down your reps!",
    "idling": "Start by straighten your posture, Arms fully extended, and Elbows close to body",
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
    "palm_down": (0, 165, 255),      # Orange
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
    if "reps" not in state:
        state["reps"] = 0
        state["stage"] = "idle"  # Must fully extend first before any rep counts
        state["both_arms_warning"] = False
        state["last_rep_time"] = time.time()
        state["min_angle"] = 180.0
        state["max_angle"] = 0.0
        state["shoulder_baseline"] = None
        state["torso_baseline"] = None
        state["depth_baseline"] = None
        state["override_error"] = None
        state["override_frames"] = 0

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

    # 1. Body Posture & Swinging: Check torso angle deviation from baseline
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
    
    if rule_error is None:
        if torso_deviation > 15.0:
            rule_error = "swinging_body"   
        elif torso_deviation > 10.0:
            rule_error = "bad_posture"     

    # 1.5 Single Arm Detected: Both arms must curl together
    if rule_error is None and abs(l_elbow_angle - r_elbow_angle) > 30.0:
        rule_error = "bad_posture" # or a specific error if we add one in FEEDBACK_MESSAGES

    # 2. Elbows Flaring: Distance between elbows > 1.5x shoulder width
    elbow_dist = calculate_distance(le, re)
    shoulder_dist = calculate_distance(ls, rs)
    if rule_error is None and elbow_dist > shoulder_dist * 1.6:
        rule_error = "elbows_flaring"

    # 3. Shoulder Shrugging: Shoulders move significantly UP (Y decreases)
    if rule_error is None and avg_shoulder_y < state["shoulder_baseline"] - 0.08:
        rule_error = "shoulder_shrugging"

    # 4. Wrist Position & Orientation
    # Palm Down check: if pinky is further outside than thumb, the palm is facing down
    # Increase the number at the end (e.g. 0.12 -> 0.15) to make it LESS strict.
    l_thumb, l_pinky = pose_landmarks[21], pose_landmarks[17]
    r_thumb, r_pinky = pose_landmarks[22], pose_landmarks[18]
    l_pronated = abs(l_pinky.x - ls.x) > abs(l_thumb.x - ls.x) + 0.12
    r_pronated = abs(r_pinky.x - rs.x) > abs(r_thumb.x - rs.x) + 0.12
    
    if rule_error is None and (l_pronated or r_pronated):
        rule_error = "palm_down"
        
    # Wrist bent check: Perfect is 180. Wider range = more forgiving.
    if rule_error is None and (not (120 < l_wrist_angle < 240) or not (120 < r_wrist_angle < 240)):
        rule_error = "bad_wrist_posture"

    # --- REP COUNTING & RANGE OF MOTION ---
    # Down state logic (extension)
    # BOTH arms must rise above this number to count as a full extension.
    if min(l_elbow_angle, r_elbow_angle) > 145.0:
        if state["stage"] == "idle":
            # First full extension detected — now we're ready to count reps
            state["stage"] = "down"
        elif state["stage"] == "up":
            state["last_rep_time"] = time.time()
            state["stage"] = "down"

    # Up state logic (curl)
    # The angle must drop below this number to count as a full curl. 
    if avg_elbow_angle < 85.0:
        # DEBUG: Print what's happening so we can see why reps aren't counting
        print(f"  [DEBUG] Angle={avg_elbow_angle:.1f} Stage={state['stage']} ML={current_prediction}", flush=True)
        if state["stage"] == "down":
            # 1.5 Single Arm Detected: Both arms must curl together
            if abs(l_elbow_angle - r_elbow_angle) > 30.0:
                print(f"  >> Bad rep ignored! (Single arm curl detected)")
            elif rule_error is not None:
                print(f"  >> Bad rep ignored! (Rule Break: {rule_error})")
            elif current_prediction not in ["good_form", "idling"]:
                print(f"  >> Bad rep ignored! (ML Form: {current_prediction})")
            else:
                state["reps"] += 1
                print(f"  >> Rep counted! Total: {state['reps']}")

                time_taken = time.time() - state["last_rep_time"]
                if time_taken < 0.6: 
                    state["override_error"] = "too_fast"
                    state["override_frames"] = 30

            # ALWAYS transition to 'up' after hitting the top.
            state["stage"] = "up"
            # Reset max_angle so we don't accidentally trigger the half-rep warning on the very next frame!
            state["max_angle"] = 0.0
        
        # If they are curling up, but they never hit the bottom extension (stage is still 'up'), AND they dropped the weight somewhat before curling again
        elif state["stage"] == "up" and state["max_angle"] > 100.0:
            # They did a half-rep!
            state["override_error"] = "incomplete_extension"
            state["override_frames"] = 30
            state["max_angle"] = 0.0 # Reset so it doesn't spam every single frame they hold the weight up!
            print(f"  >> Bad rep ignored! (Incomplete Extension)")
            # Do NOT count the rep, force them to go back down.

    # --- FINAL VERDICT ---
    # If a rule was broken, override the ML prediction!
    if rule_error:
        final_prediction = rule_error
        
    # Apply instantaneous UI warnings (too fast, incomplete extension) so they stay on screen for 1 second
    if state["override_frames"] > 0:
        final_prediction = state["override_error"]
        state["override_frames"] -= 1

    return state, final_prediction

