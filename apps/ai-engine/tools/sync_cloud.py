import os
import urllib.request
from dotenv import load_dotenv
import cloudinary
import cloudinary.api

# Load environment variables
load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))

# Configure Cloudinary
cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key=os.getenv("CLOUDINARY_API_KEY"),
    api_secret=os.getenv("CLOUDINARY_API_SECRET"),
    secure=True
)

def sync_cloud_datasets():
    print("=============================================")
    print(" FitSense True Cloud Sync Started...")
    print("=============================================")
    
    base_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "training_videos")
    os.makedirs(base_dir, exist_ok=True)
    
    try:
        # Fetch all videos
        result = cloudinary.api.resources(
            type="upload", 
            resource_type="video", 
            prefix="fitsense_datasets/", 
            max_results=500
        )
        
        resources = result.get("resources", [])
        print(f"Found {len(resources)} total videos in Cloudinary.\n")
        
        downloaded = 0
        skipped = 0
        valid_local_filepaths = set()
        
        # 1. DOWNLOAD NEW VIDEOS
        for resource in resources:
            public_id = resource.get("public_id", "")
            secure_url = resource.get("secure_url", "")
            
            parts = public_id.split("/")
            if len(parts) < 3:
                continue
                
            exercise_id = parts[1]
            if exercise_id.isdigit():
                # Ignore legacy numeric IDs
                continue

            label = parts[2]
            filename = parts[-1] + ".webm"
            
            target_dir = os.path.join(base_dir, exercise_id, label)
            os.makedirs(target_dir, exist_ok=True)
            
            local_filepath = os.path.abspath(os.path.join(target_dir, filename))
            valid_local_filepaths.add(local_filepath)
            
            if os.path.exists(local_filepath):
                skipped += 1
                continue
                
            print(f"Downloading: {exercise_id}/{label}/{filename} ...")
            try:
                urllib.request.urlretrieve(secure_url, local_filepath)
                downloaded += 1
            except Exception as e:
                print(f"  [ERROR] Failed to download {filename}: {e}")
                
        # 2. DELETE ORPHANED LOCAL VIDEOS & LEGACY NUMERIC FOLDERS
        deleted = 0
        import shutil
        for root, dirs, files in os.walk(base_dir, topdown=False):
            # Clean up legacy numeric directories (e.g. '1', '55', '67')
            folder_name = os.path.basename(root)
            if folder_name.isdigit():
                try:
                    shutil.rmtree(root, ignore_errors=True)
                except Exception:
                    pass
                continue

            rel_folder = os.path.relpath(root, base_dir).replace('\\', '/').split('/')[0]
            # Protect core master datasets from being wiped
            if rel_folder in [
                'bicep_curl',
                'bodyweight_squats',
                'dumbbell_goblet_squats',
                'goblet_squats',
                'goblet_squats_dumbbell',
                'goblet_squats_kettlebell'
            ]:
                continue

            for file in files:
                if file.endswith(".webm"):
                    local_path = os.path.abspath(os.path.join(root, file))
                    if local_path not in valid_local_filepaths:
                        print(f"Deleting orphaned local file: {file} ...")
                        try:
                            os.remove(local_path)
                            deleted += 1
                        except OSError:
                            pass

            # Clean up empty subdirectories
            if root != base_dir and not os.listdir(root):
                try:
                    os.rmdir(root)
                except OSError:
                    pass
                
        print("\n=============================================")
        print(f" Sync Complete!")
        print(f" Downloaded: {downloaded} new videos")
        print(f" Deleted: {deleted} old/removed videos")
        print(f" Skipped: {skipped} already synced videos")
        print("=============================================")
        
    except Exception as e:
        print(f"\n[CRITICAL ERROR] Failed to connect to Cloudinary: {e}")
        
if __name__ == "__main__":
    sync_cloud_datasets()
