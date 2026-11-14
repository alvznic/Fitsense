from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Query, Body
import os
import re
import time
import json
from typing import Optional, Dict, Any, List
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

LEGACY_EXERCISE_ID_MAP: Dict[str, str] = {
    "1": "dumbbell_bicep_curls",
    "bicep_curl": "dumbbell_bicep_curls",
    "bicep_curls": "dumbbell_bicep_curls",
    "bicepcurl": "dumbbell_bicep_curls",
    "5": "dumbbell_lateral_raises",
    "lateral_raise": "dumbbell_lateral_raises",
    "lateral_raises": "dumbbell_lateral_raises",
    "lateralraise": "dumbbell_lateral_raises",
    "15": "dumbbell_shoulder_press",
    "shoulder_press": "dumbbell_shoulder_press",
    "shoulderpress": "dumbbell_shoulder_press",
    "overhead_press": "dumbbell_shoulder_press",
    "3": "bodyweight_squats",
    "squat": "bodyweight_squats",
    "squats": "bodyweight_squats",
    "4": "barbell_deadlift",
    "deadlift": "barbell_deadlift",
    "deadlifts": "barbell_deadlift",
    "dumbbelldeadlift": "dumbbell_deadlift",
    "dumbbelldeadlifts": "dumbbell_deadlift",
    "kettlebelldeadlift": "kettlebell_deadlift",
    "kettlebelldeadlifts": "kettlebell_deadlift",
    "romanian_deadlift": "barbell_romanian_deadlift",
    "6": "bodyweight_push_ups",
    "push_up": "bodyweight_push_ups",
    "push_ups": "bodyweight_push_ups",
    "pushup": "bodyweight_push_ups",
    "pushups": "bodyweight_push_ups",
    "bodyweightpushup": "bodyweight_push_ups",
    "calf_raise": "bodyweight_calf_raises",
    "calf_raises": "bodyweight_calf_raises",
    "calfraise": "bodyweight_calf_raises",
    "calf_raises_standing": "bodyweight_calf_raises",
    "shrug": "dumbbell_shrugs",
    "shrugs": "dumbbell_shrugs",
    "dumbbell_shrug": "dumbbell_shrugs",
    "dumbbellshrugs": "dumbbell_shrugs",
    "goblet_squat": "dumbbell_goblet_squats",
    "goblet_squats": "dumbbell_goblet_squats",
    "goblet_squats_dumbbell": "dumbbell_goblet_squats",
    "dumbbell_lunges": "dumbbell_forward_lunges",
    "dumbbell_lunge": "dumbbell_forward_lunges",
    "forward_lunges": "bodyweight_forward_lunges",
    "forward_lunge": "bodyweight_forward_lunges",
    "lunges": "bodyweight_forward_lunges",
    "lunge": "bodyweight_forward_lunges",
    "bodyweight_lunges": "bodyweight_forward_lunges",
    "kettlebell_lunges": "kettlebell_forward_lunges",
    "kettlebell_lunge": "kettlebell_forward_lunges",
    "bulgarian_split_squats": "dumbbell_bulgarian_split_squats",
    "bulgarian_split_squat": "dumbbell_bulgarian_split_squats",
    "bulgarian_split_squats_dumbbell": "dumbbell_bulgarian_split_squats",
    "hammer_curls": "dumbbell_hammer_curls",
    "hammer_curl": "dumbbell_hammer_curls",
    "skull_crushers": "dumbbell_skull_crushers",
    "skull_crusher": "dumbbell_skull_crushers",
    "tricep_extensions": "dumbbell_tricep_extensions",
    "triceps_extensions": "dumbbell_tricep_extensions",
    "tricep_extension": "dumbbell_tricep_extensions",
    "pike_push_ups": "bodyweight_pike_push_ups",
    "pike_push_up": "bodyweight_pike_push_ups",
    "pike_pushups": "bodyweight_pike_push_ups",
    "pike_pushup": "bodyweight_pike_push_ups",
    "burpees": "bodyweight_burpees",
    "burpee": "bodyweight_burpees",
    "burpees_no_push_up_if_preferred": "bodyweight_burpees",
    "jumping_jacks": "bodyweight_jumping_jacks",
    "jumping_jack": "bodyweight_jumping_jacks",
    "high_knees": "bodyweight_high_knees",
    "high_knee": "bodyweight_high_knees",
    "mountain_climbers": "bodyweight_mountain_climbers",
    "mountain_climber": "bodyweight_mountain_climbers",
    "bicycle_crunches": "bodyweight_bicycle_crunches",
    "bicycle_crunch": "bodyweight_bicycle_crunches",
    "hanging_leg_raises": "pull_up_bar_hanging_leg_raises",
    "leg_raises": "pull_up_bar_hanging_leg_raises",
    "leg_raise": "pull_up_bar_hanging_leg_raises",
    "legraise": "pull_up_bar_hanging_leg_raises",
    "8": "bodyweight_plank",
    "plank": "bodyweight_plank",
    "plank_hold": "bodyweight_plank",
    "pull_up": "pull_up_bar_pull_ups",
    "pull_ups": "pull_up_bar_pull_ups",
    "pullup": "pull_up_bar_pull_ups",
    "pullups": "pull_up_bar_pull_ups",
    "triceps_dips": "bodyweight_triceps_dips",
    "tricep_dips": "bodyweight_triceps_dips",
    "triceps_dips_using_a_sturdy_chair_bench": "bodyweight_triceps_dips",
    "dips": "bodyweight_triceps_dips",
    "walking_lunges": "bodyweight_walking_lunges",
    "walking_lunge": "bodyweight_walking_lunges",
    "reverse_lunges": "bodyweight_reverse_lunges",
    "reverse_lunge": "bodyweight_reverse_lunges",
    "reverse_lunges_alternating_legs": "bodyweight_reverse_lunges",
    "crunches": "bodyweight_crunches",
    "crunch": "bodyweight_crunches",
    "hollow_body_hold": "bodyweight_hollow_body_hold",
    "hollow_hold": "bodyweight_hollow_body_hold",
    "superman": "bodyweight_superman",
    "russian_twists": "kettlebell_russian_twists",
    "russian_twist": "kettlebell_russian_twists",
}

