import os
import sys
import json
import importlib

# Ensure ai-engine is in path
BASE_DIR = os.path.realpath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, BASE_DIR)

from app.api.routers.ws import load_exercise_model

class LandmarkMock:
    def __init__(self, x=0.5, y=0.5, z=0.0, visibility=0.99):
        self.x = x
        self.y = y
        self.z = z
        self.visibility = visibility

def make_pose():
    return [LandmarkMock() for _ in range(33)]

def main():
    json_path = os.path.join(BASE_DIR, "data", "db_exercises.json")
    with open(json_path, "r", encoding="utf-8") as f:
        exercises = json.load(f)

    print(f"Loaded {len(exercises)} exercises from PostgreSQL database.")
    print("=" * 110)
    print(f"{'#':<3} | {'Database Exercise Name':<32} | {'Internal Module':<28} | {'Trained Model':<16} | {'Classes':<6} | {'Status'}")
    print("=" * 110)

    all_trained = True
    all_modules_ok = True
    trained_count = 0

    results = []

    for idx, ex in enumerate(exercises, 1):
        name = ex["name"]
        status = "OK"
        try:
            model_data, mod = load_exercise_model(name)
            
            # Check model type
            model_obj = model_data.get("model")
            model_type_name = type(model_obj).__name__
            is_fallback = "RuleBasedFallbackModel" in model_type_name
            
            labels = model_data.get("label_to_idx", {})
            num_classes = len(labels)
            
            # Check module analyze_form
            has_analyze = hasattr(mod, "analyze_form")
            mod_name = mod.__name__.split(".")[-1]

            # Test execution on sample pose
            pose = make_pose()
            state, feedback = mod.analyze_form(pose, {}, "good_form")

            if is_fallback:
                all_trained = False
                trained_str = "FALLBACK"
                status = "RULE_FALLBACK"
            else:
                trained_count += 1
                trained_str = model_type_name

            if not has_analyze:
                all_modules_ok = False
                status = "NO_ANALYZE_FORM"

            results.append({
                "num": idx,
                "name": name,
                "module": mod_name,
                "model_type": trained_str,
                "num_classes": num_classes,
                "classes": list(labels.keys()),
                "status": status
            })

            print(f"{idx:<3} | {name:<32} | {mod_name:<28} | {trained_str:<16} | {num_classes:<6} | {status}")

        except Exception as e:
            all_trained = False
            print(f"{idx:<3} | {name:<32} | {'ERROR':<28} | {'ERROR':<16} | {0:<6} | EXCEPTION: {e}")
            results.append({
                "num": idx,
                "name": name,
                "error": str(e),
                "status": "ERROR"
            })

    print("=" * 110)
    print(f"Summary: {trained_count}/{len(exercises)} exercises have genuine trained ML models.")
    print(f"All 59 Database Exercises Trained: {'YES (100%)' if trained_count == len(exercises) else 'NO'}")
    print(f"All 59 Biomechanics Modules Working: {'YES (100%)' if all_modules_ok else 'NO'}")

    # Output detailed report file
    report_path = os.path.join(BASE_DIR, "data", "training_audit_report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump({
            "total_database_exercises": len(exercises),
            "trained_count": trained_count,
            "all_trained": trained_count == len(exercises),
            "exercises": results
        }, f, indent=2)
    print(f"Detailed audit report saved to {report_path}")

    if trained_count != len(exercises):
        sys.exit(1)

if __name__ == "__main__":
    main()

