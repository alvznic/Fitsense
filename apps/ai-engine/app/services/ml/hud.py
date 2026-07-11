"""
FitSense HUD (Heads-Up Display)
================================
All OpenCV drawing for the on-screen overlay:
  - Prediction panel (label + confidence + message)
  - Rep counter
  - Both-arms warning
  - FPS counter
"""

import cv2
import time


class HUD:
    """Manages the on-screen overlay for the live test window."""

    def __init__(self):
        self.pTime = 0

    def draw(self, img, w, h, current_prediction, confidence,
             feedback_messages, feedback_colors, rep_state):
        """
        Draw the full HUD overlay on the image.
        
        Args:
            img: OpenCV image (BGR).
            w, h: Image width and height.
            current_prediction: The current smoothed prediction label.
            confidence: Model confidence (0-1).
            feedback_messages: Dict mapping label -> text string.
            feedback_colors: Dict mapping label -> BGR color tuple.
            rep_state: Dict with rep counting state (rep_count, both_arms_warning).
        """
        color = feedback_colors.get(current_prediction, (255, 255, 255))
        msg = feedback_messages.get(current_prediction, "")
        reps = rep_state.get("reps", rep_state.get("rep_count", 0))

        # Background panel
        cv2.rectangle(img, (10, 10), (500, 140), (0, 0, 0), -1)
        cv2.rectangle(img, (10, 10), (500, 140), color, 3)

        # Prediction text
        cv2.putText(img, f"{current_prediction.upper()} ({confidence*100:.0f}%)",
                    (20, 50), cv2.FONT_HERSHEY_SIMPLEX, 1.0, color, 2)
        cv2.putText(img, msg, (20, 85),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.55, (200, 200, 200), 1)

        # Rep counter
        cv2.putText(img, f"REPS: {reps}", (20, 125),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.0, (255, 255, 255), 2)

        # Warning: show both arms
        if rep_state.get("both_arms_warning", False):
            cv2.rectangle(img, (10, 150), (500, 190), (0, 0, 180), -1)
            cv2.putText(img, "Show BOTH arms to the camera!", (20, 178),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)

        # FPS
        cTime = time.time()
        fps = 1 / (cTime - self.pTime) if (cTime - self.pTime) > 0 else 0
        self.pTime = cTime
        cv2.putText(img, f"FPS: {int(fps)}", (w - 140, 40),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)
