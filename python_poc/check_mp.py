import sys
print("Python version:", sys.version)
import mediapipe as mp
print("Mediapipe version:", mp.__version__)
print("Mediapipe dir:", dir(mp))
print("Has solutions:", hasattr(mp, 'solutions'))
