"""
FitSense Voice Engine
=====================
Background TTS worker using pyttsx3 with a thread-safe queue.
Avoids the Windows pyttsx3 re-initialization crash by keeping
a single engine alive on a dedicated daemon thread.
"""

import threading
import queue
import time


class VoiceEngine:
    """Thread-safe text-to-speech engine."""

    def __init__(self, cooldown=2.0):
        """
        Args:
            cooldown: Minimum seconds between voice announcements.
        """
        self.queue = queue.Queue()
        self.available = True
        self.cooldown = cooldown
        self.last_voice_time = 0
        self.last_prediction = "good_form"

        # Start the dedicated voice thread
        t = threading.Thread(target=self._worker, daemon=True)
        t.start()

    def _worker(self):
        """Background thread that consumes voice messages."""
        try:
            import pyttsx3
            engine = pyttsx3.init()
            engine.setProperty("rate", 160)
            while True:
                text = self.queue.get()
                if text is None:
                    break
                engine.say(text)
                engine.runAndWait()
                self.queue.task_done()
        except Exception as e:
            print(f"  TTS Error: {e}")
            self.available = False

    def speak_on_change(self, current_prediction, feedback_messages):
        """
        Speak only when the prediction label changes.
        
        Args:
            current_prediction: The current smoothed prediction label.
            feedback_messages: Dict mapping label -> spoken text.
        """
        now = time.time()
        if current_prediction != self.last_prediction and (now - self.last_voice_time) > self.cooldown:
            msg = feedback_messages.get(current_prediction, "")
            if msg:
                self._speak_async(msg)
            self.last_voice_time = now
            self.last_prediction = current_prediction

    def _speak_async(self, text):
        """Send text to the background voice queue (non-blocking)."""
        if self.available and self.queue.empty():
            self.queue.put(text)
