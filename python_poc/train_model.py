"""
FitSense Model Trainer - Dumbbell Shoulder Press
==================================================
This script reads the dataset.csv collected by data_collector.py
and trains a classifier to detect exercise form errors.

It outputs:
  - shoulder_press_model.tflite  (for mobile deployment)
  - shoulder_press_model.pkl     (for Python testing)
  - A confusion matrix and accuracy report in the terminal

USAGE:
  python train_model.py
"""

import os
import sys
import csv
import numpy as np
import pickle
from collections import Counter

# ─── Step 1: Load the dataset ───────────────────────────────────────────
DATASET_PATH = "dataset.csv"

if not os.path.exists(DATASET_PATH):
    print(f"ERROR: {DATASET_PATH} not found!")
    print("Run data_collector.py first to record training data.")
    sys.exit(1)

print("=" * 55)
print("  FitSense Model Trainer - Shoulder Press")
print("=" * 55)

labels = []
features = []

with open(DATASET_PATH, "r") as f:
    reader = csv.reader(f)
    header = next(reader)  # skip header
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
    print("  Go back to data_collector.py and record more exercises with")
    print("  different labels (e.g., good_form AND elbows_flared).")
    sys.exit(1)

min_samples = min(Counter(labels).values())
if min_samples < 30:
    print(f"\n  WARNING: Smallest class has only {min_samples} samples.")
    print("  For best results, aim for at least 100+ samples per label.")
    print("  (About 3-4 seconds of recording at 30 FPS)")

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

# Normalize features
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
# Pretty print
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
with open("shoulder_press_model.pkl", "wb") as f:
    pickle.dump(model_data, f)
print(f"\n  Saved Python model: shoulder_press_model.pkl")

# ─── Step 8: Export to TensorFlow Lite ───────────────────────────────────
try:
    import tensorflow as tf

    # Build a simple neural network that mimics the Random Forest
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

    # Convert to TFLite
    converter = tf.lite.TFLiteConverter.from_keras_model(tf_model)
    tflite_model = converter.convert()
    with open("shoulder_press_model.tflite", "wb") as f:
        f.write(tflite_model)
    print(f"  Saved TFLite model: shoulder_press_model.tflite")

except ImportError:
    print("\n  NOTE: TensorFlow is not installed.")
    print("  The Python model (.pkl) was saved successfully.")
    print("  To also export a .tflite model for mobile, install TensorFlow:")
    print("    pip install tensorflow")

# ─── Step 9: Save label mapping for the mobile app ──────────────────────
import json
with open("label_mapping.json", "w") as f:
    json.dump(idx_to_label, f, indent=2)
print(f"  Saved label mapping: label_mapping.json")

print("\n" + "=" * 55)
print("  Training complete!")
print("  Next step: Run live_test.py to test the model in real time.")
print("=" * 55)
