import urllib.request
import sys

url = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task'
file_name = 'pose_landmarker_heavy.task'

def reporthook(blocknum, blocksize, totalsize):
    readsofar = blocknum * blocksize
    if totalsize > 0:
        percent = readsofar * 1e2 / totalsize
        sys.stdout.write(f"\r{readsofar}/{totalsize} ({percent:.2f}%)")
        sys.stdout.flush()

print(f"Downloading {url} to {file_name}")
urllib.request.urlretrieve(url, file_name, reporthook)
print("\nDownload complete.")
