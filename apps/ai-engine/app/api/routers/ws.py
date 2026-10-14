from fastapi import APIRouter, WebSocket, WebSocketDisconnect
import json
import base64
import cv2
import numpy as np
import importlib
import os
import pickle
import mediapipe as mp
from collections import Counter
from typing import Dict, Any

from app.services.ml.pose_engine import extract_features, calculate_angle, calculate_distance
from mediapipe.tasks import python
from mediapipe.tasks.python import vision

router = APIRouter()

# --- Model Loading Cache ---
loaded_models: Dict[str, Any] = {}
loaded_exercises: Dict[str, Any] = {}

def get_model_path():
    return os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "pose_landmarker_heavy.task"))

# Synchronous Landmarker for API usage
base_options = python.BaseOptions(model_asset_path=get_model_path())
options = vision.PoseLandmarkerOptions(
    base_options=base_options,
    running_mode=vision.RunningMode.IMAGE,
    num_poses=1,
    min_pose_detection_confidence=0.5,
    min_tracking_confidence=0.5,
)
landmarker = vision.PoseLandmarker.create_from_options(options)

def load_exercise_model(exercise_name: str):
    if exercise_name in loaded_models:
        return loaded_models[exercise_name], loaded_exercises[exercise_name]
    
    # Internal module/model aliases
    internal_name = exercise_name
    if exercise_name in ["dumbbell_bicep_curls", "bicep_curls", "bicep_curl"]:
        internal_name = "bicep_curl"
    elif exercise_name in ["dumbbell_lateral_raises", "lateral_raises", "lateral_raise"]:
        internal_name = "lateral_raise"
    elif exercise_name in ["dumbbell_shoulder_press", "shoulder_press"]:
        internal_name = "shoulder_press"
    elif exercise_name in ["bodyweight_squats", "bodyweight_squat", "squat", "squats"]:
        internal_name = "bodyweight_squats"
    elif exercise_name in ["bodyweight_push_ups", "push_ups", "pushup", "pushups", "push_up"]:
        internal_name = "bodyweight_push_ups"

    # Load module
    try:
        exercise_module = importlib.import_module(f"app.services.exercises.{internal_name}")
    except ModuleNotFoundError:
        # Fallback to direct exercise_name if custom module exists
        try:
            exercise_module = importlib.import_module(f"app.services.exercises.{exercise_name}")
        except ModuleNotFoundError:
            raise ValueError(f"Exercise module {internal_name} not found")
        
    # Load ML Model
    MODELS_DIR = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "data", "models"))
    model_path = os.path.join(MODELS_DIR, internal_name, "model.pkl")
    
    if not os.path.exists(model_path):
        fallback_path = os.path.join(MODELS_DIR, exercise_name, "model.pkl")
        if os.path.exists(fallback_path):
            model_path = fallback_path
        else:
            raise ValueError(f"Trained model not found at {model_path}")
        
    with open(model_path, "rb") as f:
        model_data = pickle.load(f)
        
    loaded_models[exercise_name] = model_data
    loaded_exercises[exercise_name] = exercise_module
    
    return model_data, exercise_module


