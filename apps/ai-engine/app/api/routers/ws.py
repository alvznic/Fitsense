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
import math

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
    clean_exercise = str(exercise_name or '').lower().strip().replace(" ", "_").replace("-", "_")
    if "hammer" in clean_exercise:
        internal_name = "dumbbell_hammer_curls"
    elif "curl" in clean_exercise or \
       "barbell_bicep" in clean_exercise or "resistance_band_bicep" in clean_exercise or \
       "dumbbell_bicep" in clean_exercise or clean_exercise in ["barbell_curl", "barbell_curls", "band_bicep_curl", "band_bicep_curls", "band_curl"]:
        internal_name = "bicep_curl"
    elif ("lateral" in clean_exercise and "raise" in clean_exercise) or \
         ("lateral" in clean_exercise and ("band" in clean_exercise or "resistance" in clean_exercise)) or \
         "resistance_band_lateral" in clean_exercise or "dumbbell_lateral" in clean_exercise or \
         clean_exercise in ["band_lateral_raise", "band_lateral_raises", "lateral_raise", "lateral_raises", "lateral_raise_resistance_band", "lateral_raises_resistance_band"]:
        internal_name = "lateral_raise"
    elif ("shoulder" in clean_exercise and "press" in clean_exercise) or \
         ("overhead" in clean_exercise and "press" in clean_exercise) or \
         "resistance_band_shoulder" in clean_exercise or "dumbbell_shoulder" in clean_exercise or \
         clean_exercise in ["band_shoulder_press", "band_shoulder_presses", "shoulder_press", "shoulder_presses", "shoulder_press_resistance_band", "shoulder_presses_resistance_band"]:
        internal_name = "shoulder_press"
    elif ("goblet" in clean_exercise and "kettlebell" in clean_exercise) or clean_exercise == "goblet_squats_kettlebell":
        internal_name = "goblet_squats_kettlebell"
    elif "goblet" in clean_exercise or clean_exercise in ["dumbbell_goblet_squats", "goblet_squats_dumbbell"]:
        internal_name = "dumbbell_goblet_squats"
    elif "skull" in clean_exercise or "crusher" in clean_exercise:
        internal_name = "dumbbell_skull_crushers"
    elif "tricep" in clean_exercise and "extension" in clean_exercise:
        internal_name = "kettlebell_tricep_extensions"
    elif "swing" in clean_exercise:
        internal_name = "kettlebell_swings"
    elif "split" in clean_exercise and "squat" in clean_exercise:
        internal_name = "bulgarian_split_squats"
    elif "lunge" in clean_exercise:
        internal_name = "forward_lunges"
    elif "row" in clean_exercise or "bent_over" in clean_exercise:
        internal_name = "barbell_bent_over_row"
    elif "romanian" in clean_exercise or "rdl" in clean_exercise:
        internal_name = "barbell_romanian_deadlift"
    elif "bench" in clean_exercise and "press" in clean_exercise:
        internal_name = "barbell_bench_press"
    elif "dip" in clean_exercise:
        internal_name = "triceps_dips"
    elif "twist" in clean_exercise:
        internal_name = "russian_twists"
    elif "pull" in clean_exercise and "up" in clean_exercise:
        internal_name = "pull_ups"
    elif "push" in clean_exercise and "up" in clean_exercise:
        internal_name = "push_ups"
    elif "squat" in clean_exercise:
        internal_name = "bodyweight_squats"
    elif "shrug" in clean_exercise:
        internal_name = "dumbbell_shrugs"
    elif "calf" in clean_exercise:
        internal_name = "bodyweight_calf_raises"
    elif "deadlift" in clean_exercise:
        internal_name = "barbell_deadlift"
    elif "face_pull" in clean_exercise:
        internal_name = "banded_face_pulls"
    elif "pull_apart" in clean_exercise:
        internal_name = "banded_pull_aparts"
    elif "push_down" in clean_exercise or "pushdown" in clean_exercise:
        internal_name = "banded_push_downs"
    elif "glute_bridge" in clean_exercise or "bridge" in clean_exercise:
        internal_name = "banded_glute_bridges"
    elif "pullover" in clean_exercise:
        internal_name = "dumbbell_pullover"
    elif "plank" in clean_exercise:
        internal_name = "bodyweight_plank"
    elif "bicycle" in clean_exercise:
        internal_name = "bicycle_crunches"
    elif "crunch" in clean_exercise:
        internal_name = "bodyweight_crunches"
    elif "climber" in clean_exercise:
        internal_name = "mountain_climbers"
    elif "jumping_jack" in clean_exercise or "jack" in clean_exercise:
        internal_name = "bodyweight_jumping_jacks"
    else:
        internal_name = clean_exercise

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
    candidate_names = [
        internal_name, 
        exercise_name,
        internal_name.replace("bodyweight_", ""),
        f"bodyweight_{internal_name}",
        clean_exercise,
        clean_exercise.replace("bodyweight_", ""),
        "dumbbell_hammer_curls",
        "dumbbell_bicep_curls",
        "bicep_curl"
    ]
    model_path = None
    for cand in candidate_names:
        cp = os.path.join(MODELS_DIR, cand, "model.pkl")
        if os.path.exists(cp):
            model_path = cp
            break
            
    if not model_path:
        print(f"[WS] Notice: Model for {internal_name} not found. Initializing rule-based fallback.", flush=True)
        class RuleBasedFallbackModel:
            def predict(self, features):
                return [0]
            def predict_proba(self, features):
                return [[0.95, 0.05]]
        class RuleBasedFallbackScaler:
            def transform(self, features):
                return features

        model_data = {
            "model": RuleBasedFallbackModel(),
            "scaler": RuleBasedFallbackScaler(),
            "label_to_idx": {"good_form": 0, "idling": 1},
            "idx_to_label": {0: "good_form", 1: "idling"}
        }
        loaded_models[exercise_name] = model_data
        loaded_exercises[exercise_name] = exercise_module
        return model_data, exercise_module
        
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
    current_active_exercise = None
    prev_landmarks = None
    unrecognized_motion_frames = 0
    wrong_movement_holding_frames = 0
    
    try:
        while True:
            data = await websocket.receive_text()
            payload = json.loads(data)
            
            exercise_name = payload.get("exercise", "bicep_curl")
            base64_img = payload.get("image_base64", "")

            # Reset session state on exercise switch
            if exercise_name != current_active_exercise:
                current_active_exercise = exercise_name
                rep_state = {}
                prediction_history = []
                low_confidence_frames = 0
                last_known_label = "idling"
                prev_landmarks = None
                unrecognized_motion_frames = 0
                wrong_movement_holding_frames = 0
            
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
            
            if not result.pose_landmarks:
                await websocket.send_json(response_data)
                continue
                
            pose_landmarks = result.pose_landmarks[0]
            
            # Extract skeleton for frontend drawing
            response_data["skeleton"] = [{"x": lm.x, "y": lm.y, "z": lm.z, "v": lm.visibility} for lm in pose_landmarks]
            
            # ─── Universal Movement & Kinetic Energy Check (Tier 3) ─────────
            # Track landmark displacement to differentiate active movement from stationary idling
            displacement = 0.0
            key_indices = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
            if prev_landmarks is not None and len(prev_landmarks) >= 29 and len(pose_landmarks) >= 29:
                for idx in key_indices:
                    c = pose_landmarks[idx]
                    p = prev_landmarks[idx]
                    displacement += math.hypot(c.x - p.x, c.y - p.y)
            prev_landmarks = pose_landmarks
            is_actively_moving = displacement >= 0.055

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

            # ─── Tier 3: Universal Wrong Movement Detection ──────────────────
            # If the user is actively moving, but the model has low confidence (< 0.65) or cannot match the movement
            if is_actively_moving:
                if confidence < 0.65 or raw_label in ("unknown", "idling", "lazy_idling"):
                    unrecognized_motion_frames += 1
                else:
                    unrecognized_motion_frames = max(0, unrecognized_motion_frames - 2)
            else:
                unrecognized_motion_frames = max(0, unrecognized_motion_frames - 2)

            if unrecognized_motion_frames >= 20:
                wrong_movement_holding_frames = 25
                unrecognized_motion_frames = 14

            if wrong_movement_holding_frames > 0:
                wrong_movement_holding_frames -= 1
                raw_label = "wrong_movement"
                current_prediction = "wrong_movement"

                # Abort any in-progress rep counting
                if "stage" in rep_state and rep_state["stage"] not in ("idle", "standing"):
                    rep_state["stage"] = "standing" if "standing" in str(rep_state) else "idle"
                for k in list(rep_state.keys()):
                    if k.startswith("min_"):
                        rep_state[k] = 180.0
                    elif k.startswith("max_"):
                        rep_state[k] = 0.0

                display_name = getattr(exercise_module, "DISPLAY_NAME", exercise_name.replace("_", " ").title())
                idling_cue = ""
                if hasattr(exercise_module, "FEEDBACK_MESSAGES") and isinstance(exercise_module.FEEDBACK_MESSAGES, dict):
                    idling_cue = exercise_module.FEEDBACK_MESSAGES.get("idling", "")

                coaching_msg = f"Wrong movement! Please perform {display_name}."
                if idling_cue:
                    coaching_msg += f" {idling_cue}"

                response_data["reps"] = rep_state.get("reps", 0)
                response_data["state"] = rep_state.get("stage", "idle")
                response_data["confidence"] = confidence
                response_data["raw_labels"] = ["wrong_movement"]
                response_data["raw_label"] = "wrong_movement"
                response_data["feedbacks"] = [coaching_msg]
                response_data["feedback"] = coaching_msg
                await websocket.send_json(response_data)
                continue
                
            try:
                if hasattr(exercise_module, "analyze_form"):
                    res = exercise_module.analyze_form(pose_landmarks, rep_state, current_prediction)
                    if isinstance(res, tuple) and len(res) == 2:
                        rep_state, current_prediction = res
                    else:
                        current_prediction = res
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


