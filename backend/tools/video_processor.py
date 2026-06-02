"""
FitSense Video Processor - Extract Pose Data from Video Files
==============================================================
Processes video files and extracts MediaPipe pose landmarks into CSV format.

USAGE:
  python video_processor.py --video "path/to/video.mp4" --label good_form
  python video_processor.py --folder "path/to/videos/" --label good_form
"""

import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import csv
import os
import sys
import argparse
import glob
import numpy as np

# ─── Configuration ───────────────────────────────────────────────────────
MODEL_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pose_landmarker_heavy.task")
OUTPUT_CSV = os.environ.get("FITSENSE_OUTPUT_CSV", "dataset.csv")

# ─── Parse arguments ────────────────────────────────────────────────────
parser = argparse.ArgumentParser(description="Extract pose data from video files.")
parser.add_argument("--video", type=str, help="Path to a single video file.")
parser.add_argument("--folder", type=str, help="Path to a folder of video files.")
parser.add_argument("--label", type=str, required=True,
                    help="Label for all frames in this video (e.g., good_form, elbows_moving).")
parser.add_argument("--skip", type=int, default=1,
                    help="Process every Nth frame (default: 1 = every frame).")
args = parser.parse_args()

if not args.video and not args.folder:
    parser.error("You must specify either --video or --folder.")

# ─── Collect video paths ────────────────────────────────────────────────
video_paths = []
if args.video:
    if not os.path.exists(args.video):
        print(f"  ERROR: Video file not found: {args.video}")
        sys.exit(1)
    video_paths.append(args.video)
elif args.folder:
    if not os.path.isdir(args.folder):
        print(f"  ERROR: Folder not found: {args.folder}")
        sys.exit(1)
    extensions = ["*.mp4", "*.avi", "*.mov", "*.mkv", "*.webm"]
    for ext in extensions:
        video_paths.extend(glob.glob(os.path.join(args.folder, ext)))
    if not video_paths:
        print(f"  ERROR: No video files found in {args.folder}")
        sys.exit(1)

print("=" * 60)
print("  FitSense Video Processor")
print("=" * 60)
print(f"  Label:  {args.label}")
print(f"  Videos: {len(video_paths)}")
print(f"  Skip:   every {args.skip} frame(s)")
print()

# ─── Prepare CSV ────────────────────────────────────────────────────────
csv_header = ["label"]
for i in range(33):
    csv_header.extend([f"x{i}", f"y{i}", f"z{i}", f"v{i}"])

file_exists = os.path.exists(OUTPUT_CSV)
csv_file = open(OUTPUT_CSV, "a", newline="")
csv_writer = csv.writer(csv_file)
if not file_exists:
    csv_writer.writerow(csv_header)

# ─── Process each video ─────────────────────────────────────────────────
total_frames_saved = 0

for video_path in video_paths:
    print(f"  Processing: {os.path.basename(video_path)}")

    base_options = python.BaseOptions(model_asset_path=MODEL_PATH)
    options = vision.PoseLandmarkerOptions(
        base_options=base_options,
        running_mode=vision.RunningMode.VIDEO,
        num_poses=1,
        min_pose_detection_confidence=0.5,
        min_tracking_confidence=0.5,
    )
    landmarker = vision.PoseLandmarker.create_from_options(options)

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        print(f"    ERROR: Cannot open video file: {video_path}")
        landmarker.close()
        continue

    fps = cap.get(cv2.CAP_PROP_FPS)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    duration = total_frames / fps if fps > 0 else 0

    print(f"    Resolution: {int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))}x{int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))}")
    print(f"    FPS: {fps:.1f}  |  Frames: {total_frames}  |  Duration: {duration:.1f}s")

    frame_idx = 0
    frames_saved = 0
    frames_skipped = 0

    while True:
        success, img = cap.read()
        if not success:
            break

        frame_idx += 1

        if frame_idx % args.skip != 0:
            continue

        imgRGB = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=imgRGB)
        timestamp_ms = int(frame_idx * (1000 / fps))

        result = landmarker.detect_for_video(mp_image, timestamp_ms)

        if result.pose_landmarks:
            for pose_landmarks in result.pose_landmarks:
                if len(pose_landmarks) == 33:
                    row = [args.label]
                    for lm in pose_landmarks:
                        row.extend([
                            round(lm.x, 6),
                            round(lm.y, 6),
                            round(lm.z, 6),
                            round(lm.visibility, 4),
                        ])
                    csv_writer.writerow(row)
                    frames_saved += 1
        else:
            frames_skipped += 1

        progress = frame_idx / total_frames * 100
        bar_len = 30
        filled = int(bar_len * frame_idx / total_frames)
        bar = "#" * filled + "-" * (bar_len - filled)
        sys.stdout.write(f"\r    [{bar}] {progress:.0f}%  Saved: {frames_saved}  Skipped: {frames_skipped}")
        sys.stdout.flush()

    cap.release()
    landmarker.close()
    total_frames_saved += frames_saved
    print(f"\n    [OK] Done! {frames_saved} frames extracted.\n")

# ─── Cleanup ─────────────────────────────────────────────────────────────
csv_file.close()

with open(OUTPUT_CSV, "r") as f:
    total_in_csv = max(0, sum(1 for _ in f) - 1)

print("=" * 60)
print(f"  Total frames added this run: {total_frames_saved}")
print(f"  Total samples in {OUTPUT_CSV}: {total_in_csv}")
print()
print("  Next steps:")
print("    - Process more videos with different labels")
print("    - Run: python tools/train_model.py")
print("=" * 60)
