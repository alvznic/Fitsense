from fastapi import APIRouter, UploadFile, File, Form, HTTPException
import os
import time
from dotenv import load_dotenv
import cloudinary
import cloudinary.uploader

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
        
        # Define the folder path inside Cloudinary
        folder_path = f"fitsense_datasets/{exercise_id}/{label}"
        
        # Generate a timestamp filename
        timestamp = int(time.time() * 1000)
        
        # Upload the video to Cloudinary using upload_large for video files
        result = cloudinary.uploader.upload_large(
            file_content,
            resource_type="video",
            folder=folder_path,
            public_id=f"video_{timestamp}"
        )
        
        # The result dictionary contains the secure URL to the hosted video
        hosted_url = result.get("secure_url")
        
        return {
            "status": "success", 
            "message": "Video uploaded to Cloudinary successfully", 
            "path": hosted_url,
            "cloudinary_data": result
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
