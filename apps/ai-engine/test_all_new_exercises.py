"""
Comprehensive Test Suite for FitSense Exercise Modules
======================================================
Tests all newly created and updated exercise modules for:
1. Valid metadata (NAME, DISPLAY_NAME, FEEDBACK_MESSAGES, FEEDBACK_COLORS)
2. Landmark ingestion and state machine transitions
3. Rep counting accuracy across full motion trajectories
4. Form error detection triggers
5. WebSocket router model loader compatibility across all exercise aliases
"""

import sys
import os
import time
import unittest
import importlib

# Ensure ai-engine is in sys.path
BASE_DIR = os.path.realpath(os.path.join(os.path.dirname(__file__)))
sys.path.insert(0, BASE_DIR)

class LandmarkMock:
    def __init__(self, x=0.5, y=0.5, z=0.0, visibility=0.99):
        self.x = x
        self.y = y
        self.z = z
        self.visibility = visibility

def create_pose(joint_coords=None):
    """Create a list of 33 landmarks with default coordinates, updated by joint_coords dict."""
    landmarks = [LandmarkMock(0.5, 0.5, 0.0, 0.99) for _ in range(33)]
    if joint_coords:
        for idx, pt in joint_coords.items():
            landmarks[idx] = LandmarkMock(
                pt[0], pt[1], 
                pt[2] if len(pt) > 2 else 0.0, 
                pt[3] if len(pt) > 3 else 0.99
            )
    return landmarks


def feed_trajectory(mod, frames, state=None, time_delay=0.75):
    """Feeds a sequence of frames through analyze_form with simulated timing."""
    if state is None:
        state = {}
    for i, frame in enumerate(frames):
        if i == len(frames) - 1 and time_delay > 0:
            time.sleep(time_delay)
        state, pred = mod.analyze_form(frame, state, "good_form")
    return state, pred


