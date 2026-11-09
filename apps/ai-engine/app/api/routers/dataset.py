from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Query, Body
import os
import time
import json
from typing import Optional, Dict, Any
from pydantic import BaseModel
from dotenv import load_dotenv
import cloudinary
import cloudinary.uploader
import cloudinary.api

# Load environment variables
load_dotenv()

# Configure Cloudinary
cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key=os.getenv("CLOUDINARY_API_KEY"),
    api_secret=os.getenv("CLOUDINARY_API_SECRET"),
    secure=True
)

router = APIRouter(prefix="/dataset", tags=["Dataset"])

def canonicalize_exercise_id(exercise_id: str, exercise_name: str = "") -> str:
    cleaned = str(exercise_id or "").strip().lower()
    name_cleaned = str(exercise_name or "").strip().lower()

    if cleaned in ["1", "bicep_curl", "bicep_curls", "bicepcurl"] or "bicep" in name_cleaned:
        return "dumbbell_bicep_curls"
    if cleaned in ["5", "lateral_raise", "lateral_raises", "lateralraise"] or "lateral" in name_cleaned:
        return "dumbbell_lateral_raises"
    if cleaned in ["15", "shoulder_press", "shoulderpress"] or "shoulder" in name_cleaned:
        return "dumbbell_shoulder_press"
    if cleaned in ["3", "squat", "squats"] or "squat" in name_cleaned:
        return "bodyweight_squats"
    if "romanian" in cleaned or "romanian" in name_cleaned:
        if "dumbbell" in cleaned or "dumbbell" in name_cleaned:
            return "dumbbell_romanian_deadlifts"
        if "kettlebell" in cleaned or "kettlebell" in name_cleaned:
            return "kettlebell_romanian_deadlift"
        return "barbell_romanian_deadlift"
    if cleaned in ["4", "deadlift", "deadlifts"] or ("deadlift" in name_cleaned and "romanian" not in name_cleaned):
        return "barbell_deadlift"
    if cleaned in ["6", "push_ups", "pushup", "pushups", "push_up", "bodyweight_push_ups", "bodyweightpushup"] or "push" in name_cleaned:
        return "bodyweight_push_ups"
    if cleaned in ["calf_raises", "calf_raise", "calfraise"] or "calf" in name_cleaned:
        return "bodyweight_calf_raises"
    if cleaned in ["leg_raises", "leg_raise", "legraise"] or "leg" in name_cleaned:
        return "hanging_leg_raises"
    if cleaned in ["shrug", "shrugs", "dumbbell_shrug", "dumbbell_shrugs", "dumbbellshrugs"] or "shrug" in name_cleaned:
        return "dumbbell_shrugs"
    if cleaned in ["8", "plank"] or "plank" in name_cleaned:
        return "plank"
    return cleaned

def get_ref_videos_file_path() -> str:
    base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__))))
    data_dir = os.path.join(base_dir, "data")
    os.makedirs(data_dir, exist_ok=True)
    return os.path.join(data_dir, "exercise_reference_videos.json")

def load_reference_videos() -> Dict[str, Any]:
    json_path = get_ref_videos_file_path()
    if not os.path.exists(json_path):
        return {}
    try:
        with open(json_path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}

