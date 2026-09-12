import os
from dotenv import load_dotenv
import cloudinary
import cloudinary.uploader
import time

load_dotenv()
cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key=os.getenv("CLOUDINARY_API_KEY"),
    api_secret=os.getenv("CLOUDINARY_API_SECRET"),
    secure=True
)

# create a dummy video file
dummy_file = "test_vid.webm"
with open(dummy_file, "wb") as f:
    f.write(b"dummy video content")

try:
    timestamp = int(time.time() * 1000)
    res = cloudinary.uploader.upload(
        dummy_file,
        resource_type="video",
        folder="fitsense_datasets/test/test",
        public_id=f"video_{timestamp}"
    )
    print("SUCCESS upload:", res.get("secure_url"))
except Exception as e:
    print("FAILED upload:", str(e))

try:
    timestamp = int(time.time() * 1000)
    res = cloudinary.uploader.upload_large(
        dummy_file,
        resource_type="video",
        folder="fitsense_datasets/test/test",
        public_id=f"video_{timestamp}"
    )
    print("SUCCESS upload_large:", res.get("secure_url"))
except Exception as e:
    print("FAILED upload_large:", str(e))
