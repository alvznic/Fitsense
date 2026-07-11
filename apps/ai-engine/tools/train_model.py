"""
FitSense Model Trainer
=======================
Reads a dataset CSV and trains a Random Forest classifier.
Saves the model to models/<exercise>/model.pkl and labels.json.

USAGE:
  python tools/train_model.py --dataset ../../datasets/bicep_curl_dataset.csv
  python tools/train_model.py --dataset ../../datasets/shoulder_press_dataset.csv
"""

import os
import sys
import csv
import numpy as np
import pickle
import argparse
import json
from collections import Counter

# Resolve paths
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(SCRIPT_DIR)
PROJECT_ROOT = os.path.dirname(BACKEND_DIR)
MODELS_DIR = os.path.join(BACKEND_DIR, "data", "models")

parser = argparse.ArgumentParser(description="Train FitSense model")
parser.add_argument("--dataset", type=str, required=True,
                    help="Path to the dataset CSV file (e.g., ../../datasets/bicep_curl_dataset.csv)")
args = parser.parse_args()

# Extract exercise name from dataset filename
exercise_name = os.path.basename(args.dataset).replace("_dataset.csv", "")
if exercise_name == "dataset":
    exercise_name = "default_exercise"

# Create exercise-specific model directory
exercise_model_dir = os.path.join(MODELS_DIR, exercise_name)
os.makedirs(exercise_model_dir, exist_ok=True)

# ─── Step 1: Load the dataset ───────────────────────────────────────────
DATASET_PATH = args.dataset

if not os.path.exists(DATASET_PATH):
    print(f"ERROR: {DATASET_PATH} not found!")
    print("Run batch_processor.py first to process training videos.")
    sys.exit(1)

print("=" * 55)
print(f"  FitSense Model Trainer - {exercise_name.upper().replace('_', ' ')}")
print("=" * 55)

labels = []
features = []

with open(DATASET_PATH, "r") as f:
    reader = csv.reader(f)
    header = next(reader)
    for row in reader:
        labels.append(row[0])
        features.append([float(x) for x in row[1:]])

features = np.array(features)
labels = np.array(labels)

print(f"\n  Total samples: {len(labels)}")
print(f"  Features per sample: {features.shape[1]}")
print(f"\n  Label distribution:")
for label, count in sorted(Counter(labels).items()):
    print(f"    {label}: {count} samples")

# ─── Step 2: Check minimum data ─────────────────────────────────────────
unique_labels = list(set(labels))
if len(unique_labels) < 2:
    print("\n  ERROR: You need at least 2 different labels to train a model.")
    sys.exit(1)

min_samples = min(Counter(labels).values())
if min_samples < 30:
    print(f"\n  WARNING: Smallest class has only {min_samples} samples.")
    print("  For best results, aim for at least 100+ samples per label.")

# ─── Step 3: Encode labels ──────────────────────────────────────────────
label_to_idx = {label: idx for idx, label in enumerate(sorted(unique_labels))}
idx_to_label = {idx: label for label, idx in label_to_idx.items()}
y = np.array([label_to_idx[l] for l in labels])

print(f"\n  Label mapping: {label_to_idx}")

# ─── Step 4: Split into train / test ────────────────────────────────────
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, confusion_matrix, accuracy_score

X_train, X_test, y_train, y_test = train_test_split(
    features, y, test_size=0.2, random_state=42, stratify=y
)

scaler = StandardScaler()
X_train = scaler.fit_transform(X_train)
X_test = scaler.transform(X_test)

print(f"\n  Training set: {len(X_train)} samples")
print(f"  Test set:     {len(X_test)} samples")

# ─── Step 5: Train a Random Forest Classifier ───────────────────────────
print("\n  Training Random Forest model...")
model = RandomForestClassifier(
    n_estimators=200,
    max_depth=20,
    min_samples_split=5,
    random_state=42,
    n_jobs=-1,
)
model.fit(X_train, y_train)

# ─── Step 6: Evaluate ───────────────────────────────────────────────────
y_pred = model.predict(X_test)
accuracy = accuracy_score(y_test, y_pred)

print(f"\n  [OK] Model Accuracy: {accuracy * 100:.1f}%")
print(f"\n  Classification Report:")
target_names = [idx_to_label[i] for i in range(len(unique_labels))]
print(classification_report(y_test, y_pred, target_names=target_names))

print("  Confusion Matrix:")
cm = confusion_matrix(y_test, y_pred)
print(f"  {'':>16}", end="")
for name in target_names:
    print(f"{name:>16}", end="")
print()
for i, row in enumerate(cm):
    print(f"  {target_names[i]:>16}", end="")
    for val in row:
        print(f"{val:>16}", end="")
    print()

# ─── Step 7: Save the model (Python pickle) ─────────────────────────────
model_data = {
    "model": model,
    "scaler": scaler,
    "label_to_idx": label_to_idx,
    "idx_to_label": idx_to_label,
}
pkl_path = os.path.join(exercise_model_dir, "model.pkl")
with open(pkl_path, "wb") as f:
    pickle.dump(model_data, f)
print(f"\n  Saved Python model: {pkl_path}")

# ─── Step 8: Export to TensorFlow Lite ───────────────────────────────────
try:
    import tensorflow as tf

    num_features = X_train.shape[1]
    num_classes = len(unique_labels)

    tf_model = tf.keras.Sequential([
        tf.keras.layers.Input(shape=(num_features,)),
        tf.keras.layers.Dense(128, activation="relu"),
        tf.keras.layers.Dropout(0.3),
        tf.keras.layers.Dense(64, activation="relu"),
        tf.keras.layers.Dropout(0.3),
        tf.keras.layers.Dense(num_classes, activation="softmax"),
    ])

    tf_model.compile(
        optimizer="adam",
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )

    print("\n  Training TensorFlow model for mobile export...")
    tf_model.fit(
        X_train, y_train,
        validation_data=(X_test, y_test),
        epochs=50,
        batch_size=32,
        verbose=0,
    )

    tf_loss, tf_acc = tf_model.evaluate(X_test, y_test, verbose=0)
    print(f"  TensorFlow model accuracy: {tf_acc * 100:.1f}%")

    converter = tf.lite.TFLiteConverter.from_keras_model(tf_model)
    tflite_model = converter.convert()
    tflite_path = os.path.join(exercise_model_dir, "model.tflite")
    with open(tflite_path, "wb") as f:
        f.write(tflite_model)
    print(f"  Saved TFLite model: {tflite_path}")

except ImportError:
    print("\n  NOTE: TensorFlow is not installed.")
    print("  The Python model (.pkl) was saved successfully.")
    print("  To also export a .tflite model for mobile, install TensorFlow:")
    print("    pip install tensorflow")

# ─── Step 9: Save label mapping ─────────────────────────────────────────
json_path = os.path.join(exercise_model_dir, "labels.json")
with open(json_path, "w") as f:
    json.dump(idx_to_label, f, indent=2)
print(f"  Saved label mapping: {json_path}")

print("\n" + "=" * 55)
print("  Training complete!")
print(f"  Next step: python live_test.py --exercise {exercise_name}")
print("=" * 55)