EQUIPMENT_PREFIXES = (
    "bodyweight_",
    "dumbbell_",
    "kettlebell_",
    "barbell_",
    "pull_up_bar_",
    "resistance_band_",
    "banded_",
    "goblet_squats_kettlebell",
)

def _to_slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", str(text or "").strip().lower()).strip("_")

def canonicalize_exercise_id(exercise_id: str, exercise_name: str = "") -> str:
    cleaned = str(exercise_id or "").strip().lower()
    id_slug = _to_slug(cleaned)
    name_slug = _to_slug(exercise_name)

    if cleaned in LEGACY_EXERCISE_ID_MAP:
        return LEGACY_EXERCISE_ID_MAP[cleaned]
    if id_slug in LEGACY_EXERCISE_ID_MAP:
        return LEGACY_EXERCISE_ID_MAP[id_slug]
    if name_slug in LEGACY_EXERCISE_ID_MAP:
        return LEGACY_EXERCISE_ID_MAP[name_slug]

    candidate = id_slug or name_slug
    if candidate.startswith(EQUIPMENT_PREFIXES):
        return candidate

    combined = f"{cleaned} {str(exercise_name or '').lower()}"
    if "romanian" in combined:
        if "dumbbell" in combined:
            return "dumbbell_romanian_deadlifts"
        if "kettlebell" in combined:
            return "kettlebell_romanian_deadlift"
        return "barbell_romanian_deadlift"
    if "deadlift" in combined:
        if "dumbbell" in combined:
            return "dumbbell_deadlift"
        if "kettlebell" in combined:
            return "kettlebell_deadlift"
        return "barbell_deadlift"
    if "bulgarian" in combined:
        return "dumbbell_bulgarian_split_squats"
    if "goblet" in combined and "kettlebell" in combined:
        return "goblet_squats_kettlebell"
    if "goblet" in combined:
        return "dumbbell_goblet_squats"
    if "bicep" in combined:
        return "dumbbell_bicep_curls"
    if "lateral" in combined:
        return "dumbbell_lateral_raises"
    if "shoulder" in combined and "press" in combined:
        return "dumbbell_shoulder_press"
    if "squat" in combined:
        return "bodyweight_squats"
    if "pike" in combined and "push" in combined:
        return "bodyweight_pike_push_ups"
    if "push" in combined:
        return "bodyweight_push_ups"
    if "calf" in combined:
        return "bodyweight_calf_raises"
    if "leg" in combined and "raise" in combined:
        return "pull_up_bar_hanging_leg_raises"
    if "shrug" in combined:
        return "dumbbell_shrugs"
    if "plank" in combined:
        return "bodyweight_plank"
    return candidate or cleaned

