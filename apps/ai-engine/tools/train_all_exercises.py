import os
import shutil
import subprocess
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
VIDEOS_ROOT = BASE_DIR / "data" / "training_videos"
DATASETS_DIR = BASE_DIR / "data" / "datasets"
MODELS_DIR = BASE_DIR / "data" / "models"
TOOLS_DIR = BASE_DIR / "tools"
IDLING_SOURCE = VIDEOS_ROOT / "barbell_deadlift" / "idling" / "idling.mp4"

VENV_PYTHON = BASE_DIR / ".venv" / "Scripts" / "python.exe"
PYTHON_EXE = str(VENV_PYTHON) if VENV_PYTHON.exists() else sys.executable

TARGET_EXERCISES = [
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
    "kettlebell_rows"
]

def prepare_idling(exercise: str):
    ex_dir = VIDEOS_ROOT / exercise
    if not ex_dir.exists():
        print(f"Directory {ex_dir} does not exist, skipping.")
        return False
    idling_dir = ex_dir / "idling"
    idling_dir.mkdir(parents=True, exist_ok=True)
    idling_file = idling_dir / "idling.mp4"
    if not idling_file.exists():
        shutil.copyfile(IDLING_SOURCE, idling_file)
        print(f"[{exercise}] Copied idling.mp4 to {idling_dir}")
    return True

def run():
    print("=" * 60)
    print("FitSense Multi-Exercise Auto-Batch Processor & Trainer")
    print("=" * 60)
    
    for ex in TARGET_EXERCISES:
        print(f"\n>>> Processing: {ex} <<<")
        if not prepare_idling(ex):
            continue
            
        # 1. Batch process to CSV
        batch_script = TOOLS_DIR / "batch_processor.py"
        cmd_batch = [PYTHON_EXE, str(batch_script), "--exercise", ex, "--skip", "2"]
        res_batch = subprocess.run(cmd_batch, cwd=str(TOOLS_DIR), capture_output=True, text=True)
        if res_batch.returncode != 0:
            print(f"  [ERROR] batch_processor failed for {ex}: {res_batch.stderr[:300]}")
            continue
        print(f"  [OK] Feature extraction complete for {ex}")
        
        # 2. Train model
        dataset_csv = DATASETS_DIR / f"{ex}_dataset.csv"
        if not dataset_csv.exists():
            print(f"  [ERROR] Dataset CSV not found: {dataset_csv}")
            continue
            
        train_script = TOOLS_DIR / "train_model.py"
        cmd_train = [PYTHON_EXE, str(train_script), "--dataset", str(dataset_csv)]
        res_train = subprocess.run(cmd_train, cwd=str(TOOLS_DIR), capture_output=True, text=True)
        if res_train.returncode != 0:
            print(f"  [ERROR] train_model failed for {ex}: {res_train.stderr[:300]}")
            continue
            
        # Check output
        model_pkl = MODELS_DIR / ex / "model.pkl"
        labels_json = MODELS_DIR / ex / "labels.json"
        if model_pkl.exists() and labels_json.exists():
            print(f"  [SUCCESS] Trained model & labels generated for {ex}!")
        else:
            print(f"  [WARNING] Output missing for {ex}")
            
    print("\n" + "=" * 60)
    print("All targeted exercises processed and trained!")
    print("=" * 60)

if __name__ == "__main__":
    run()

