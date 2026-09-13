# How to Sync Cloudinary Datasets

Because the AI Engine is now deployed to the cloud (Render), it no longer saves videos directly to your laptop's hard drive when you upload them via the website. Instead, everything is safely stored in **Cloudinary**.

Whenever you are ready to train a new AI model on your laptop, you need to sync the videos from Cloudinary down to your local machine.

## The Sync Script
We built a custom Python script that performs a **True Two-Way Sync**:
1. It downloads all **new** videos from Cloudinary to your laptop.
2. It scans your laptop and **deletes** any local videos that you have removed from Cloudinary (via the Dataset Studio gallery).

## How to Run It

1. Open a terminal (like Git Bash or VSCode Terminal).
2. Navigate into your AI Engine folder:
   ```bash
   cd apps/ai-engine
   ```
3. Run the sync script using your Python virtual environment (if using Git Bash, use forward slashes):
   ```bash
   ./.venv/Scripts/python tools/sync_cloud.py
   ```
   *(If you are using Windows PowerShell, you can use backslashes: `.\.venv\Scripts\python.exe tools\sync_cloud.py`)*

## What to Expect
The script will output exactly what it is doing:
- `Downloading:` Means it found a new video in Cloudinary and is saving it to `data/training_videos`.
- `Deleting orphaned local file:` Means you deleted a video on the website, so the script is cleaning it off your laptop to save space.
- `Skipped:` Means the video is already on your laptop and hasn't changed.

Once the sync says **"Sync Complete!"**, your local `data/training_videos` folder is 100% up-to-date and you are ready to train your models!
