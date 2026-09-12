import os
from dotenv import load_dotenv
import cloudinary
import cloudinary.api
import json

load_dotenv()
cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key=os.getenv("CLOUDINARY_API_KEY"),
    api_secret=os.getenv("CLOUDINARY_API_SECRET"),
    secure=True
)

res = cloudinary.api.resources(
    type="upload", 
    resource_type="video", 
    prefix="fitsense_datasets/", 
    max_results=100
)

videos = []
for resource in res.get("resources", []):
    folder = resource.get("folder", "")
    parts = folder.split("/")
    
    exercise_id = "unknown"
    label = "unknown"
    if len(parts) >= 3:
        exercise_id = parts[1]
        label = parts[2]
        
    videos.append({
        "id": resource.get("public_id"),
        "exercise_id": exercise_id,
        "label": label,
        "folder": folder
    })

print(json.dumps(videos, indent=2))