def save_reference_videos(data: Dict[str, Any]) -> None:
    json_path = get_ref_videos_file_path()
    try:
        with open(json_path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
    except Exception as e:
        print(f"Error saving reference videos: {e}")

class ReferenceVideoPayload(BaseModel):
    exercise_id: str
    video_url: str
    public_id: Optional[str] = None
    label: Optional[str] = None
    exercise_name: Optional[str] = None

@router.post("/upload")
async def upload_training_video(
    exercise_id: str = Form(...),
    label: str = Form(...),
    video: UploadFile = File(...)
):
    try:
        # Canonicalize exercise IDs
        if exercise_id in ["bicep_curl", "bicep_curls"]:
            exercise_id = "dumbbell_bicep_curls"
        elif exercise_id in ["lateral_raise", "lateral_raises"]:
            exercise_id = "dumbbell_lateral_raises"
        elif exercise_id in ["shoulder_press", "shoulderpress"]:
            exercise_id = "dumbbell_shoulder_press"
        elif exercise_id in ["squat", "squats"]:
            exercise_id = "bodyweight_squats"
        elif exercise_id in ["deadlift", "deadlifts"]:
            exercise_id = "barbell_deadlift"
        elif exercise_id in ["push_ups", "pushup", "pushups", "push_up"]:
            exercise_id = "bodyweight_push_ups"
        elif exercise_id in ["calf_raises", "calf_raise"]:
            exercise_id = "bodyweight_calf_raises"
        elif exercise_id in ["leg_raises", "leg_raise"]:
            exercise_id = "hanging_leg_raises"

        # Read the video file bytes
        file_content = await video.read()
        
        # 1. TEMPORARY FILE FOR CLOUDINARY UPLOAD
        # Since Render's disk is ephemeral, we don't save to data/training_videos here.
        import tempfile
        ext = os.path.splitext(video.filename or "")[1].lower()
        if ext not in [".mp4", ".webm", ".mov", ".mkv", ".avi"]:
            ext = ".mp4"
        fd, local_filepath = tempfile.mkstemp(suffix=ext)
        try:
            with os.fdopen(fd, 'wb') as f:
                f.write(file_content)
                
            # Generate a timestamp filename
            timestamp = int(time.time() * 1000)
            
            # 2. CLOUDINARY UPLOAD
            folder_path = f"fitsense_datasets/{exercise_id}/{label}"
            
            result = cloudinary.uploader.upload_large(
                local_filepath,
                resource_type="video",
                folder=folder_path,
                public_id=f"video_{timestamp}"
            )
            
            hosted_url = result.get("secure_url")
            
        finally:
            # Always delete the temporary file to save server space!
            if os.path.exists(local_filepath):
                os.remove(local_filepath)
        
        return {
            "status": "success", 
            "message": "Video uploaded to Cloudinary successfully", 
            "path": hosted_url
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/upload_image")
async def upload_exercise_image(
    exercise_id: str = Form(...),
    image: UploadFile = File(...)
):
    try:
        import tempfile
        ext = os.path.splitext(image.filename or "")[1].lower()
        if ext not in [".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg"]:
            ext = ".jpg"
        file_content = await image.read()
        fd, local_filepath = tempfile.mkstemp(suffix=ext)
        try:
            with os.fdopen(fd, 'wb') as f:
                f.write(file_content)
            timestamp = int(time.time() * 1000)
            result = cloudinary.uploader.upload(
                local_filepath,
                folder="fitsense_exercises",
                public_id=f"exercise_{exercise_id}_{timestamp}",
                overwrite=True
            )
            return {
                "status": "success",
                "message": "Exercise image uploaded to Cloudinary",
                "url": result.get("secure_url") or result.get("url")
            }
        finally:
            if os.path.exists(local_filepath):
                os.remove(local_filepath)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/delete")
async def delete_training_video(public_id: str = Query(...)):
    try:
        # 1. Delete from Cloudinary
        cloudinary.uploader.destroy(public_id, resource_type="video")
        
        # 2. Delete locally
        # public_id format: fitsense_datasets/squat/knees_caving/video_123
        parts = public_id.split("/")
        if len(parts) >= 3:
            exercise_id = parts[1]
            label = parts[2]
            file_base = parts[-1]
            
            base_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))), "data", "training_videos")
            candidate_dirs = [exercise_id]
            if exercise_id in ["lateral_raises", "lateral_raise", "dumbbell_lateral_raises"]:
                candidate_dirs.extend(["lateral_raises", "lateral_raise", "dumbbell_lateral_raises"])
            elif exercise_id in ["bicep_curl", "bicep_curls", "dumbbell_bicep_curls"]:
                candidate_dirs.extend(["bicep_curl", "bicep_curls", "dumbbell_bicep_curls"])
            elif exercise_id in ["shoulder_press", "dumbbell_shoulder_press"]:
                candidate_dirs.extend(["shoulder_press", "dumbbell_shoulder_press"])
            elif exercise_id in ["squat", "bodyweight_squats"]:
                candidate_dirs.extend(["squat", "bodyweight_squats"])
            elif exercise_id in ["deadlift", "barbell_deadlift"]:
                candidate_dirs.extend(["deadlift", "barbell_deadlift"])
            elif exercise_id in ["push_ups", "pushup", "bodyweight_push_ups"]:
                candidate_dirs.extend(["push_ups", "bodyweight_push_ups"])
            elif exercise_id in ["calf_raises", "bodyweight_calf_raises"]:
                candidate_dirs.extend(["calf_raises", "bodyweight_calf_raises"])
            elif exercise_id in ["leg_raises", "hanging_leg_raises"]:
                candidate_dirs.extend(["leg_raises", "hanging_leg_raises"])

            for edir in set(candidate_dirs):
                for ext in [".webm", ".mp4", ".mov", ".mkv", ""]:
                    local_filepath = os.path.join(base_dir, edir, label, file_base + ext)
                    if os.path.exists(local_filepath):
                        try:
                            os.remove(local_filepath)
                        except Exception:
                            pass
                
        return {"status": "success", "message": "Video deleted from both systems"}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/list")
