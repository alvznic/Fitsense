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
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "bicep_curl"
DISPLAY_NAME = "Bicep Curl"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Good form! Keep it up!",
    "elbows_flaring": "Keep your elbows pinned to your sides!",
    "swinging_body": "Stop swinging your body! Use strict form.",
    "bad_posture": "Stand straight! Keep your chest up!",
    "leaning_forward": "Stand up straight, don't lean forward!",
    "leaning_backward": "Keep your back straight, don't lean backward!",
    "shoulder_shrugging": "Keep your shoulders down and relaxed!",
    "incomplete_curl": "Curl all the way up!",
    "incomplete_extension": "Extend your arms all the way down! And curl the way up",
    "bad_wrist_posture": "Keep your wrists straight!",
    "palm_down": "Keep your palms facing UP!",
    "too_fast": "Slow down your reps!",
    "idling": "Start your bicep curls! Keep posture straight, arms fully extended, and elbows close to body.",
    "not_ready": "Please face the camera to start!",
    "arms_hidden": "Please step back to show your full arms!"
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),       # Green
    "elbows_flaring": (0, 100, 255),  # Orange
    "swinging_body": (0, 0, 255),    # Red
    "bad_posture": (255, 0, 0),      # Blue
    "leaning_forward": (0, 0, 255),  # Red
    "leaning_backward": (0, 0, 255), # Red
    "shoulder_shrugging": (128, 0, 128), # Purple
    "incomplete_curl": (0, 255, 255), # Yellow
    "incomplete_extension": (0, 255, 255), # Yellow
    "bad_wrist_posture": (0, 165, 255), # Orange
    "palm_down": (0, 165, 255),      # Orange
    "too_fast": (0, 0, 255), # Red
    "idling": (150, 150, 150),       # Gray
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
        state["is_rep_valid"] = True
        state["last_error"] = None

    final_prediction = current_prediction

    if len(pose_landmarks) <= 24: # need hips (23, 24)
        return state, final_prediction

    # Landmarks
    ls, le, lw, l_index = pose_landmarks[11], pose_landmarks[13], pose_landmarks[15], pose_landmarks[19]
    rs, re, rw, r_index = pose_landmarks[12], pose_landmarks[14], pose_landmarks[16], pose_landmarks[20]
    lh, rh = pose_landmarks[23], pose_landmarks[24]

    # Lowered visibility threshold to 0.1 because at the top of a curl, wrists overlap the torso
    # causing MediaPipe's confidence score to drop naturally.
    left_vis = (ls.visibility > 0.1 and le.visibility > 0.1 and lw.visibility > 0.1)
    right_vis = (rs.visibility > 0.1 and re.visibility > 0.1 and rw.visibility > 0.1)

    if not (left_vis and right_vis):
        state["both_arms_warning"] = True
        return state, "arms_hidden"
    
    state["both_arms_warning"] = False

    # Calculate metrics FIRST so we can use them to dynamically adjust the ratio strictness
    l_elbow_angle = calculate_angle(ls, le, lw)
    r_elbow_angle = calculate_angle(rs, re, rw)
    avg_elbow_angle = (l_elbow_angle + r_elbow_angle) / 2.0

    # Check if user is facing away/sideways (not ready)
    nose = pose_landmarks[0]
    shoulder_width = calculate_distance(ls, rs)
    torso_height = calculate_distance(ls, lh)
    ratio = shoulder_width / (torso_height + 0.0001)
    
    # We require a ratio of at least 0.45 to ensure you are facing the camera.
    # HOWEVER, we ONLY enforce this when your arms are relatively straight (> 120 deg).
    # When you curl the weight up, your arms occlude your chest and cause MediaPipe's
    # shoulder width estimation to shrink artificially, which was breaking the rep counter!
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
    # Shoulders are the pivot point. Elbows should stay relatively tucked to the torso.
    # (Using 1.60x to provide a generous gap for natural shoulder width and comfortable stance)
    elbow_dist = calculate_distance(le, re)
    shoulder_dist = calculate_distance(ls, rs)
    if elbow_dist > shoulder_dist * 1.60:
        active_errors.append("elbows_flaring")

    # 3. Shoulder Shrugging: Ear-to-Shoulder Distance!
    # Anatomical breakthrough: We used to measure Nose-to-Shoulder, but head nodding
    # causes the nose to swing down in a large arc, triggering massive false positives.
    # The head pivots on the atlas joint (exactly between the ears). So when you nod,
    # your ears simply rotate in place—they do NOT move up or down!
    # This makes Ear-to-Shoulder distance completely immune to head nodding!
    if len(pose_landmarks) > 8:
        l_ear, r_ear = pose_landmarks[7], pose_landmarks[8]
        l_neck_len = calculate_distance(l_ear, ls)
        r_neck_len = calculate_distance(r_ear, rs)
        avg_neck_len = (l_neck_len + r_neck_len) / 2.0
        
        # Normalize by torso height to make it immune to camera distance changes
        ear_ratio = avg_neck_len / (torso_height + 0.0001)
        
        if state.get("ear_ratio_baseline") is None:
            state["ear_ratio_baseline"] = ear_ratio
        else:
            state["ear_ratio_baseline"] = state["ear_ratio_baseline"] * 0.999 + ear_ratio * 0.001
            
        # We use a 16% drop gap (0.84) to balance between stopping false positives 
        # from leaning, and catching actual shrugs.
        if ear_ratio < state["ear_ratio_baseline"] * 0.84:
            active_errors.append("shoulder_shrugging")

    # 4. Body Posture & Leaning (Pitch in Y-Z plane)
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

    if state.get("lean_baseline") is None:
        state["lean_baseline"] = avg_torso_lean
    else:
        state["lean_baseline"] = state["lean_baseline"] * 0.99 + avg_torso_lean * 0.01

    lean_deviation = abs(avg_torso_lean - state["lean_baseline"])

    # MediaPipe: negative Z is closer to camera
    if avg_s_z < avg_h_z - 0.06:
        if lean_deviation > 25.0:
            active_errors.append("leaning_forward")
    elif avg_s_z > avg_h_z + 0.06:
        if lean_deviation > 20.0:
            active_errors.append("leaning_backward")

    # Lateral Torso Deviation & Body Swinging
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
    
    if torso_deviation > 22.0:
        active_errors.append("swinging_body")   
    elif torso_deviation > 15.0:
        active_errors.append("bad_posture")     

    # 5. Wrist Position & Orientation 
    # Only enforce grip checks when they are actively curling (arms bent)
    # because it is natural to hold a neutral grip when arms are fully resting down.
    if avg_elbow_angle < 120.0:
        l_thumb, l_pinky = pose_landmarks[21], pose_landmarks[17]
        r_thumb, r_pinky = pose_landmarks[22], pose_landmarks[18]
        
        # New Vector-Based Supination Check!
        # Instead of measuring distance to the shoulder, we compare the thumb and pinky directly.
        # 1. Hammer Curl Check: In a hammer curl, the hand is vertical (thumb points up, pinky points down).
        # If the vertical Y distance is greater than the horizontal X distance, it's a hammer curl!
        # (We multiply by 2.0 to allow up to a 63-degree tilt, which is very generous)
        l_is_hammer = abs(l_thumb.y - l_pinky.y) > abs(l_thumb.x - l_pinky.x) * 2.0
        r_is_hammer = abs(r_thumb.y - r_pinky.y) > abs(r_thumb.x - r_pinky.x) * 2.0
        
        # 2. Reverse Curl Check (Pronation): In a reverse curl, the palms face down.
        # This puts the pinky on the OUTSIDE, and the thumb on the INSIDE.
        # We subtract 0.03 to create a generous tolerance gap for 2D camera jitter!
        center_x = (ls.x + rs.x) / 2.0
        l_is_reverse = abs(l_thumb.x - center_x) < abs(l_pinky.x - center_x) - 0.03
        r_is_reverse = abs(r_thumb.x - center_x) < abs(r_pinky.x - center_x) - 0.03
        
        if l_is_hammer or r_is_hammer or l_is_reverse or r_is_reverse:
            active_errors.append("palm_down")
            
        # Wrist bent check: Perfect is 180. Wider range = more forgiving.
        if not (90 < l_wrist_angle < 270) or not (90 < r_wrist_angle < 270):
            active_errors.append("bad_wrist_posture")

    # Track if the rep was broken at ANY point during the motion
    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # --- REP COUNTING & RANGE OF MOTION ---
    # Down state logic (extension)
    # BOTH arms must rise above this number to count as a full extension.
    if min(l_elbow_angle, r_elbow_angle) > 145.0:
        if state["stage"] == "idle":
            # First full extension detected — now we're ready to count reps
            state["stage"] = "down"
            state["is_rep_valid"] = True
            state["last_error"] = None
        elif state["stage"] == "up":
            state["last_rep_time"] = time.time()
            state["stage"] = "down"
            state["is_rep_valid"] = True
            state["last_error"] = None

    # Up state logic (curl)
    # The angle must drop below this number to count as a full curl. 
    if avg_elbow_angle < 85.0:
        # DEBUG: Print what's happening so we can see why reps aren't counting
        print(f"  [DEBUG] Angle={avg_elbow_angle:.1f} Stage={state['stage']} ML={current_prediction}", flush=True)
        if state["stage"] == "down":
            # 1.5 Single Arm Detected: Both arms must curl together
            if abs(l_elbow_angle - r_elbow_angle) > 38.0:
                print(f"  >> Bad rep ignored! (Single arm curl detected)")
            else:
                state["reps"] += 1
                print(f"  >> Rep counted! Total: {state['reps']}")

                time_taken = time.time() - state["last_rep_time"]
                if time_taken < 0.6: 
                    state["override_error"] = "too_fast"
                    state["override_frames"] = 30
                elif not state.get("is_rep_valid", True) and state.get("last_error"):
                    state["override_error"] = state.get("last_error")
                    state["override_frames"] = 30
                elif active_errors:
                    state["override_error"] = active_errors[0]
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
    if active_errors:
        final_prediction = active_errors
        
    # Apply instantaneous UI warnings (too fast, incomplete extension) so they stay on screen for 1 second
    if state["override_frames"] > 0:
        final_prediction = [state["override_error"]]
        state["override_frames"] -= 1

    if not isinstance(final_prediction, list):
        final_prediction = [final_prediction]

    return state, final_prediction

