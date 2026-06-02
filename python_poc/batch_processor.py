"""
FitSense Batch Video Processor
================================
Processes ALL exercises at once using the folder structure.
Automatically uses the folder name as the label.

USAGE:
  python batch_processor.py --exercise shoulder_press
  python batch_processor.py --exercise squat
  python batch_processor.py --exercise all

FOLDER STRUCTURE:
  training_videos/
    shoulder_press/
      good_form/       ← drop good form videos here
      elbows_flared/   ← drop bad form videos here
      back_arched/
      uneven_press/
    squat/
      good_form/
      knees_caving/
      ...
"""

import os
import sys
import argparse
import subprocess

VIDEOS_ROOT = os.path.join(os.path.dirname(__file__), "..", "training_videos")
DATASETS_DIR = os.path.join(os.path.dirname(__file__), "..", "datasets")
PROCESSOR_SCRIPT = os.path.join(os.path.dirname(__file__), "video_processor.py")
PYTHON_EXE = os.path.join(os.path.dirname(__file__), ".venv", "Scripts", "python.exe")

parser = argparse.ArgumentParser(description="Batch process training videos.")
parser.add_argument("--exercise", type=str, required=True,
                    help="Exercise name (folder name) or 'all' to process everything.")
parser.add_argument("--skip", type=int, default=2,
                    help="Process every Nth frame (default: 2).")
args = parser.parse_args()

# Resolve paths
VIDEOS_ROOT = os.path.abspath(VIDEOS_ROOT)
DATASETS_DIR = os.path.abspath(DATASETS_DIR)

if not os.path.exists(VIDEOS_ROOT):
    print(f"  ERROR: Training videos folder not found: {VIDEOS_ROOT}")
    sys.exit(1)

os.makedirs(DATASETS_DIR, exist_ok=True)

# Get exercises to process
if args.exercise == "all":
    exercises = [d for d in os.listdir(VIDEOS_ROOT)
                 if os.path.isdir(os.path.join(VIDEOS_ROOT, d))]
else:
    exercises = [args.exercise]

print("=" * 60)
print("  FitSense Batch Video Processor")
print("=" * 60)

for exercise in exercises:
    exercise_path = os.path.join(VIDEOS_ROOT, exercise)
    if not os.path.isdir(exercise_path):
        print(f"\n  ERROR: Exercise folder not found: {exercise_path}")
        continue

    # Each exercise gets its own dataset CSV
    output_csv = os.path.join(DATASETS_DIR, f"{exercise}_dataset.csv")

    # Remove old CSV to start fresh
    if os.path.exists(output_csv):
        os.remove(output_csv)

    print(f"\n  ── Exercise: {exercise.upper().replace('_', ' ')} ──")

    # Get all label subfolders
    label_folders = [d for d in os.listdir(exercise_path)
                     if os.path.isdir(os.path.join(exercise_path, d))]

    if not label_folders:
        print(f"    No label folders found in {exercise_path}")
        continue

    for label in sorted(label_folders):
        folder_path = os.path.join(exercise_path, label)

        # Check if folder has videos
        video_extensions = (".mp4", ".avi", ".mov", ".mkv", ".webm")
        videos = [f for f in os.listdir(folder_path)
                  if f.lower().endswith(video_extensions)]

        if not videos:
            print(f"    {label}: (empty - no videos yet)")
            continue

        print(f"    {label}: {len(videos)} video(s)")

        # Set the OUTPUT_CSV environment variable or pass it
        # We'll call video_processor.py for this folder
        cmd = [
            PYTHON_EXE, PROCESSOR_SCRIPT,
            "--folder", folder_path,
            "--label", label,
            "--skip", str(args.skip),
        ]

        # We need to temporarily change the output CSV
        # Instead, let's run it and then move the file
        env = os.environ.copy()
        env["FITSENSE_OUTPUT_CSV"] = output_csv

        result = subprocess.run(cmd, cwd=os.path.dirname(PROCESSOR_SCRIPT),
                                capture_output=True, text=True, env=env)

        if result.returncode != 0:
            print(f"      ERROR: {result.stderr[:200]}")
        else:
            # Count lines added
            print(f"      ✅ Processed successfully")

    if os.path.exists(output_csv):
        with open(output_csv, "r") as f:
            total = max(0, sum(1 for _ in f) - 1)
        print(f"\n    Total samples for {exercise}: {total}")
        print(f"    Dataset saved to: {output_csv}")
    else:
        # Data was saved to default dataset.csv in python_poc
        default_csv = os.path.join(os.path.dirname(PROCESSOR_SCRIPT), "dataset.csv")
        if os.path.exists(default_csv):
            with open(default_csv, "r") as f:
                total = max(0, sum(1 for _ in f) - 1)
            print(f"\n    Total samples: {total}")
            print(f"    Dataset: {default_csv}")

print("\n" + "=" * 60)
print("  Done! Next step:")
print("    python train_model.py")
print("=" * 60)