@router.websocket("/ws/exercise")
async def exercise_websocket(websocket: WebSocket):
    await websocket.accept()
    
    # Connection state
    rep_state = {}
    prediction_history = []
    HISTORY_SIZE = 4
    low_confidence_frames = 0
    last_known_label = "idling"
    current_prediction = "good_form"
    
    try:
        while True:
            data = await websocket.receive_text()
            payload = json.loads(data)
            
            exercise_name = payload.get("exercise", "bicep_curl")
            base64_img = payload.get("image_base64", "")
            
            if not base64_img:
                await websocket.send_json({"error": "No image data"})
                continue
            
            print(f"[FRAME] Received base64 len={len(base64_img)}", flush=True)
                
            try:
                model_data, exercise_module = load_exercise_model(exercise_name)
            except ValueError as e:
                await websocket.send_json({"error": str(e)})
                continue
                
            # Decode Base64
            # Strip standard base64 prefix if exists: "data:image/jpeg;base64,"
            if "," in base64_img:
                base64_img = base64_img.split(",")[1]
            
            try:
                img_data = base64.b64decode(base64_img)
            except Exception as e:
                print(f"[FRAME] Base64 decode FAILED: {e}", flush=True)
                await websocket.send_json({"error": "Bad base64"})
                continue
                
            nparr = np.frombuffer(img_data, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            
            if img is None:
                print(f"[FRAME] cv2.imdecode returned None! nparr size={nparr.size}", flush=True)
                await websocket.send_json({"error": "Failed to decode image"})
                continue
            
            print(f"[FRAME] Decoded image: {img.shape}", flush=True)
                
            # Process with MediaPipe
            imgRGB = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=imgRGB)
            
            result = landmarker.detect(mp_image)
            
            response_data = {
                "skeleton": [],
                "reps": rep_state.get("reps", 0),
                "state": "idle",
                "feedback": "No pose detected",
                "confidence": 0.0,
                "raw_label": "idling"
            }
            
            if result.pose_landmarks:
                pose_landmarks = result.pose_landmarks[0]
                
                # Extract skeleton for frontend drawing
                response_data["skeleton"] = [{"x": lm.x, "y": lm.y, "z": lm.z, "v": lm.visibility} for lm in pose_landmarks]
                
                # Extract features for ML
                features = extract_features(pose_landmarks)
                features = model_data["scaler"].transform(features)
                
                model = model_data["model"]
                idx_to_label = model_data["idx_to_label"]
                
                pred_idx = model.predict(features)[0]
                pred_proba = model.predict_proba(features)[0]
                confidence = pred_proba[pred_idx]
                
                if confidence >= 0.75:
                    raw_label = idx_to_label.get(str(pred_idx), idx_to_label.get(pred_idx, "unknown"))
                    last_known_label = raw_label
                    low_confidence_frames = 0
                else:
                    low_confidence_frames += 1
                    if low_confidence_frames > 30:
                        raw_label = "idling"
                        last_known_label = "idling"
                    else:
                        raw_label = last_known_label
                        
                prediction_history.append(raw_label)
                if len(prediction_history) > HISTORY_SIZE:
                    prediction_history.pop(0)
                current_prediction = Counter(prediction_history).most_common(1)[0][0]
                
            try:
                if hasattr(exercise_module, "analyze_form"):
                    rep_state, current_prediction = exercise_module.analyze_form(pose_landmarks, rep_state, current_prediction)
                elif hasattr(exercise_module, "count_reps"):
                    rep_state = exercise_module.count_reps(pose_landmarks, rep_state, current_prediction)
                
                response_data["reps"] = rep_state.get("reps", 0)
                response_data["state"] = rep_state.get("stage", "idle")
                response_data["confidence"] = confidence
                
                if isinstance(current_prediction, list):
                    response_data["raw_labels"] = current_prediction
                    response_data["feedbacks"] = [
                        exercise_module.FEEDBACK_MESSAGES.get(p, p.replace("_", " ").title())
                        for p in current_prediction
                    ]
                    # Fallback for older frontend
                    response_data["raw_label"] = current_prediction[0] if current_prediction else "idling"
                    response_data["feedback"] = response_data["feedbacks"][0] if response_data["feedbacks"] else "No feedback"
                else:
                    response_data["raw_labels"] = [current_prediction]
                    fb = exercise_module.FEEDBACK_MESSAGES.get(current_prediction, current_prediction.replace("_", " ").title())
                    response_data["feedbacks"] = [fb]
                    # Fallback for older frontend
                    response_data["raw_label"] = current_prediction
                    response_data["feedback"] = fb
                await websocket.send_json(response_data)
            except Exception as inner_e:
                import traceback
                print(f"CRASH in AI Loop: {inner_e}")
                traceback.print_exc()
                await websocket.send_json({"error": f"BACKEND CRASH: {str(inner_e)}"})
            
    except WebSocketDisconnect:
        print("Client disconnected")
    except Exception as e:
        import traceback
        print(f"WebSocket error: {e}")
        traceback.print_exc()
