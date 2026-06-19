# FitSense - How to Train New Exercises

This guide explains how to collect data, process it, and train a new exercise model for the FitSense AI Engine.

## 1. Collect Video Data
The AI Engine learns by analyzing skeleton data extracted from videos. You need to provide videos of the exercise performed in different "states" (e.g., `up`, `down`, `good_form`, `bad_form`).

1. Create a folder for your new exercise (e.g., `squat`) inside the training videos directory:
   **Path:** `apps/training_videos/<exercise_name>/`
2. Inside that folder, create subfolders for each label you want the model to predict.
   For example:
   ```
   apps/training_videos/squat/
   ├── up/
   │   ├── video1.mp4
   │   └── video2.mp4
   └── down/
       ├── video3.mp4
       └── video4.mp4
   ```
*(Note: Aim for videos containing a good variety of lighting, angles, and people for better accuracy.)*

## 2. Process Videos into a Dataset
We need to run the videos through the Pose Landmarker to extract the skeleton (X, Y, Z coordinates) for every frame.

1. Open your terminal and navigate to the AI engine directory:
   ```bash
   cd apps/ai-engine
   ```
2. Activate your virtual environment:
   ```bash
   .\.venv\Scripts\activate
   ```
3. Run the batch processor:
   ```bash
   python tools/batch_processor.py --exercise squat
   ```
This script will process all the videos in the `apps/training_videos/squat/` folder and generate a dataset CSV file located at `apps/datasets/squat_dataset.csv`.

## 3. Train the Machine Learning Model
Now that you have the dataset (CSV), you can train the Random Forest model.

1. In the same terminal, run the training script and point it to your new dataset:
   ```bash
   python tools/train_model.py --dataset ../datasets/squat_dataset.csv
   ```
2. The script will output the model accuracy and save the trained models in:
   `models/squat/model.pkl` (for Python backend)
   `models/squat/model.tflite` (for potential future mobile exports)
   `models/squat/labels.json` (mapping of your folder names)

## 4. Integrate into the AI Engine Backend
1. Create a new file in `apps/ai-engine/app/services/exercises/squat.py`.
2. Follow the pattern used in `bicep_curl.py` to load your new model (`models/squat/model.pkl`) and write the repetition counting logic (e.g., counting a rep when the state goes from `down` to `up`).
3. Add your new exercise to the WebSocket handler in `apps/ai-engine/app/api/routers/ws.py` so the frontend can request the "squat" exercise!

## 5. Live Test (Optional but Recommended)
Before writing the integration code, you can quickly test your model using your webcam:
```bash
python tools/live_test.py --exercise squat
```
