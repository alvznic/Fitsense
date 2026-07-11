"""
FitSense Voice Engine
=====================
Instant, interruptible text-to-speech engine using native Windows PowerShell.
Bypasses all pyttsx3 crashing bugs, requires zero external libraries, 
and supports cutting off previous voice lines instantly!
"""

import subprocess

class VoiceEngine:
    """Instant, interruptible Windows text-to-speech engine using a persistent process."""

    def __init__(self):
        self.last_prediction = "good_form"
        self.ps = None
        self._init_powershell()

    def _init_powershell(self):
        # Start a persistent, invisible PowerShell process in the background
        self.ps = subprocess.Popen(
            ["powershell", "-NoProfile"],
            stdin=subprocess.PIPE,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=subprocess.CREATE_NO_WINDOW,
            text=True
        )
        # Load the speech assembly and initialize the synthesizer ONCE
        self.ps.stdin.write("Add-Type -AssemblyName System.Speech\n")
        self.ps.stdin.write("$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer\n")
        self.ps.stdin.write("$synth.Rate = 2\n")
        self.ps.stdin.flush()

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
        """Send text to the persistent PowerShell process for instant playback."""
        # Clean text for PowerShell string interpolation
        text = text.replace("'", "")
        
        # If the background process crashed for some reason, restart it
        if self.ps.poll() is not None:
            self._init_powershell()
            
        # Cancel any speech currently playing, and instantly start the new sentence!
        self.ps.stdin.write("[void]$synth.SpeakAsyncCancelAll()\n")
        self.ps.stdin.write(f"[void]$synth.SpeakAsync('{text}')\n")
        self.ps.stdin.flush()

    def close(self):
        if self.ps and self.ps.poll() is None:
            self.ps.stdin.close()
            self.ps.kill()