@router.websocket("/ws/scan")
async def body_scan_websocket(websocket: WebSocket):
    """
    Intelligent Body Scan WebSocket:
    Tracks user positioning in real-time. Detects whether user is in frame,
    whether full body (head to toes) is visible, and verifies user is holding
    steady before signaling the frontend to auto-capture.
    """
    await websocket.accept()
    print("[WS/SCAN] Client connected for intelligent posture auto-capture", flush=True)

    prev_nose = None
    prev_hip = None
    steady_count = 0
    active_view = None

    try:
        while True:
            data = await websocket.receive_text()
            payload = json.loads(data)

            view_type = payload.get("view", "front")
            base64_img = payload.get("image_base64", "")

            # Reset steady tracker when user advances to next view (e.g. front -> side)
            if view_type != active_view:
                active_view = view_type
                steady_count = 0
                prev_nose = None
                prev_hip = None

            if not base64_img:
                await websocket.send_json({"error": "No image data"})
                continue

            if "," in base64_img:
                base64_img = base64_img.split(",")[1]

            try:
                img_data = base64.b64decode(base64_img)
            except Exception:
                await websocket.send_json({"error": "Bad base64"})
                continue

            nparr = np.frombuffer(img_data, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            if img is None:
                await websocket.send_json({"error": "Failed to decode image"})
                continue

            imgRGB = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=imgRGB)
            result = landmarker.detect(mp_image)

            if not result.pose_landmarks or len(result.pose_landmarks) == 0:
                steady_count = 0
                await websocket.send_json({
                    "is_ready": False,
                    "status": "no_person",
                    "feedback": "Step into camera frame",
                    "hold_progress": 0.0,
                    "skeleton": []
                })
                continue

            lm = result.pose_landmarks[0]
            nose = lm[0]
            ls, rs = lm[11], lm[12]
            le, re = lm[13], lm[14]
            lw, rw = lm[15], lm[16]
            lh, rh = lm[23], lm[24]
            lk, rk = lm[25], lm[26]
            la, ra = lm[27], lm[28]

            skeleton = [
                {
                    "x": pt.x,
                    "y": pt.y,
                    "z": getattr(pt, "z", 0.0),
                    "v": getattr(pt, "visibility", 1.0),
                }
                for pt in lm
            ]

            # 1. Torso visibility check
            if ls.visibility < 0.20 or rs.visibility < 0.20 or (lh.visibility < 0.20 and rh.visibility < 0.20):
                steady_count = 0
                await websocket.send_json({
                    "is_ready": False,
                    "status": "torso_hidden",
                    "feedback": "Step back into the guide reticle",
                    "hold_progress": 0.0,
                    "skeleton": skeleton
                })
                continue

            # 2. Framing & Cropping check
            head_cropped = nose.y < 0.035
            feet_cropped = max(la.y, ra.y) > 0.975 or (lk.y > 0.91 and rk.y > 0.91)
            body_span = max(la.y, ra.y) - nose.y

            if head_cropped:
                steady_count = 0
                await websocket.send_json({
                    "is_ready": False,
                    "status": "head_cropped",
                    "feedback": "Tilt camera up or step back slightly",
                    "hold_progress": 0.0,
                    "skeleton": skeleton
                })
                continue

            if feet_cropped:
                steady_count = 0
                await websocket.send_json({
                    "is_ready": False,
                    "status": "feet_cropped",
                    "feedback": "Step back so feet fit inside frame",
                    "hold_progress": 0.0,
                    "skeleton": skeleton
                })
                continue

            if body_span < 0.32:
                steady_count = 0
                await websocket.send_json({
                    "is_ready": False,
                    "status": "too_far",
                    "feedback": "Step a little closer to camera",
                    "hold_progress": 0.0,
                    "skeleton": skeleton
                })
                continue

            # 3. View-Specific Posture Validation
            is_front_view = (view_type == "front")

            if is_front_view:
                # Must be facing camera (broad shoulders)
                shoulder_span = abs(ls.x - rs.x)
                if shoulder_span < 0.11:
                    steady_count = 0
                    await websocket.send_json({
                        "is_ready": False,
                        "status": "face_camera",
                        "feedback": "Face directly toward camera",
                        "hold_progress": 0.0,
                        "skeleton": skeleton
                    })
                    continue

                # A-Stance verification: Arms flared slightly away from hips
                wrist_hip_gap_l = abs(lw.x - lh.x)
                wrist_hip_gap_r = abs(rw.x - rh.x)
                arms_raised = lw.y < (ls.y + 0.04) or rw.y < (rs.y + 0.04)

                if arms_raised:
                    steady_count = 0
                    await websocket.send_json({
                        "is_ready": False,
                        "status": "lower_arms",
                        "feedback": "Lower arms into an A-stance",
                        "hold_progress": 0.0,
                        "skeleton": skeleton
                    })
                    continue

                if wrist_hip_gap_l < 0.022 and wrist_hip_gap_r < 0.022:
                    steady_count = 0
                    await websocket.send_json({
                        "is_ready": False,
                        "status": "flare_arms",
                        "feedback": "Spread arms slightly (A-stance)",
                        "hold_progress": 0.0,
                        "skeleton": skeleton
                    })
                    continue

            else:
                # Side View: User must turn ~90 degrees sideways into profile
                shoulder_span = abs(ls.x - rs.x)
                torso_height = max(0.01, abs(((ls.y + rs.y) / 2.0) - ((lh.y + rh.y) / 2.0)))
                norm_shoulder = shoulder_span / torso_height
                hip_span = abs(lh.x - rh.x)
                norm_hip = hip_span / torso_height

                # In a true 90° profile, apparent shoulder and hip widths collapse significantly.
                # Facing front: norm_shoulder is 0.50 - 0.85, shoulder_span is 0.14 - 0.22.
                # True 90° side profile: norm_shoulder <= 0.28 or shoulder_span <= 0.095.
                is_sideways = (shoulder_span <= 0.095 or norm_shoulder <= 0.28) and (hip_span <= 0.12 or norm_hip <= 0.35)

                if not is_sideways:
                    steady_count = 0
                    await websocket.send_json({
                        "is_ready": False,
                        "status": "turn_sideways",
                        "feedback": "Turn 90 degrees sideways to camera",
                        "hold_progress": 0.0,
                        "skeleton": skeleton
                    })
                    continue

            # 4. Movement / Stillness Stability Check
            # Only accumulates when user is in the correct posture!
            if prev_nose is not None and prev_hip is not None:
                movement_nose = math.hypot(nose.x - prev_nose[0], nose.y - prev_nose[1])
                movement_hip = math.hypot(lh.x - prev_hip[0], lh.y - prev_hip[1])
                avg_movement = (movement_nose + movement_hip) / 2.0

                if avg_movement < 0.045:
                    steady_count += 1
                else:
                    steady_count = max(0, steady_count - 1)
            else:
                steady_count = 1

            prev_nose = (nose.x, nose.y)
            prev_hip = (lh.x, lh.y)

            # ~5 consecutive steady frames = ~1.1 seconds of calm stability
            REQUIRED_STEADY_FRAMES = 5
            hold_progress = min(1.0, steady_count / REQUIRED_STEADY_FRAMES)
            is_ready = steady_count >= REQUIRED_STEADY_FRAMES

            if is_ready:
                feedback = "Locked on! Capturing photo..."
            elif hold_progress >= 0.65:
                feedback = "Almost there! Stay still..."
            elif hold_progress >= 0.25:
                feedback = "Great pose! Hold steady..."
            else:
                feedback = "Pose detected! Stand still to lock on"

            await websocket.send_json({
                "is_ready": is_ready,
                "status": "ready" if is_ready else ("holding" if hold_progress > 0 else "positioning"),
                "feedback": feedback,
                "hold_progress": round(hold_progress, 2),
                "skeleton": skeleton
            })

    except WebSocketDisconnect:
        print("[WS/SCAN] Client disconnected", flush=True)
    except Exception as e:
        print(f"[WS/SCAN] Error: {e}", flush=True)