def get_candidate_exercise_dirs(exercise_id: str) -> List[str]:
    canon = canonicalize_exercise_id(exercise_id)
    candidates = [str(exercise_id or "").strip().lower(), canon]
    for legacy, mapped in LEGACY_EXERCISE_ID_MAP.items():
        if mapped == canon or legacy == str(exercise_id or "").strip().lower():
            candidates.append(legacy)
    return list(dict.fromkeys(c for c in candidates if c))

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
        exercise_id = canonicalize_exercise_id(exercise_id)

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
            candidate_dirs = get_candidate_exercise_dirs(exercise_id)

            for edir in candidate_dirs:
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

@router.delete("/exercise_datasets")
async def delete_exercise_datasets(
    exercise_id: str = Query(...),
    exercise_name: Optional[str] = Query(None)
):
    """
    Deletes all training dataset videos and reference videos associated with an exercise
    from Cloudinary, disk storage, and reference video state when an exercise is removed.
    """
    try:
        candidate_ids = get_candidate_exercise_dirs(exercise_id)
        if exercise_name:
            norm_name = exercise_name.strip().lower().replace(" ", "_").replace("-", "_")
            candidate_ids.append(norm_name)
            candidate_ids.extend(get_candidate_exercise_dirs(norm_name))
            
        unique_candidates = list(dict.fromkeys(c for c in candidate_ids if c))
        deleted_count = 0
        
        # 1. Delete all videos from Cloudinary for all candidate prefixes
        for cand in unique_candidates:
            prefix = f"fitsense_datasets/{cand}/"
            try:
                res = cloudinary.api.delete_resources_by_prefix(prefix, resource_type="video")
                deleted_count += len(res.get("deleted", {}))
            except Exception as ce:
                print(f"[Dataset] Note deleting Cloudinary prefix {prefix}: {ce}", flush=True)

        # 2. Delete local folders
        base_dir = os.path.realpath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "data", "training_videos"))
        import shutil
        for cand in unique_candidates:
            target_dir = os.path.join(base_dir, cand)
            if os.path.exists(target_dir):
                try:
                    shutil.rmtree(target_dir)
                except Exception:
                    pass

        # 3. Clean up reference videos
        ref_videos = load_reference_videos()
        keys_to_clean = []
        for k in ref_videos.keys():
            for cand in unique_candidates:
                if k == cand or canonicalize_exercise_id(k) == canonicalize_exercise_id(cand):
                    keys_to_clean.append(k)
        for k in keys_to_clean:
            if k in ref_videos:
                del ref_videos[k]
        save_reference_videos(ref_videos)

        return {
            "status": "success",
            "message": f"Datasets for {exercise_id} removed",
            "deleted_cloudinary_videos": deleted_count
        }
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
                exercise_id = canonicalize_exercise_id(parts[1])
                label = parts[2]
                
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
            ref_info = None
            for candidate in get_candidate_exercise_dirs(canon_id):
                if ref_videos.get(candidate):
                    ref_info = ref_videos.get(candidate)
                    break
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

