"""
Bodyweight Squat Exercise Module
================================
Rep-counting and form-analysis logic for bodyweight squats.
Supports Front, 45-degree, and Sideway (Profile) camera views.
"""

import time
import sys
import os

sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance

EXERCISE_NAME = "bodyweight_squats"
DISPLAY_NAME = "Bodyweight Squat"

FEEDBACK_MESSAGES = {
    "good_form": "Great form! Keep it up!",
    "knees_caving": "Push your knees out!",
    "not_low_enough": "Squat deeper! Try to break parallel.",
    "idling": "Stand straight and begin your squats!",
    "not_ready": "Please make sure your full body is visible to start!",
    "legs_hidden": "Please step back to show your full legs!",
    "dummy_bad_form": "Bad form detected!"
}

FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),
    "knees_caving": (0, 0, 255),
    "not_low_enough": (0, 255, 255),
    "idling": (150, 150, 150),
    "not_ready": (0, 0, 0),
    "legs_hidden": (0, 0, 0),
    "dummy_bad_form": (0, 0, 255)
}


class VirtualPoint:
    def __init__(self, x, y):
        self.x = x
        self.y = y


def analyze_form(pose_landmarks, state, current_prediction):
    if "reps" not in state:
        state["reps"] = 0
        state["stage"] = "idle"
        state["last_rep_time"] = time.time()
        state["min_knee_angle"] = 180.0
        state["max_hip_drop"] = 0.0
        state["override_error"] = None
        state["override_frames"] = 0

    final_prediction = "good_form"

    if len(pose_landmarks) <= 28:
        return state, final_prediction

    # Landmarks: Shoulder, Hip, Knee, Ankle
    ls, rs = pose_landmarks[11], pose_landmarks[12]
    lh, rh = pose_landmarks[23], pose_landmarks[24]
    lk, rk = pose_landmarks[25], pose_landmarks[26]
    la, ra = pose_landmarks[27], pose_landmarks[28]

    # Select the side facing the camera with highest overall visibility
    left_vis = (lh.visibility + lk.visibility) / 2.0
    right_vis = (rh.visibility + rk.visibility) / 2.0
    if left_vis >= right_vis:
        hip, knee, ankle, shoulder = lh, lk, la, ls
    else:
        hip, knee, ankle, shoulder = rh, rk, ra, rs

    # Check key landmark visibility
    if hip.visibility < 0.20:
        return state, "not_ready"
    if knee.visibility < 0.25 or ankle.visibility < 0.20 or knee.y > 0.92:
        return state, "legs_hidden"

    # Virtual ankle fallback if feet are right on the bottom frame edge
    if ankle.y > 0.98:
        ankle_pt = VirtualPoint(knee.x, min(1.0, knee.y + max(0.2, (knee.y - hip.y) * 0.9)))
    else:
        ankle_pt = ankle

    # --- ANGLE MEASUREMENTS ---
    # Knee angle: 180° = straight standing leg, ~90° = parallel squat
    knee_angle = calculate_angle(hip, knee, ankle_pt)
    # Hip angle: torso-to-thigh angle
    hip_angle = calculate_angle(shoulder, hip, knee)

    # Dynamic body height
    h = abs(ankle_pt.y - shoulder.y)
    if h > 0.2:
        state["baseline_height"] = h
    bh = state.get("baseline_height", 0.75)

    # Standing hip baseline (lowest Y value = highest position on screen)
    if knee_angle > 150.0:
        if "baseline_hip_y" not in state or hip.y < state["baseline_hip_y"]:
            state["baseline_hip_y"] = hip.y
        else:
            # Smooth standing baseline
            state["baseline_hip_y"] = 0.92 * state["baseline_hip_y"] + 0.08 * hip.y

    base_hip = state.get("baseline_hip_y", hip.y)
    # How far the hip has descended from standing height (positive = dropped lower)
    hip_drop = (hip.y - base_hip) / bh
    # Vertical distance between shoulder and hip
    torso_y = (hip.y - shoulder.y) / bh

    # --- SQUAT STATE MACHINE ---
    if "min_knee_angle" not in state:
        state["min_knee_angle"] = 180.0
    if "max_hip_drop" not in state:
        state["max_hip_drop"] = 0.0

    # 1. Start descent: enter 'down' state
    # Either knee bends significantly (< 145°) OR hip drops (> 6% of body height)
    if state["stage"] in ("idle", "up") and (knee_angle < 145.0 or hip_drop > 0.06):
        state["stage"] = "down"
        state["min_knee_angle"] = knee_angle
        state["max_hip_drop"] = max(0.0, hip_drop)

    # 2. While in 'down': track lowest point & form
    if state["stage"] == "down":
        state["min_knee_angle"] = min(state["min_knee_angle"], knee_angle)
        state["max_hip_drop"] = max(state["max_hip_drop"], hip_drop)

        # Check knees caving in (front view check when both legs are visible)
        if lk.visibility > 0.4 and rk.visibility > 0.4 and la.visibility > 0.4 and ra.visibility > 0.4:
            knee_dist = abs(lk.x - rk.x)
            ankle_dist = abs(la.x - ra.x)
            if ankle_dist > 0.15 and knee_dist < (0.75 * ankle_dist):
                state["override_error"] = "knees_caving"
                state["override_frames"] = 30

        # 3. Lockout / Standing back up:
        # Leg extends back straight (> 155°) OR hip returns to standing (< 6% drop after descent)
        if knee_angle > 155.0 or (hip_drop < 0.06 and state["max_hip_drop"] > 0.08):
            # Check depth:
            # Deep squat: knee angle <= 105° OR hip dropped >= 15% of body height
            is_deep_enough = (state["min_knee_angle"] <= 105.0) or (state["max_hip_drop"] >= 0.15)
            
            if is_deep_enough:
                state["reps"] += 1
                state["last_rep_time"] = time.time()
                state["override_error"] = None
                state["override_frames"] = 0
                print(
                    f"[SQUAT] Rep counted! Total: {state['reps']} "
                    f"(min_knee={state['min_knee_angle']:.1f}°, max_drop={state['max_hip_drop']:.2f})",
                    flush=True
                )
            else:
                state["override_error"] = "not_low_enough"
                state["override_frames"] = 50  # ~1.7 seconds at 30fps
                print(
                    f"[SQUAT] Bad rep (not low enough): "
                    f"min_knee={state['min_knee_angle']:.1f}°, max_drop={state['max_hip_drop']:.2f}",
                    flush=True
                )

            # Reset for next rep
            state["stage"] = "up"
            state["min_knee_angle"] = 180.0
            state["max_hip_drop"] = 0.0

    elif state["stage"] == "idle":
        if knee_angle > 155.0:
            state["stage"] = "up"

    # --- HUD FEEDBACK PRIORITY ---
    if state["override_frames"] > 0:
        final_prediction = [state["override_error"]]
        state["override_frames"] -= 1
    elif state["stage"] in ("idle", "up") and (time.time() - state.get("last_rep_time", time.time())) > 3.0:
        final_prediction = ["idling"]

    if not isinstance(final_prediction, list):
        final_prediction = [final_prediction]

    return state, final_prediction
