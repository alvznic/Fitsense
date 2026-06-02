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

EXERCISE_NAME = "bicep_curl"
DISPLAY_NAME = "Bicep Curl"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Good form! Keep it up!",
    "elbows_moving": "Keep your elbows pinned to your sides!",
    "swinging_body": "Stop swinging your body! Use strict form.",
    "bad_posture": "Straighten your back and chest out!",
    "idling": "",
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),       # Green
    "elbows_moving": (0, 100, 255),  # Orange
    "swinging_body": (0, 0, 255),    # Red
    "bad_posture": (255, 0, 0),      # Blue
    "idling": (150, 150, 150),       # Gray
}


def count_reps(pose_landmarks, state, current_prediction):
    """
    Strict dual-arm bicep curl rep counter.
    
    Rules:
      - Both arms must be visible (visibility > 0.4 on shoulder, elbow, wrist).
      - Both wrists must go FULLY DOWN (well below elbows) and FULLY UP
        (well above elbows) for a rep to count.
      - Only counts when the model says "good_form".
      - Single-arm curls are rejected with a warning.
    
    Args:
        pose_landmarks: List of 33 MediaPipe landmarks.
        state: Dict holding rep counter state (persists across frames).
        current_prediction: The current smoothed model prediction string.
    
    Returns:
        Updated state dict.
    """
    # Initialize state on first call
    if "rep_count" not in state:
        state["rep_count"] = 0
        state["curl_stage_left"] = "down"
        state["curl_stage_right"] = "down"
        state["both_arms_warning"] = False

    if len(pose_landmarks) <= 16:
        return state

    # Landmark aliases
    ls, le, lw = pose_landmarks[11], pose_landmarks[13], pose_landmarks[15]  # Left arm
    rs, re, rw = pose_landmarks[12], pose_landmarks[14], pose_landmarks[16]  # Right arm

    left_visible = (ls.visibility > 0.4 and le.visibility > 0.4 and lw.visibility > 0.4)
    right_visible = (rs.visibility > 0.4 and re.visibility > 0.4 and rw.visibility > 0.4)

    if left_visible and right_visible:
        state["both_arms_warning"] = False

        # Strict thresholds — require full range of motion
        # Y axis: 0 = top of frame, 1 = bottom of frame
        left_fully_down = lw.y > le.y + 0.15
        right_fully_down = rw.y > re.y + 0.15
        left_fully_up = lw.y < le.y - 0.10
        right_fully_up = rw.y < re.y - 0.10

        # Transition to DOWN when both arms are fully extended
        if left_fully_down and right_fully_down:
            state["curl_stage_left"] = "down"
            state["curl_stage_right"] = "down"

        # Transition to UP when both arms are fully curled
        if (left_fully_up and right_fully_up
                and state["curl_stage_left"] == "down"
                and state["curl_stage_right"] == "down"):
            state["curl_stage_left"] = "up"
            state["curl_stage_right"] = "up"

            if current_prediction == "good_form":
                state["rep_count"] += 1
                print(f"  >> Rep counted! Total: {state['rep_count']}")
            else:
                print(f"  >> Bad rep ignored! (Form: {current_prediction})")
    else:
        state["both_arms_warning"] = True

    return state
