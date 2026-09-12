from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Query
import os
import time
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

@router.post("/upload")
async def upload_training_video(
    exercise_id: str = Form(...),
    label: str = Form(...),
    video: UploadFile = File(...)
):
    try:
        # Read the video file bytes
        file_content = await video.read()
        
        # 1. LOCAL DUAL-WRITE
        # Define the base directory for training videos
        base_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))), "data", "training_videos")
        target_dir = os.path.join(base_dir, exercise_id, label)
        os.makedirs(target_dir, exist_ok=True)
        
        # Generate a timestamp filename
        timestamp = int(time.time() * 1000)
        filename = f"video_{timestamp}.webm"
        local_filepath = os.path.join(target_dir, filename)
        
        # Save locally so training scripts can access it
        with open(local_filepath, "wb") as f:
            f.write(file_content)
        
        # 2. CLOUDINARY UPLOAD
        folder_path = f"fitsense_datasets/{exercise_id}/{label}"
        
        result = cloudinary.uploader.upload_large(
            local_filepath,
            resource_type="video",
            folder=folder_path,
            public_id=f"video_{timestamp}"
        )
        
        hosted_url = result.get("secure_url")
        
        return {
            "status": "success", 
            "message": "Video uploaded to both local storage and Cloudinary successfully", 
            "path": hosted_url
        }
        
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
            filename = parts[-1] + ".webm"
            
            base_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))), "data", "training_videos")
            local_filepath = os.path.join(base_dir, exercise_id, label, filename)
            
            if os.path.exists(local_filepath):
                os.remove(local_filepath)
                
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
