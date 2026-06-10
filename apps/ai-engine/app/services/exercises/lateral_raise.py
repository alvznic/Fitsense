"""
Lateral Raise Exercise Module
===============================
Isolated configuration and rep-counting logic for the lateral raise.

To train this exercise:
  1. Add videos to training_videos/lateral_raise/good_form/ etc.
  2. Run: python tools/batch_processor.py --exercise lateral_raise
  3. Run: python tools/train_model.py --dataset ../../datasets/lateral_raise_dataset.csv
  4. Test: python live_test.py --exercise lateral_raise
"""

EXERCISE_NAME = "lateral_raise"
DISPLAY_NAME = "Lateral Raise"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Good form! Keep it up!",
    "idling": "",
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),       # Green
    "idling": (150, 150, 150),       # Gray
}


def count_reps(pose_landmarks, state, current_prediction):
    """
    Lateral raise rep counter.
    
    Tracks both arms going from DOWN (hands at sides/hips)
    to UP (hands at shoulder height) and back.
    
    Args:
        pose_landmarks: List of 33 MediaPipe landmarks.
        state: Dict holding rep counter state.
        current_prediction: The current smoothed model prediction string.
    
    Returns:
        Updated state dict.
    """
    if "rep_count" not in state:
        state["rep_count"] = 0
        state["raise_stage"] = "down"
        state["both_arms_warning"] = False

    if len(pose_landmarks) <= 24: # Need hips for down position check
        return state

    # Landmark aliases
    ls, le, lw = pose_landmarks[11], pose_landmarks[13], pose_landmarks[15]
    rs, re, rw = pose_landmarks[12], pose_landmarks[14], pose_landmarks[16]
    lh, rh = pose_landmarks[23], pose_landmarks[24]

    left_visible = (ls.visibility > 0.4 and le.visibility > 0.4 and lw.visibility > 0.4)
    right_visible = (rs.visibility > 0.4 and re.visibility > 0.4 and rw.visibility > 0.4)

    if left_visible and right_visible:
        state["both_arms_warning"] = False

        # DOWN: both wrists are near or below hip level (y is larger as it goes down)
        # We use a threshold relative to the shoulder-hip distance to be robust
        # Let's say wrists should be lower than halfway between shoulder and hip
        mid_torso_y_left = (ls.y + lh.y) / 2.0
        mid_torso_y_right = (rs.y + rh.y) / 2.0
        
        both_down = (lw.y > mid_torso_y_left) and (rw.y > mid_torso_y_right)
        
        # UP: both wrists are near shoulder height
        # Allow wrists to be slightly below or above shoulders for a valid up position
        both_up = (lw.y < ls.y + 0.15) and (rw.y < rs.y + 0.15)

        if both_down:
            state["raise_stage"] = "down"

        if both_up and state["raise_stage"] == "down":
            state["raise_stage"] = "up"
            if current_prediction == "good_form":
                state["rep_count"] += 1
                print(f"  >> Rep counted! Total: {state['rep_count']}")
            else:
                print(f"  >> Bad rep ignored! (Form: {current_prediction})")
    else:
        state["both_arms_warning"] = True

    return state