class TestExerciseModules(unittest.TestCase):

    def test_bent_over_row(self):
        mod = importlib.import_module("app.services.exercises.barbell_bent_over_row")
        self.assertEqual(mod.EXERCISE_NAME, "barbell_bent_over_row")
        self.assertIn("good_form", mod.FEEDBACK_MESSAGES)
        self.assertIn("back_rounded", mod.FEEDBACK_MESSAGES)
        self.assertIn("torso_too_upright", mod.FEEDBACK_MESSAGES)

        # 1. Torso too upright test
        pose_upright = create_pose({
            11: (0.45, 0.3), 12: (0.55, 0.3),
            13: (0.45, 0.45), 14: (0.55, 0.45),
            15: (0.45, 0.6), 16: (0.55, 0.6),
            23: (0.45, 0.6), 24: (0.55, 0.6),
        })
        state, pred = mod.analyze_form(pose_upright, {}, "good_form")
        self.assertEqual(state["reps"], 0)
        self.assertEqual(pred, "torso_too_upright")

        # 2. Complete Row Repetition
        # Hinged torso: Hip at (0.40, 0.60), Shoulder at (0.60, 0.45)
        f_ext = create_pose({
            11: (0.60, 0.45), 12: (0.60, 0.45),
            13: (0.60, 0.60), 14: (0.60, 0.60),
            15: (0.60, 0.75), 16: (0.60, 0.75),
            23: (0.40, 0.60), 24: (0.40, 0.60),
        })
        f_pull = create_pose({
            11: (0.60, 0.45), 12: (0.60, 0.45),
            13: (0.52, 0.45), 14: (0.52, 0.45),
            15: (0.52, 0.58), 16: (0.52, 0.58),
            23: (0.40, 0.60), 24: (0.40, 0.60),
        })
        f_contract = create_pose({
            11: (0.60, 0.45), 12: (0.60, 0.45),
            13: (0.48, 0.38), 14: (0.48, 0.38),
            15: (0.55, 0.48), 16: (0.55, 0.48),
            23: (0.40, 0.60), 24: (0.40, 0.60),
        })
        f_lower = create_pose({
            11: (0.60, 0.45), 12: (0.60, 0.45),
            13: (0.54, 0.48), 14: (0.54, 0.48),
            15: (0.54, 0.62), 16: (0.54, 0.62),
            23: (0.40, 0.60), 24: (0.40, 0.60),
        })
        state, pred = feed_trajectory(mod, [f_ext, f_pull, f_contract, f_lower, f_ext])
        self.assertEqual(state["reps"], 1, "Rep counter should increment to 1 on valid row completion")

    def test_skull_crushers(self):
        mod = importlib.import_module("app.services.exercises.dumbbell_skull_crushers")
        self.assertEqual(mod.EXERCISE_NAME, "dumbbell_skull_crushers")
        self.assertIn("elbows_drifting", mod.FEEDBACK_MESSAGES)
        self.assertIn("incomplete_descent", mod.FEEDBACK_MESSAGES)

        # Lying on bench: Shoulder at (0.4, 0.5), Hip at (0.2, 0.5)
        f_lockout = create_pose({
            11: (0.4, 0.5), 12: (0.4, 0.5),
            13: (0.4, 0.35), 14: (0.4, 0.35),
            15: (0.4, 0.20), 16: (0.4, 0.20),
            23: (0.2, 0.5), 24: (0.2, 0.5),
        })
        f_mid_down = create_pose({
            11: (0.4, 0.5), 12: (0.4, 0.5),
            13: (0.4, 0.35), 14: (0.4, 0.35),
            15: (0.32, 0.28), 16: (0.32, 0.28),
            23: (0.2, 0.5), 24: (0.2, 0.5),
        })
        f_bottom = create_pose({
            11: (0.4, 0.5), 12: (0.4, 0.5),
            13: (0.4, 0.35), 14: (0.4, 0.35),
            15: (0.30, 0.42), 16: (0.30, 0.42),
            23: (0.2, 0.5), 24: (0.2, 0.5),
        })
        f_mid_up = create_pose({
            11: (0.4, 0.5), 12: (0.4, 0.5),
            13: (0.4, 0.35), 14: (0.4, 0.35),
            15: (0.35, 0.28), 16: (0.35, 0.28),
            23: (0.2, 0.5), 24: (0.2, 0.5),
        })
        state, pred = feed_trajectory(mod, [f_lockout, f_mid_down, f_bottom, f_mid_up, f_lockout])
        self.assertEqual(state["reps"], 1, "Rep counter should increment to 1 on skull crusher")

    def test_kettlebell_tricep_extensions(self):
        mod = importlib.import_module("app.services.exercises.kettlebell_tricep_extensions")
        self.assertEqual(mod.EXERCISE_NAME, "kettlebell_tricep_extensions")
        self.assertIn("arching_back", mod.FEEDBACK_MESSAGES)
        self.assertIn("upper_arms_drifting", mod.FEEDBACK_MESSAGES)

        # Overhead standing: Shoulder (0.5, 0.45), Elbow (0.5, 0.25)
        f_top = create_pose({
            11: (0.5, 0.45), 12: (0.5, 0.45),
            13: (0.5, 0.25), 14: (0.5, 0.25),
            15: (0.5, 0.10), 16: (0.5, 0.10),
            23: (0.5, 0.65), 24: (0.5, 0.65),
        })
        f_down = create_pose({
            11: (0.5, 0.45), 12: (0.5, 0.45),
            13: (0.5, 0.25), 14: (0.5, 0.25),
            15: (0.60, 0.20), 16: (0.60, 0.20),
            23: (0.5, 0.65), 24: (0.5, 0.65),
        })
        f_bottom = create_pose({
            11: (0.5, 0.45), 12: (0.5, 0.45),
            13: (0.5, 0.25), 14: (0.5, 0.25),
            15: (0.55, 0.38), 16: (0.55, 0.38),
            23: (0.5, 0.65), 24: (0.5, 0.65),
        })
        f_press = create_pose({
            11: (0.5, 0.45), 12: (0.5, 0.45),
            13: (0.5, 0.25), 14: (0.5, 0.25),
            15: (0.58, 0.18), 16: (0.58, 0.18),
            23: (0.5, 0.65), 24: (0.5, 0.65),
        })
        state, pred = feed_trajectory(mod, [f_top, f_down, f_bottom, f_press, f_top], time_delay=0.7)
        self.assertEqual(state["reps"], 1, "Rep counter should increment to 1 on tricep extension")

    def test_lunges(self):
        mod = importlib.import_module("app.services.exercises.forward_lunges")
        self.assertEqual(mod.EXERCISE_NAME, "forward_lunges")
        self.assertIn("knee_caving", mod.FEEDBACK_MESSAGES)
        self.assertIn("not_low_enough", mod.FEEDBACK_MESSAGES)

        # Standing: Hip (0.5, 0.45), Knee (0.5, 0.70), Ankle (0.5, 0.95)
        f_standing = create_pose({
            11: (0.5, 0.2), 12: (0.5, 0.2),
            23: (0.45, 0.45), 24: (0.55, 0.45),
            25: (0.45, 0.70), 26: (0.55, 0.70),
            27: (0.45, 0.95), 28: (0.55, 0.95),
        })
        f_descending = create_pose({
            11: (0.5, 0.25), 12: (0.5, 0.25),
            23: (0.45, 0.52), 24: (0.55, 0.52),
            25: (0.38, 0.65), 26: (0.60, 0.78),
            27: (0.35, 0.90), 28: (0.70, 0.95),
        })
        f_bottom = create_pose({
            11: (0.5, 0.30), 12: (0.5, 0.30),
            23: (0.45, 0.60), 24: (0.55, 0.60),
            25: (0.30, 0.60), 26: (0.65, 0.85),
            27: (0.30, 0.85), 28: (0.75, 0.95),
        })
        f_ascending = create_pose({
            11: (0.5, 0.25), 12: (0.5, 0.25),
            23: (0.45, 0.52), 24: (0.55, 0.52),
            25: (0.38, 0.65), 26: (0.60, 0.78),
            27: (0.35, 0.90), 28: (0.70, 0.95),
        })
        state, pred = feed_trajectory(mod, [f_standing, f_descending, f_bottom, f_ascending, f_standing], time_delay=0.7)
        self.assertEqual(state["reps"], 1, "Rep counter should increment to 1 on forward lunge")

    def test_bulgarian_split_squats(self):
        mod = importlib.import_module("app.services.exercises.bulgarian_split_squats")
        self.assertEqual(mod.EXERCISE_NAME, "bulgarian_split_squats")
        self.assertIn("knee_caving", mod.FEEDBACK_MESSAGES)
        self.assertIn("chest_collapsing", mod.FEEDBACK_MESSAGES)
        self.assertIn("squat_detected", mod.FEEDBACK_MESSAGES)

        # 1. Genuine Bulgarian Split Squat:
        # Front leg on ground (Ankle 27 at 0.95), rear foot elevated on bench (Ankle 28 at 0.70)
        f_standing = create_pose({
            11: (0.5, 0.2), 12: (0.5, 0.2),
            23: (0.45, 0.45), 24: (0.55, 0.45),
            25: (0.45, 0.70), 26: (0.65, 0.58),
            27: (0.45, 0.95), 28: (0.70, 0.70),
        })
        f_descending = create_pose({
            11: (0.48, 0.25), 12: (0.48, 0.25),
            23: (0.45, 0.52), 24: (0.55, 0.52),
            25: (0.38, 0.65), 26: (0.65, 0.65),
            27: (0.35, 0.90), 28: (0.70, 0.70),
        })
        f_bottom = create_pose({
            11: (0.48, 0.30), 12: (0.48, 0.30),
            23: (0.45, 0.60), 24: (0.55, 0.60),
            25: (0.30, 0.60), 26: (0.65, 0.75),
            27: (0.30, 0.85), 28: (0.70, 0.70),
        })
        f_ascending = create_pose({
            11: (0.48, 0.25), 12: (0.48, 0.25),
            23: (0.45, 0.52), 24: (0.55, 0.52),
            25: (0.38, 0.65), 26: (0.65, 0.65),
            27: (0.35, 0.90), 28: (0.70, 0.70),
        })
        state, pred = feed_trajectory(mod, [f_standing, f_descending, f_bottom, f_ascending, f_standing], time_delay=0.7)
        self.assertEqual(state["reps"], 1, "Rep counter should increment to 1 on split squat")

        # 2. Regular Squat Attempt:
        # Both feet planted side-by-side on floor at (0.45, 0.95) and (0.55, 0.95), knees flex symmetrically
        sq_standing = create_pose({
            11: (0.45, 0.2), 12: (0.55, 0.2),
            23: (0.45, 0.45), 24: (0.55, 0.45),
            25: (0.45, 0.70), 26: (0.55, 0.70),
            27: (0.45, 0.95), 28: (0.55, 0.95),
        })
        sq_descending = create_pose({
            11: (0.45, 0.25), 12: (0.55, 0.25),
            23: (0.45, 0.58), 24: (0.55, 0.58),
            25: (0.36, 0.75), 26: (0.64, 0.75),
            27: (0.45, 0.95), 28: (0.55, 0.95),
        })
        sq_bottom = create_pose({
            11: (0.45, 0.35), 12: (0.55, 0.35),
            23: (0.45, 0.65), 24: (0.55, 0.65),
            25: (0.35, 0.75), 26: (0.65, 0.75),
            27: (0.45, 0.95), 28: (0.55, 0.95),
        })
        sq_ascending = create_pose({
            11: (0.45, 0.25), 12: (0.55, 0.25),
            23: (0.45, 0.58), 24: (0.55, 0.58),
            25: (0.36, 0.75), 26: (0.64, 0.75),
            27: (0.45, 0.95), 28: (0.55, 0.95),
        })

        sq_state = {}
        sq_state, sq_pred = feed_trajectory(mod, [sq_standing, sq_descending, sq_bottom, sq_ascending, sq_standing], time_delay=0.7, state=sq_state)
        self.assertEqual(sq_state["reps"], 0, "Rep counter should NOT increment on regular squat in Bulgarian split squats")
        self.assertEqual(sq_pred, "squat_detected", "Should return squat_detected feedback when bilateral squat is performed")

    def test_kettlebell_swings(self):
        mod = importlib.import_module("app.services.exercises.kettlebell_swings")
        self.assertEqual(mod.EXERCISE_NAME, "kettlebell_swings")
        self.assertIn("squatting_swing", mod.FEEDBACK_MESSAGES)
        self.assertIn("hyperextending_back", mod.FEEDBACK_MESSAGES)

        # Standing lockout: Hip straight (0.5, 0.5), Knee (0.5, 0.75), Ankle (0.5, 0.95)
        f_standing = create_pose({
            11: (0.5, 0.2), 12: (0.5, 0.2),
            15: (0.5, 0.4), 16: (0.5, 0.4),
            23: (0.5, 0.5), 24: (0.5, 0.5),
            25: (0.5, 0.75), 26: (0.5, 0.75),
            27: (0.5, 0.95), 28: (0.5, 0.95),
        })
        f_hike_start = create_pose({
            11: (0.55, 0.32), 12: (0.55, 0.32),
            15: (0.45, 0.50), 16: (0.45, 0.50),
            23: (0.42, 0.52), 24: (0.42, 0.52),
            25: (0.49, 0.75), 26: (0.49, 0.75),
            27: (0.5, 0.95), 28: (0.5, 0.95),
        })
        f_hike_deep = create_pose({
            11: (0.62, 0.45), 12: (0.62, 0.45),
            15: (0.38, 0.60), 16: (0.38, 0.60),
            23: (0.33, 0.53), 24: (0.33, 0.53),
            25: (0.48, 0.75), 26: (0.48, 0.75),
            27: (0.5, 0.95), 28: (0.5, 0.95),
        })
        f_drive = create_pose({
            11: (0.53, 0.28), 12: (0.53, 0.28),
            15: (0.45, 0.45), 16: (0.45, 0.45),
            23: (0.46, 0.51), 24: (0.46, 0.51),
            25: (0.49, 0.75), 26: (0.49, 0.75),
            27: (0.5, 0.95), 28: (0.5, 0.95),
        })
        state, pred = feed_trajectory(mod, [f_standing, f_hike_start, f_hike_deep, f_drive, f_standing], time_delay=0.7)
        self.assertEqual(state["reps"], 1, "Rep counter should increment to 1 on swing")

    def test_push_ups(self):
        mod = importlib.import_module("app.services.exercises.push_ups")
        self.assertEqual(mod.EXERCISE_NAME, "push_ups")
        self.assertIn("hips_sagging", mod.FEEDBACK_MESSAGES)
        self.assertIn("hips_piked", mod.FEEDBACK_MESSAGES)

        # High plank lockout
        f_plank = create_pose({
            11: (0.7, 0.4), 12: (0.7, 0.4),
            13: (0.7, 0.55), 14: (0.7, 0.55),
            15: (0.7, 0.7), 16: (0.7, 0.7),
            23: (0.5, 0.4), 24: (0.5, 0.4),
            27: (0.2, 0.4), 28: (0.2, 0.4),
        })
        f_lowering = create_pose({
            11: (0.7, 0.50), 12: (0.7, 0.50),
            13: (0.74, 0.58), 14: (0.74, 0.58),
            15: (0.7, 0.7), 16: (0.7, 0.7),
            23: (0.5, 0.50), 24: (0.5, 0.50),
            27: (0.2, 0.45), 28: (0.2, 0.45),
        })
        f_bottom = create_pose({
            11: (0.7, 0.65), 12: (0.7, 0.65),
            13: (0.78, 0.60), 14: (0.78, 0.60),
            15: (0.7, 0.7), 16: (0.7, 0.7),
            23: (0.5, 0.60), 24: (0.5, 0.60),
            27: (0.2, 0.55), 28: (0.2, 0.55),
        })
        f_pressing = create_pose({
            11: (0.7, 0.50), 12: (0.7, 0.50),
            13: (0.74, 0.58), 14: (0.74, 0.58),
            15: (0.7, 0.7), 16: (0.7, 0.7),
            23: (0.5, 0.50), 24: (0.5, 0.50),
            27: (0.2, 0.45), 28: (0.2, 0.45),
        })
        state, pred = feed_trajectory(mod, [f_plank, f_lowering, f_bottom, f_pressing, f_plank], time_delay=0.7)
        self.assertEqual(state["reps"], 1, "Rep counter should increment to 1 on push up")

    def test_pull_ups(self):
        mod = importlib.import_module("app.services.exercises.pull_ups")
        self.assertEqual(mod.EXERCISE_NAME, "pull_ups")
        self.assertIn("incomplete_descent", mod.FEEDBACK_MESSAGES)
        self.assertIn("incomplete_pull", mod.FEEDBACK_MESSAGES)

        # Dead hang: Wrists at (0.5, 0.15), Shoulders at (0.5, 0.40), Elbows (0.5, 0.28)
        f_hang = create_pose({
            11: (0.5, 0.40), 12: (0.5, 0.40),
            13: (0.5, 0.28), 14: (0.5, 0.28),
            15: (0.5, 0.15), 16: (0.5, 0.15),
            23: (0.5, 0.65), 24: (0.5, 0.65),
        })
        f_pulling = create_pose({
            11: (0.5, 0.28), 12: (0.5, 0.28),
            13: (0.42, 0.22), 14: (0.42, 0.22),
            15: (0.5, 0.15), 16: (0.5, 0.15),
            23: (0.5, 0.55), 24: (0.5, 0.55),
        })
        f_top = create_pose({
            11: (0.5, 0.16), 12: (0.5, 0.16),
            13: (0.38, 0.20), 14: (0.38, 0.20),
            15: (0.5, 0.15), 16: (0.5, 0.15),
            23: (0.5, 0.45), 24: (0.5, 0.45),
        })
        f_lowering = create_pose({
            11: (0.5, 0.35), 12: (0.5, 0.35),
            13: (0.46, 0.25), 14: (0.46, 0.25),
            15: (0.5, 0.15), 16: (0.5, 0.15),
            23: (0.5, 0.60), 24: (0.5, 0.60),
        })
        state, pred = feed_trajectory(mod, [f_hang, f_pulling, f_top, f_lowering, f_hang], time_delay=0.7)
        self.assertEqual(state["reps"], 1, "Rep counter should increment to 1 on pull up")

    def test_triceps_dips(self):
        mod = importlib.import_module("app.services.exercises.triceps_dips")
        self.assertEqual(mod.EXERCISE_NAME, "triceps_dips")
        self.assertIn("hips_drifting_away", mod.FEEDBACK_MESSAGES)
        self.assertIn("insufficient_depth", mod.FEEDBACK_MESSAGES)

        # Top lockout: Shoulder (0.5, 0.4), Elbow (0.5, 0.55), Wrist (0.5, 0.70)
        f_lockout = create_pose({
            11: (0.5, 0.40), 12: (0.5, 0.40),
            13: (0.5, 0.55), 14: (0.5, 0.55),
            15: (0.5, 0.70), 16: (0.5, 0.70),
            23: (0.48, 0.65), 24: (0.48, 0.65),
        })
        f_lowering = create_pose({
            11: (0.5, 0.48), 12: (0.5, 0.48),
            13: (0.42, 0.58), 14: (0.42, 0.58),
            15: (0.5, 0.70), 16: (0.5, 0.70),
            23: (0.48, 0.72), 24: (0.48, 0.72),
        })
        f_bottom = create_pose({
            11: (0.5, 0.58), 12: (0.5, 0.58),
            13: (0.38, 0.60), 14: (0.38, 0.60),
            15: (0.5, 0.70), 16: (0.5, 0.70),
            23: (0.48, 0.80), 24: (0.48, 0.80),
        })
        f_pressing = create_pose({
            11: (0.5, 0.43), 12: (0.5, 0.43),
            13: (0.46, 0.56), 14: (0.46, 0.56),
            15: (0.5, 0.70), 16: (0.5, 0.70),
            23: (0.48, 0.68), 24: (0.48, 0.68),
        })
        state, pred = feed_trajectory(mod, [f_lockout, f_lowering, f_bottom, f_pressing, f_lockout], time_delay=0.7)
        self.assertEqual(state["reps"], 1, "Rep counter should increment to 1 on dip")

    def test_romanian_deadlift(self):
        mod = importlib.import_module("app.services.exercises.barbell_romanian_deadlift")
        self.assertEqual(mod.EXERCISE_NAME, "barbell_romanian_deadlift")
        self.assertIn("bending_knees_too_much", mod.FEEDBACK_MESSAGES)
        self.assertIn("back_rounded", mod.FEEDBACK_MESSAGES)

        # Standing lockout: Shoulder (0.5, 0.25), Hip (0.5, 0.55), Knee (0.5, 0.75), Ankle (0.5, 0.95)
        f_standing = create_pose({
            11: (0.5, 0.25), 12: (0.5, 0.25),
            23: (0.5, 0.55), 24: (0.5, 0.55),
            25: (0.5, 0.75), 26: (0.5, 0.75),
            27: (0.5, 0.95), 28: (0.5, 0.95),
        })
        f_hinging = create_pose({
            11: (0.58, 0.35), 12: (0.58, 0.35),
            23: (0.42, 0.56), 24: (0.42, 0.56),
            25: (0.48, 0.75), 26: (0.48, 0.75),
            27: (0.5, 0.95), 28: (0.5, 0.95),
        })
        f_bottom = create_pose({
            11: (0.65, 0.48), 12: (0.65, 0.48),
            23: (0.35, 0.58), 24: (0.35, 0.58),
            25: (0.47, 0.75), 26: (0.47, 0.75),
            27: (0.5, 0.95), 28: (0.5, 0.95),
        })
        f_ascending = create_pose({
            11: (0.58, 0.35), 12: (0.58, 0.35),
            23: (0.42, 0.56), 24: (0.42, 0.56),
            25: (0.48, 0.75), 26: (0.48, 0.75),
            27: (0.5, 0.95), 28: (0.5, 0.95),
        })
        state, pred = feed_trajectory(mod, [f_standing, f_hinging, f_bottom, f_ascending, f_standing], time_delay=0.7)
        self.assertEqual(state["reps"], 1, "Rep counter should increment to 1 on RDL")

    def test_bench_press(self):
        mod = importlib.import_module("app.services.exercises.barbell_bench_press")
        self.assertEqual(mod.EXERCISE_NAME, "barbell_bench_press")
        self.assertIn("elbows_flaring", mod.FEEDBACK_MESSAGES)
        self.assertIn("incomplete_lockout", mod.FEEDBACK_MESSAGES)

        # Lying on bench: Shoulder (0.4, 0.5), Elbow (0.4, 0.35), Wrist (0.4, 0.20)
        f_lockout = create_pose({
            11: (0.4, 0.5), 12: (0.4, 0.5),
            13: (0.4, 0.35), 14: (0.4, 0.35),
            15: (0.4, 0.20), 16: (0.4, 0.20),
            23: (0.2, 0.5), 24: (0.2, 0.5),
        })
        f_lowering = create_pose({
            11: (0.4, 0.5), 12: (0.4, 0.5),
            13: (0.45, 0.40), 14: (0.45, 0.40),
            15: (0.42, 0.30), 16: (0.42, 0.30),
            23: (0.2, 0.5), 24: (0.2, 0.5),
        })
        f_chest = create_pose({
            11: (0.4, 0.5), 12: (0.4, 0.5),
            13: (0.48, 0.52), 14: (0.48, 0.52),
            15: (0.42, 0.45), 16: (0.42, 0.45),
            23: (0.2, 0.5), 24: (0.2, 0.5),
        })
        f_pressing = create_pose({
            11: (0.4, 0.5), 12: (0.4, 0.5),
            13: (0.45, 0.40), 14: (0.45, 0.40),
            15: (0.42, 0.30), 16: (0.42, 0.30),
            23: (0.2, 0.5), 24: (0.2, 0.5),
        })
        state, pred = feed_trajectory(mod, [f_lockout, f_lowering, f_chest, f_pressing, f_lockout], time_delay=0.7)
        self.assertEqual(state["reps"], 1, "Rep counter should increment to 1 on bench press")

    def test_russian_twists(self):
        mod = importlib.import_module("app.services.exercises.russian_twists")
        self.assertEqual(mod.EXERCISE_NAME, "russian_twists")
        self.assertIn("moving_only_arms", mod.FEEDBACK_MESSAGES)

        # Seated position: Hip (0.5, 0.65), Shoulder (0.5, 0.45)
        f_center = create_pose({
            11: (0.45, 0.45, 0.0), 12: (0.55, 0.45, 0.0),
            15: (0.50, 0.55), 16: (0.50, 0.55),
            23: (0.47, 0.65), 24: (0.53, 0.65),
        })
        f_left = create_pose({
            11: (0.43, 0.45, -0.10), 12: (0.53, 0.45, 0.10),
            15: (0.35, 0.58), 16: (0.35, 0.58),
            23: (0.47, 0.65), 24: (0.53, 0.65),
        })
        f_right = create_pose({
            11: (0.47, 0.45, 0.10), 12: (0.57, 0.45, -0.10),
            15: (0.65, 0.58), 16: (0.65, 0.58),
            23: (0.47, 0.65), 24: (0.53, 0.65),
        })
        state = {}
        state, _ = mod.analyze_form(f_center, state, "good_form")
        state, _ = mod.analyze_form(f_left, state, "good_form")
        time.sleep(0.7)
        state, _ = mod.analyze_form(f_right, state, "good_form")
        self.assertEqual(state["reps"], 1, "Rep counter should increment to 1 on bilateral twist cycle")

    def test_dumbbell_hammer_curls(self):
        mod = importlib.import_module("app.services.exercises.dumbbell_hammer_curls")
        self.assertEqual(mod.EXERCISE_NAME, "dumbbell_hammer_curls")
        self.assertIn("good_form", mod.FEEDBACK_MESSAGES)
        # CRITICAL: Hammer curls MUST NOT have "palms up" / "palm_down" feedback!
        self.assertNotIn("palm_down", mod.FEEDBACK_MESSAGES)
        self.assertNotIn("palm_down", mod.FEEDBACK_COLORS)

        # Neutral hammer grip: thumbs up (y=0.72), pinkies down (y=0.77)
        f_down = create_pose({
            0: (0.50, 0.20),
            11: (0.40, 0.35), 12: (0.60, 0.35),
            13: (0.40, 0.55), 14: (0.60, 0.55),
            15: (0.40, 0.75), 16: (0.60, 0.75),
            17: (0.38, 0.77), 18: (0.62, 0.77),
            19: (0.40, 0.78), 20: (0.60, 0.78),
            21: (0.40, 0.72), 22: (0.60, 0.72),
            23: (0.45, 0.70), 24: (0.55, 0.70),
        })

        f_curled = create_pose({
            0: (0.50, 0.20),
            11: (0.40, 0.35), 12: (0.60, 0.35),
            13: (0.40, 0.55), 14: (0.60, 0.55),
            15: (0.40, 0.38), 16: (0.60, 0.38),
            17: (0.38, 0.42), 18: (0.62, 0.42),
            19: (0.40, 0.37), 20: (0.60, 0.37),
            21: (0.40, 0.32), 22: (0.60, 0.32),
            23: (0.45, 0.70), 24: (0.55, 0.70),
        })

        state = {}
        state, pred = mod.analyze_form(f_down, state, "good_form")
        self.assertEqual(state["stage"], "down")
        self.assertNotIn("palm_down", pred)

        state, pred = mod.analyze_form(f_curled, state, "good_form")
        self.assertEqual(state["reps"], 1, "Rep should count on valid hammer curl with vertical neutral grip")
        self.assertEqual(pred, ["good_form"])
        self.assertNotIn("palm_down", pred)

    def test_websocket_router_model_loading(self):
        """Verify that load_exercise_model properly loads all new exercise models."""
        from app.api.routers.ws import load_exercise_model
        
        exercises_to_test = [
            "dumbbell_hammer_curls",
            "hammer_curls",
            "hammer_curl",
            "barbell_bent_over_row",
            "kettlebell_rows",
            "dumbbell_skull_crushers",
            "kettlebell_tricep_extensions",
            "forward_lunges",
            "dumbbell_forward_lunges",
            "bulgarian_split_squats",
            "kettlebell_swings",
            "push_ups",
            "pull_ups",
            "russian_twists",
            "triceps_dips",
            "barbell_romanian_deadlift",
            "barbell_overhead_press",
            "barbell_bench_press",
        ]
        
        for ex in exercises_to_test:
            model_data, mod = load_exercise_model(ex)
            self.assertIsNotNone(model_data, f"Failed to load model for {ex}")
            self.assertIsNotNone(mod, f"Failed to load exercise module for {ex}")
            self.assertTrue(hasattr(mod, "analyze_form"), f"Module {ex} missing analyze_form")
            self.assertTrue(hasattr(mod, "FEEDBACK_MESSAGES"), f"Module {ex} missing FEEDBACK_MESSAGES")


if __name__ == "__main__":
    unittest.main()
