"""
FitSense Batch Video Processor
================================
Processes ALL videos for a given exercise using the folder structure.
Automatically uses the folder name as the label.

USAGE:
  python tools/batch_processor.py --exercise bicep_curl
  python tools/batch_processor.py --exercise shoulder_press
  python tools/batch_processor.py --exercise all
"""

import os
import sys
import argparse
import subprocess

# Resolve paths relative to this script
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(SCRIPT_DIR)
PROJECT_ROOT = os.path.dirname(BACKEND_DIR)

VIDEOS_ROOT = os.path.join(BACKEND_DIR, "data", "training_videos")
DATASETS_DIR = os.path.join(BACKEND_DIR, "data", "datasets")
PROCESSOR_SCRIPT = os.path.join(SCRIPT_DIR, "video_processor.py")

# Use the venv Python if available, otherwise system Python
VENV_PYTHON = os.path.join(BACKEND_DIR, ".venv", "Scripts", "python.exe")
PYTHON_EXE = VENV_PYTHON if os.path.exists(VENV_PYTHON) else sys.executable

parser = argparse.ArgumentParser(description="Batch process training videos.")
parser.add_argument("--exercise", type=str, required=True,
                    help="Exercise name (folder name) or 'all' to process everything.")
parser.add_argument("--skip", type=int, default=2,
                    help="Process every Nth frame (default: 2).")
args = parser.parse_args()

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

    print(f"\n  -- Exercise: {exercise.upper().replace('_', ' ')} --")

    # Get all label subfolders
    label_folders = [d for d in os.listdir(exercise_path)
                     if os.path.isdir(os.path.join(exercise_path, d))]

    if not label_folders:
        print(f"    No label folders found in {exercise_path}")
        continue

    for label in sorted(label_folders):
        folder_path = os.path.join(exercise_path, label)

        video_extensions = (".mp4", ".avi", ".mov", ".mkv", ".webm")
        videos = [f for f in os.listdir(folder_path)
                  if f.lower().endswith(video_extensions)]

        if not videos:
            print(f"    {label}: (empty - no videos yet)")
            continue

        print(f"    {label}: {len(videos)} video(s)")

        cmd = [
            PYTHON_EXE, PROCESSOR_SCRIPT,
            "--folder", folder_path,
            "--label", label,
            "--skip", str(args.skip),
        ]

        env = os.environ.copy()
        env["FITSENSE_OUTPUT_CSV"] = output_csv

        result = subprocess.run(cmd, cwd=SCRIPT_DIR,
                                capture_output=True, text=True, env=env)

        if result.returncode != 0:
            print(f"      ERROR: {result.stderr[:200]}")
        else:
            print(f"      [OK] Processed successfully")

    if os.path.exists(output_csv):
        with open(output_csv, "r") as f:
            total = max(0, sum(1 for _ in f) - 1)
        print(f"\n    Total samples for {exercise}: {total}")
        print(f"    Dataset saved to: {output_csv}")

print("\n" + "=" * 60)
print("  Done! Next step:")
print("    python tools/train_model.py --dataset ../../datasets/<exercise>_dataset.csv")
print("=" * 60)
