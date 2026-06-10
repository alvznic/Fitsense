"""
FitSense Voice Engine
=====================
Instant, interruptible text-to-speech engine using native Windows PowerShell.
Bypasses all pyttsx3 crashing bugs, requires zero external libraries, 
and supports cutting off previous voice lines instantly!
"""

import subprocess

class VoiceEngine:
    """Instant, interruptible Windows text-to-speech engine."""

    def __init__(self):
        self.last_prediction = "good_form"
        self.current_process = None

    def speak_on_change(self, current_prediction, feedback_messages):
        """
        Speak instantly when the prediction label changes, interrupting
        any currently playing speech.
        """
        if current_prediction != self.last_prediction:
            msg = feedback_messages.get(current_prediction, "")
            if msg:
                self._speak_async(msg)
            self.last_prediction = current_prediction

    def _speak_async(self, text):
        """Send text to a background PowerShell process and kill the old one."""
        # Kill the previous voice process if it's still talking
        if self.current_process and self.current_process.poll() is None:
            try:
                self.current_process.kill()
            except Exception:
                pass
                
        # Clean text for PowerShell string interpolation
        text = text.replace("'", "")
        
        # Launch new voice process invisibly
        ps_command = f"Add-Type -AssemblyName System.Speech; $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer; $synth.Rate = 2; $synth.Speak('{text}')"
        
        self.current_process = subprocess.Popen(
            ["powershell", "-NoProfile", "-Command", ps_command], 
            creationflags=subprocess.CREATE_NO_WINDOW
        )
