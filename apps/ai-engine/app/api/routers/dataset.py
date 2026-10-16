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

def canonicalize_exercise_id(exercise_id: str) -> str:
    cleaned = str(exercise_id or "").strip().lower()
    if cleaned in ["bicep_curl", "bicep_curls"]:
        return "dumbbell_bicep_curls"
    if cleaned in ["lateral_raise", "lateral_raises"]:
        return "dumbbell_lateral_raises"
    if cleaned in ["shoulder_press", "shoulderpress"]:
        return "dumbbell_shoulder_press"
    if cleaned in ["squat", "squats"]:
        return "bodyweight_squats"
    if cleaned in ["deadlift", "deadlifts"]:
        return "barbell_deadlift"
    if cleaned in ["push_ups", "pushup", "pushups", "push_up"]:
        return "bodyweight_push_ups"
    if cleaned in ["calf_raises", "calf_raise"]:
        return "bodyweight_calf_raises"
    if cleaned in ["leg_raises", "leg_raise"]:
        return "hanging_leg_raises"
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
        # Fetch all videos in the fitsense_datasets folder from Cloudinary
        result = cloudinary.api.resources(
            type="upload", 
            resource_type="video", 
            prefix="fitsense_datasets/", 
            max_results=100
        )
        
        videos = []
        for resource in result.get("resources", []):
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
        canon_id = canonicalize_exercise_id(payload.exercise_id)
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
        
        ref_videos[canon_id] = video_entry
        # Also store original id if different to facilitate multi-key lookups
        if payload.exercise_id and payload.exercise_id != canon_id:
            ref_videos[payload.exercise_id] = video_entry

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
        
        removed = False
        if canon_id in ref_videos:
            del ref_videos[canon_id]
            removed = True
        if exercise_id in ref_videos:
            del ref_videos[exercise_id]
            removed = True
            
        save_reference_videos(ref_videos)
        return {
            "status": "success",
            "message": f"Reference video removed for {exercise_id}",
            "removed": removed
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

