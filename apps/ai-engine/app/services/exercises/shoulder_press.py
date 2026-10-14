"""
Shoulder Press Exercise Module
===============================
Isolated configuration and rep-counting logic for the shoulder press.

To train this exercise:
  1. Add videos to training_videos/shoulder_press/good_form/ etc.
  2. Run: python tools/batch_processor.py --exercise shoulder_press
  3. Run: python tools/train_model.py --dataset ../../datasets/shoulder_press_dataset.csv
  4. Test: python live_test.py --exercise shoulder_press
"""

EXERCISE_NAME = "dumbbell_shoulder_press"
DISPLAY_NAME = "Dumbbell Shoulder Press"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Good form! Keep it up!",
    # Add more labels here after training, e.g.:
    # "elbows_flared": "Keep your elbows in front of your body!",
    # "back_arched": "Keep your back straight, no arching!",
    "idling": "",
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),       # Green
    # "elbows_flared": (0, 100, 255),
    # "back_arched": (0, 0, 255),
    "idling": (150, 150, 150),       # Gray
}


def count_reps(pose_landmarks, state, current_prediction):
    """
    Shoulder press rep counter.
    
    Tracks both arms going from DOWN (hands at shoulder height)
    to UP (hands above head) and back.
    
    Args:
        pose_landmarks: List of 33 MediaPipe landmarks.
        state: Dict holding rep counter state.
        current_prediction: The current smoothed model prediction string.
    
    Returns:
        Updated state dict.
    """
    if "rep_count" not in state:
        state["rep_count"] = 0
        state["press_stage"] = "down"
        state["both_arms_warning"] = False

    if len(pose_landmarks) <= 16:
        return state

    # Landmark aliases
    ls, le, lw = pose_landmarks[11], pose_landmarks[13], pose_landmarks[15]
    rs, re, rw = pose_landmarks[12], pose_landmarks[14], pose_landmarks[16]

    left_visible = (ls.visibility > 0.4 and le.visibility > 0.4 and lw.visibility > 0.4)
    right_visible = (rs.visibility > 0.4 and re.visibility > 0.4 and rw.visibility > 0.4)

    if left_visible and right_visible:
        state["both_arms_warning"] = False

        # DOWN: both wrists are near or below shoulder level
        both_down = (lw.y > ls.y - 0.05) and (rw.y > rs.y - 0.05)
        # UP: both wrists are well above the head (nose landmark index 0)
        nose = pose_landmarks[0]
        both_up = (lw.y < nose.y - 0.05) and (rw.y < nose.y - 0.05)

        if both_down:
            state["press_stage"] = "down"

        if both_up and state["press_stage"] == "down":
            state["press_stage"] = "up"
            if current_prediction == "good_form":
                state["rep_count"] += 1
                print(f"  >> Rep counted! Total: {state['rep_count']}")
            else:
                print(f"  >> Bad rep ignored! (Form: {current_prediction})")
    else:
        state["both_arms_warning"] = True

    return state
