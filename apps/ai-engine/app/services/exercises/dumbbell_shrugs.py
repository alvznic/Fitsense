"""
Dumbbell Shrugs Exercise Module
===============================
Clinical-grade configuration, real-time biomechanics form analyzer,
and forgiving rep counter for dumbbell shrugs targeting the upper trapezius.
"""

import time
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
    "bent_arms": "Keep your arms straight! Shrug with your traps.",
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
    Real-time biomechanics form analysis and forgiving rep counter for Dumbbell Shrugs.
    Detects directional posture faults (leaning forward / backward, bent arms, torso swing)
    while reliably counting completed shoulder contractions.
    """
    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "down"
        state["last_rep_time"] = time.time()
        state["is_rep_valid"] = True
        state["last_error"] = None
        state["override_error"] = None
        state["override_frames"] = 0
        state["both_arms_warning"] = False
        state["idling_start"] = None
        state["baseline_dist"] = None
        state["torso_baseline"] = None
        state["lean_baseline"] = None
        state["max_rep_delta"] = 0.0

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
    if ls.visibility < 0.30 or rs.visibility < 0.30:
        return state, "not_ready"

    shoulder_width = calculate_distance(ls, rs)
    torso_height = calculate_distance(ls, lh)
    ratio = shoulder_width / (torso_height + 0.0001)

    # User standing sideways or turned away
    if nose.visibility < 0.30 or ratio < 0.35:
        return state, "not_ready"

    # Upper limbs visibility (forgiving 0.25 threshold to prevent dropped tracking)
    left_vis = (ls.visibility > 0.25 and le.visibility > 0.25 and lw.visibility > 0.25)
    right_vis = (rs.visibility > 0.25 and re.visibility > 0.25 and rw.visibility > 0.25)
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

    # Adaptive baseline: in resting 'down' state, smoothly track the relaxed shoulder baseline
    if state["stage"] == "down":
        if state["baseline_dist"] is None:
            state["baseline_dist"] = norm_dist
        else:
            state["baseline_dist"] = state["baseline_dist"] * 0.90 + norm_dist * 0.10
    else:
        # During upward shrug, preserve baseline with very slow drift
        if norm_dist > state["baseline_dist"]:
            state["baseline_dist"] = state["baseline_dist"] * 0.96 + norm_dist * 0.04
        else:
            state["baseline_dist"] = state["baseline_dist"] * 0.999 + norm_dist * 0.001

    shrug_delta = state["baseline_dist"] - norm_dist
    l_shrug_delta = state["baseline_dist"] - l_norm_dist
    r_shrug_delta = state["baseline_dist"] - r_norm_dist

    # Track maximum shrug elevation reached during the current repetition
    if state["stage"] == "up":
        if shrug_delta > state["max_rep_delta"]:
            state["max_rep_delta"] = shrug_delta

    # 3. Biomechanics & Posture Form Rules
    active_errors = []

    # Rule A: Bent Arms (curling with biceps instead of shrugging)
    # Generous 130 degree threshold to accommodate natural anatomical carrying angle
    l_elbow_angle = calculate_angle(ls, le, lw)
    r_elbow_angle = calculate_angle(rs, re, rw)
    if l_elbow_angle < 130.0 or r_elbow_angle < 130.0:
        active_errors.append("bent_arms")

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

    if state.get("lean_baseline") is None:
        state["lean_baseline"] = avg_torso_lean
    else:
        state["lean_baseline"] = state["lean_baseline"] * 0.99 + avg_torso_lean * 0.01

    lean_deviation = abs(avg_torso_lean - state["lean_baseline"])

    # MediaPipe: negative Z is closer to camera
    if avg_s_z < avg_h_z - 0.05:
        # Shoulders significantly in front of hips
        if lean_deviation > 22.0:
            active_errors.append("leaning_forward")
    elif avg_s_z > avg_h_z + 0.05:
        # Shoulders significantly behind hips (hyperextending lower back to heave weights)
        if lean_deviation > 18.0:
            active_errors.append("leaning_backward")

    # Rule C: Torso Sway / Lateral Body Swing
    v_left = DummyPoint(lh.x, 0)
    v_right = DummyPoint(rh.x, 0)
    l_torso_angle = calculate_angle(v_left, lh, ls)
    r_torso_angle = calculate_angle(v_right, rh, rs)
    avg_torso_angle = (l_torso_angle + r_torso_angle) / 2.0

    if state["torso_baseline"] is None:
        state["torso_baseline"] = avg_torso_angle
    else:
        state["torso_baseline"] = state["torso_baseline"] * 0.98 + avg_torso_angle * 0.02

    torso_dev = abs(avg_torso_angle - state["torso_baseline"])
    if torso_dev > 26.0:
        active_errors.append("swinging_body")

    # Rule D: Uneven Shrug (one shoulder significantly higher than the other)
    if shrug_delta > 0.035 and abs(l_shrug_delta - r_shrug_delta) > 0.09:
        active_errors.append("uneven_shrug")

    # 4. Form Verdict & HUD Feedback
    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]
        final_prediction = active_errors
        state["idling_start"] = None
    elif shrug_delta > 0.025:
        # User is actively contracting traps
        final_prediction = ["good_form"]
        state["idling_start"] = None
    else:
        # User is resting between reps
        if state.get("idling_start") is None:
            state["idling_start"] = time.time()
            final_prediction = [current_prediction]
        elif time.time() - state["idling_start"] > 3.0:
            final_prediction = ["lazy_idling"]
        else:
            final_prediction = [current_prediction]

    # 5. Stage Transitions & Less-Strict Rep Counting
    # Forgiving thresholds tuned for natural vertical scapular elevation
    UP_THRESHOLD = 0.032
    DOWN_THRESHOLD = 0.016

    if shrug_delta > UP_THRESHOLD:
        if state["stage"] == "down":
            state["stage"] = "up"
            state["max_rep_delta"] = shrug_delta

    elif shrug_delta < DOWN_THRESHOLD:
        if state["stage"] == "up":
            # Finishing contraction cycle back to neutral
            rep_elapsed = time.time() - state["last_rep_time"]

            # Half-rep check: only flag if elevation was virtually negligible
            if state["max_rep_delta"] < 0.022:
                state["override_error"] = "incomplete_rep"
                state["override_frames"] = 20
            else:
                # Always increment rep count upon completing contraction cycle
                state["reps"] += 1
                state["rep_count"] = state["reps"]
                print(f"  >> Dumbbell shrug rep counted! Total: {state['reps']}", flush=True)

                # Pace and form coaching without swallowing the completed rep
                if rep_elapsed < 0.65:
                    state["override_error"] = "too_fast"
                    state["override_frames"] = 20
                elif not state["is_rep_valid"] and state.get("last_error"):
                    state["override_error"] = state["last_error"]
                    state["override_frames"] = 25

            state["last_rep_time"] = time.time()
            state["stage"] = "down"
            state["is_rep_valid"] = True
            state["last_error"] = None
            state["max_rep_delta"] = 0.0

    # 6. Apply Transient Overrides (e.g. leaning_forward, too_fast, incomplete_rep)
    if state["override_frames"] > 0:
        final_prediction = [state["override_error"]]
        state["override_frames"] -= 1

    if not isinstance(final_prediction, list):
        final_prediction = [final_prediction]

    return state, final_prediction
