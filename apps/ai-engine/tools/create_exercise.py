import os
import argparse
from pathlib import Path

def main():
    parser = argparse.ArgumentParser(description="Easily generate folder structure for a new exercise's training videos.")
    parser.add_argument("exercise_name", help="Name of the exercise (e.g., lunge, tricep_extension)")
    parser.add_argument("labels", nargs="+", help="Space-separated list of form labels (e.g., good_form knees_caving not_low_enough)")
    
    args = parser.parse_args()
    
    # Path to training_videos directory
    base_dir = Path(__file__).resolve().parent.parent / "data" / "training_videos" / args.exercise_name
    
    if base_dir.exists():
        print(f"Directory already exists: {base_dir}")
    else:
        base_dir.mkdir(parents=True)
        print(f"Created exercise directory: {base_dir}")
        
    for label in args.labels:
        label_dir = base_dir / label
        if not label_dir.exists():
            label_dir.mkdir()
            print(f"  Created label folder: {label_dir}")
        else:
            print(f"  Label folder already exists: {label_dir}")
            
    print("\nDone! You can now place your MP4 videos inside their respective label folders.")

if __name__ == "__main__":
    main()
