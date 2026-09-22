"""
Bodyweight Squat Exercise Module
================================
Rep-counting logic for bodyweight squats.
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
    "bad_posture": "Keep your chest up! Don't lean too far forward.",
    "idling": "Stand straight to begin your squats!",
    "not_ready": "Please face the camera from a side angle to start!",
    "legs_hidden": "Please step back to show your full legs!",
    "dummy_bad_form": "Bad form detected!"
}

FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),
    "knees_caving": (0, 0, 255),
    "not_low_enough": (0, 255, 255),
    "bad_posture": (0, 100, 255),
    "idling": (150, 150, 150),
    "not_ready": (0, 0, 0),
    "legs_hidden": (0, 0, 0),
    "dummy_bad_form": (0, 0, 255)
}

def analyze_form(pose_landmarks, state, current_prediction):
    if "reps" not in state:
        state["reps"] = 0
        state["stage"] = "idle"
        state["last_rep_time"] = time.time()
        state["min_hip_y"] = 0.0
        state["max_hip_y"] = 0.0
        state["override_error"] = None
        state["override_frames"] = 0

    # Because we trained this model with a dummy class, the ML prediction is unreliable.
    # We will force it to good_form and rely purely on our heuristic rules below!
    final_prediction = "good_form"

    if len(pose_landmarks) <= 28:
        return state, final_prediction

    # Landmarks: Shoulder, Hip, Knee, Ankle
    ls, rs = pose_landmarks[11], pose_landmarks[12]
    lh, rh = pose_landmarks[23], pose_landmarks[24]
    lk, rk = pose_landmarks[25], pose_landmarks[26]
    la, ra = pose_landmarks[27], pose_landmarks[28]

    # Use the side that is most visible
    if lh.visibility > rh.visibility:
        hip, knee, ankle, shoulder = lh, lk, la, ls
    else:
        hip, knee, ankle, shoulder = rh, rk, ra, rs
        
    if hip.visibility < 0.3:
        return state, "not_ready"
    if knee.visibility < 0.3 or ankle.visibility < 0.3:
        return state, "legs_hidden"

    knee_angle = calculate_angle(hip, knee, ankle)
    hip_angle = calculate_angle(shoulder, hip, knee)

    # --- REP COUNTING & RANGE OF MOTION ---
    # Up state logic (standing)
    if knee_angle > 140.0 and hip_angle > 130.0:
        if state["stage"] == "down":
            # They stood back up!
            
            # Check if they went low enough during the rep.
            # Y-axis goes down, so a higher Y value means lower to the ground.
            # If the hip didn't get close to the knee's Y position, it was a half-rep.
            # Using 0.15 (15% of the frame) to be generous for different camera angles.
            if state["max_hip_y"] < (knee.y - 0.15):
                state["override_error"] = "not_low_enough"
                state["override_frames"] = 45
                print(f"  >> Bad rep ignored! (Not Low Enough)")
            else:
                state["reps"] += 1
                print(f"  >> Rep counted! Total: {state['reps']}")
                
            state["stage"] = "up"
            state["max_hip_y"] = 0.0 # reset for next rep
        elif state["stage"] == "idle":
            state["stage"] = "up"
            
    # Down state logic (squatting)
    # 120 degrees is a generous trigger to start tracking the depth of the squat
    if knee_angle < 120.0:
        state["stage"] = "down"
        
    # Track the lowest point of the squat
    if state["stage"] == "down":
        state["max_hip_y"] = max(state["max_hip_y"], hip.y)
        # If they lean too far forward (chest dropping), hip angle collapses
        if hip_angle < 50.0:
            state["override_error"] = "bad_posture"
            state["override_frames"] = 30

    # --- FINAL VERDICT ---
    if state["override_frames"] > 0:
        final_prediction = [state["override_error"]]
        state["override_frames"] -= 1

    if not isinstance(final_prediction, list):
        final_prediction = [final_prediction]

    return state, final_prediction
