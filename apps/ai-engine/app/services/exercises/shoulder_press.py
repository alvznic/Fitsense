"""
Shoulder Press Exercise Module
===============================
Clinical-grade configuration, real-time biomechanics form analyzer,
and rep counter for the overhead shoulder press.
"""

import time
import sys
import os
import numpy as np

# Add ai-engine root to path so imports work
sys.path.insert(0, os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
from app.services.ml.pose_engine import calculate_angle, calculate_distance, calculate_angle_3d

EXERCISE_NAME = "dumbbell_shoulder_press"
DISPLAY_NAME = "Dumbbell Shoulder Press"

# ─── Voice Feedback ──────────────────────────────────────────────────────
FEEDBACK_MESSAGES = {
    "good_form": "Good form! Keep it up!",
    "idling": "Bring dumbbells to shoulders and press overhead!",
    "lazy_idling": "Start shoulder press now!",
    "uneven_press": "Press both arms evenly together!",
    "elbows_too_low": "Don't drop your elbows below chest level!",
    "incomplete_rep": "Press all the way up to full lockout!",
    "back_arched": "Keep your core tight! Don't arch your back.",
    "elbows_flared": "Keep your elbows slightly in front of you.",
    "too_fast": "Control the weight! Slow down your reps.",
    "not_ready": "Please face the camera to start!",
    "arms_hidden": "Please step back to show your full arms!",
}

# ─── HUD Colors (BGR) ───────────────────────────────────────────────────
FEEDBACK_COLORS = {
    "good_form": (0, 255, 0),        # Green
    "idling": (150, 150, 150),       # Gray
    "lazy_idling": (0, 255, 0),       # Green
    "uneven_press": (0, 165, 255),    # Orange
    "elbows_too_low": (0, 0, 255),   # Red
    "incomplete_rep": (0, 255, 255), # Yellow
    "back_arched": (0, 0, 255),      # Red
    "elbows_flared": (0, 165, 255),  # Orange
    "too_fast": (0, 0, 255),        # Red
    "not_ready": (0, 0, 0),          # Black / Hidden
    "arms_hidden": (0, 0, 255),      # Red
}

class DummyPoint:
    def __init__(self, x, y):
        self.x = x
        self.y = y


def analyze_form(pose_landmarks, state, current_prediction):
    """
    Real-time biomechanics form analysis and rep counter for Shoulder Press.
    """
    if "reps" not in state:
        state["reps"] = 0
        state["rep_count"] = 0
        state["stage"] = "idle"
        state["last_rep_time"] = time.time()
        state["is_rep_valid"] = True
        state["last_error"] = None
        state["override_error"] = None
        state["override_frames"] = 0
        state["rep_in_progress"] = False
        state["both_arms_warning"] = False
        state["good_form_start"] = None

    if len(pose_landmarks) <= 16:
        return state, "not_ready"

    # Key landmark references
    nose = pose_landmarks[0]
    ls, rs = pose_landmarks[11], pose_landmarks[12]
    le, re = pose_landmarks[13], pose_landmarks[14]
    lw, rw = pose_landmarks[15], pose_landmarks[16]
    lh, rh = pose_landmarks[23], pose_landmarks[24]

    # 1. Camera Framing & Readiness Checks
    if ls.visibility < 0.40 or rs.visibility < 0.40:
        return state, "not_ready"

    shoulder_width = calculate_distance(ls, rs)
    torso_height = calculate_distance(ls, lh)
    ratio = shoulder_width / (torso_height + 0.0001)

    # User facing away or standing sideways
    if nose.visibility < 0.35 or ratio < 0.36:
        return state, "not_ready"

    # Arms / Hands visibility and framing checks
    left_vis = (ls.visibility > 0.35 and le.visibility > 0.35 and lw.visibility > 0.35)
    right_vis = (rs.visibility > 0.35 and re.visibility > 0.35 and rw.visibility > 0.35)
    hands_cropped_top = (lw.y < 0.035 or rw.y < 0.035)
    hands_cropped_sides = (lw.x < 0.02 or lw.x > 0.98 or rw.x < 0.02 or rw.x > 0.98)
    elbows_cropped_sides = (le.x < 0.02 or le.x > 0.98 or re.x < 0.02 or re.x > 0.98)

    if not (left_vis and right_vis) or hands_cropped_top or hands_cropped_sides or elbows_cropped_sides:
        state["both_arms_warning"] = True
        return state, "arms_hidden"

    state["both_arms_warning"] = False

    # 2. Joint Angles and Coordinate Metrics
    l_elbow_angle = calculate_angle(ls, le, lw)
    r_elbow_angle = calculate_angle(rs, re, rw)
    avg_elbow_angle = (l_elbow_angle + r_elbow_angle) / 2.0

    avg_shoulder_y = (ls.y + rs.y) / 2.0
    avg_wrist_y = (lw.y + rw.y) / 2.0

    active_errors = []

    # 3. Rule-Based Biomechanics Checks
    # A. Uneven Press: While pressing, both wrists should stay level
    if avg_wrist_y < avg_shoulder_y + 0.04:
        wrist_height_diff = abs(lw.y - rw.y)
        angle_diff = abs(l_elbow_angle - r_elbow_angle)
        if wrist_height_diff > 0.09 or angle_diff > 30.0:
            active_errors.append("uneven_press")

    # B. Elbows Dropping Too Low (bottoming out past chest)
    if lw.y > ls.y + 0.16 or rw.y > rs.y + 0.16:
        active_errors.append("elbows_too_low")

    # C. Flared Elbows: Forearms tilting inside wrists (wrists collapsing inward)
    if lw.x > le.x + 0.075 or rw.x < re.x - 0.075:
        active_errors.append("elbows_flared")

    # D. Lumbar Arching: Hips pushing forward relative to torso axis
    if len(pose_landmarks) > 26:
        lk, rk = pose_landmarks[25], pose_landmarks[26]
        if lk.visibility > 0.35 and rk.visibility > 0.35:
            mid_s = DummyPoint((ls.x + rs.x) / 2.0, (ls.y + rs.y) / 2.0)
            mid_h = DummyPoint((lh.x + rh.x) / 2.0, (lh.y + rh.y) / 2.0)
            mid_k = DummyPoint((lk.x + rk.x) / 2.0, (lk.y + rk.y) / 2.0)
            spine_angle = calculate_angle(mid_s, mid_h, mid_k)
            if spine_angle < 162.0:
                active_errors.append("back_arched")

    # Invalidate current rep if a mechanical fault occurred
    if active_errors:
        state["is_rep_valid"] = False
        state["last_error"] = active_errors[0]

    # 4. Rep Counting State Machine (Down -> Pressing -> Up -> Count)
    # Wrists near shoulders (Starting racked position, strictly below nose and near clavicles)
    wrists_at_shoulders = (
        (lw.y > nose.y + 0.02) and (rw.y > nose.y + 0.02) and
        (lw.y > avg_shoulder_y - 0.06) and (rw.y > avg_shoulder_y - 0.06) and
        (lw.y < avg_shoulder_y + 0.14) and (rw.y < avg_shoulder_y + 0.14)
    )
    elbows_bent = (l_elbow_angle < 115.0) and (r_elbow_angle < 115.0)

    # Hands fully extended overhead
    both_overhead = (lw.y < nose.y + 0.04) and (rw.y < nose.y + 0.04)
    both_locked_out = (l_elbow_angle > 128.0) and (r_elbow_angle > 128.0)

    # Detect user actively pressing upward past head level
    if state["stage"] == "down" and (lw.y < nose.y and rw.y < nose.y):
        state["rep_in_progress"] = True
        state["override_error"] = None
        state["override_frames"] = 0
        state["good_form_start"] = None

    # Transition to DOWN (Ready position at shoulders)
    if wrists_at_shoulders and elbows_bent:
        if state["stage"] == "idle":
            state["stage"] = "down"
            state["is_rep_valid"] = True
            state["last_error"] = None
            state["rep_in_progress"] = False
            state["override_error"] = None
            state["override_frames"] = 0
        elif state["stage"] == "up":
            # Successful rep cycle completed by returning to shoulders
            state["stage"] = "down"
            state["is_rep_valid"] = True
            state["last_error"] = None
            state["rep_in_progress"] = False
            state["override_error"] = None
            state["override_frames"] = 0
            state["good_form_start"] = None
        elif state["stage"] == "down" and state.get("rep_in_progress"):
            # An incomplete rep was attempted and returned back to shoulders without locking out
            state["override_error"] = "incomplete_rep"
            state["override_frames"] = 6
            state["rep_in_progress"] = False
            state["good_form_start"] = None
            print("  >> Incomplete rep detected! (Returned to shoulders without lockout)", flush=True)

    # Transition to UP (Overhead Lockout Trigger)
    if both_overhead and both_locked_out:
        if state["stage"] == "down":
            # Check if this rep was performed cleanly
            if not state.get("is_rep_valid", True):
                print(f"  >> Bad rep ignored! (Fault: {state.get('last_error', 'unknown')})", flush=True)
            elif active_errors:
                print(f"  >> Bad rep ignored! (Active fault: {active_errors[0]})", flush=True)
            elif current_prediction not in ["good_form", "idling"]:
                print(f"  >> Bad rep ignored! (ML Form: {current_prediction})", flush=True)
            else:
                now = time.time()
                time_taken = now - state.get("last_rep_time", 0)
                if time_taken < 0.75:
                    state["override_error"] = "too_fast"
                    state["override_frames"] = 15
                else:
                    state["override_error"] = None
                    state["override_frames"] = 0

                state["reps"] += 1
                state["rep_count"] = state["reps"]
                state["last_rep_time"] = now
                print(f"  >> Rep counted! Total: {state['reps']}", flush=True)

            state["stage"] = "up"
            state["rep_in_progress"] = False
            if state.get("override_error") != "too_fast":
                state["override_error"] = None
                state["override_frames"] = 0
            state["good_form_start"] = None

    # 5. Determine Final Verdict for Voice HUD
    if active_errors:
        state["good_form_start"] = None
        final_prediction = active_errors[0]
    elif state.get("override_frames", 0) > 0:
        state["good_form_start"] = None
        state["override_frames"] -= 1
        final_prediction = state["override_error"]
    elif state["stage"] == "idle":
        state["good_form_start"] = None
        final_prediction = "idling"
    else:
        final_prediction = "good_form"
        # If in ready position (stage == "down" at shoulders) and waiting
        if state["stage"] == "down" and not state.get("rep_in_progress"):
            if state.get("good_form_start") is None:
                state["good_form_start"] = time.time()
            elif time.time() - state["good_form_start"] >= 3.0:
                final_prediction = "lazy_idling"
        else:
            state["good_form_start"] = None

    return state, final_prediction


def count_reps(pose_landmarks, state, current_prediction):
    """
    Backward-compatible wrapper for legacy callers.
    """
    updated_state, _ = analyze_form(pose_landmarks, state, current_prediction)
    return updated_state