async def list_training_videos():
    try:
        # Fetch all videos in the fitsense_datasets folder from Cloudinary with full pagination
        all_resources = []
        next_cursor = None

        while True:
            params = {
                "type": "upload",
                "resource_type": "video",
                "prefix": "fitsense_datasets/",
                "max_results": 500,
            }
            if next_cursor:
                params["next_cursor"] = next_cursor

            result = cloudinary.api.resources(**params)
            resources = result.get("resources", [])
            all_resources.extend(resources)

            next_cursor = result.get("next_cursor")
            if not next_cursor:
                break

        # Sort newest uploads first
        all_resources.sort(key=lambda r: r.get("created_at", ""), reverse=True)

        videos = []
        for resource in all_resources:
            public_id = resource.get("public_id", "")
            parts = public_id.split("/")
            
            exercise_id = "unknown"
            label = "unknown"
            if len(parts) >= 3:
                exercise_id = parts[1]
                label = parts[2]
                if exercise_id in ["lateral_raises", "lateral_raise"]:
                    exercise_id = "dumbbell_lateral_raises"
                elif exercise_id in ["bicep_curl", "bicep_curls"]:
                    exercise_id = "dumbbell_bicep_curls"
                elif exercise_id in ["shoulder_press", "shoulderpress"]:
                    exercise_id = "dumbbell_shoulder_press"
                elif exercise_id in ["squat", "squats"]:
                    exercise_id = "bodyweight_squats"
                elif exercise_id in ["deadlift", "deadlifts"]:
                    exercise_id = "barbell_deadlift"
                elif exercise_id in ["push_ups", "pushup", "pushups", "push_up"]:
                    exercise_id = "bodyweight_push_ups"
                elif exercise_id in ["calf_raises", "calf_raise"]:
                    exercise_id = "bodyweight_calf_raises"
                elif exercise_id in ["leg_raises", "leg_raise"]:
                    exercise_id = "hanging_leg_raises"
                
            videos.append({
                "id": resource.get("public_id"),
                "url": resource.get("secure_url"),
                "exercise_id": exercise_id,
                "label": label,
                "created_at": resource.get("created_at")
            })
            
        return {"status": "success", "videos": videos}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/exercises")
async def list_available_exercises():
    try:
        base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__))))
        json_path = os.path.join(base_dir, "data", "exercises.json")
        
        if not os.path.exists(json_path):
            return {"status": "success", "exercises": []}
            
        with open(json_path, "r", encoding="utf-8") as f:
            exercises = json.load(f)

        ref_videos = load_reference_videos()
        enriched = []
        for ex in exercises:
            ex_id = ex.get("id", "")
            canon_id = canonicalize_exercise_id(ex_id)
            ref_info = ref_videos.get(canon_id) or ref_videos.get(ex_id)
            ex_copy = dict(ex)
            if ref_info:
                ex_copy["reference_video_url"] = ref_info.get("video_url")
                ex_copy["reference_video"] = ref_info
            enriched.append(ex_copy)
            
        return {"status": "success", "exercises": enriched}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/reference_videos")
async def get_reference_videos():
    try:
        ref_videos = load_reference_videos()
        return {"status": "success", "reference_videos": ref_videos}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/reference_video")
async def set_reference_video(payload: ReferenceVideoPayload):
    try:
        canon_id = canonicalize_exercise_id(payload.exercise_id, payload.exercise_name or "")
        ref_videos = load_reference_videos()
        
        video_entry = {
            "exercise_id": canon_id,
            "raw_exercise_id": payload.exercise_id,
            "exercise_name": payload.exercise_name or canon_id.replace("_", " ").title(),
            "video_url": payload.video_url,
            "public_id": payload.public_id,
            "label": payload.label or "Good Form",
            "updated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        }
        
        # Clean out any older/stale entries for this exact exercise
        keys_to_clean = []
        for k, v in ref_videos.items():
            if canonicalize_exercise_id(k, v.get("exercise_name", "")) == canon_id:
                keys_to_clean.append(k)
        for k in keys_to_clean:
            del ref_videos[k]

        ref_videos[canon_id] = video_entry
        if payload.exercise_id:
            ref_videos[str(payload.exercise_id)] = video_entry
        if payload.exercise_name:
            ref_videos[str(payload.exercise_name)] = video_entry

        save_reference_videos(ref_videos)
        return {
            "status": "success",
            "message": f"Reference video set for {canon_id}",
            "reference_video": video_entry
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/reference_video")
async def delete_reference_video(exercise_id: str = Query(...)):
    try:
        canon_id = canonicalize_exercise_id(exercise_id)
        ref_videos = load_reference_videos()
        
        keys_to_clean = []
        for k, v in ref_videos.items():
            if canonicalize_exercise_id(k, v.get("exercise_name", "")) == canon_id:
                keys_to_clean.append(k)
        for k in keys_to_clean:
            del ref_videos[k]
            
        save_reference_videos(ref_videos)
        return {
            "status": "success",
            "message": f"Reference video removed for {exercise_id}",
            "removed": len(keys_to_clean) > 0
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

