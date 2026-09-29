"""
FitSense AI Body, Muscle & Posture Scanner
==========================================
Analyzes skeletal alignment, muscle girth/symmetry, and body proportions
using MediaPipe Pose landmarks and silhouette segmentation masks.
Zero model training required — uses computational geometry and biomechanical formulas.
"""

import os
import math
import base64
import numpy as np
import cv2
from typing import Dict, Any, Optional, List, Tuple
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision


class BodyPostureScanner:
    _instance = None
    _detector = None

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def __init__(self):
        model_path = os.path.realpath(
            os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "pose_landmarker_heavy.task")
        )
        if not os.path.exists(model_path):
            raise FileNotFoundError(f"MediaPipe pose landmarker model not found at {model_path}")

        base_options = python.BaseOptions(model_asset_path=model_path)
        options = vision.PoseLandmarkerOptions(
            base_options=base_options,
            running_mode=vision.RunningMode.IMAGE,
            output_segmentation_masks=True,
            num_poses=1,
            min_pose_detection_confidence=0.45,
        )
        self.detector = vision.PoseLandmarker.create_from_options(options)

    @staticmethod
    def _decode_image(image_input: Any) -> np.ndarray:
        """Decode base64 string, bytes, or numpy array into OpenCV BGR image."""
        if isinstance(image_input, np.ndarray):
            return image_input

        if isinstance(image_input, str):
            if "," in image_input:
                image_input = image_input.split(",")[1]
            img_bytes = base64.b64decode(image_input)
        elif isinstance(image_input, (bytes, bytearray)):
            img_bytes = bytes(image_input)
        else:
            raise ValueError(f"Unsupported image input type: {type(image_input)}")

        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Failed to decode image.")
        return img

    @staticmethod
    def _calculate_angle(a: Tuple[float, float], b: Tuple[float, float], c: Tuple[float, float]) -> float:
        """Calculate 2D interior angle at vertex b (a -> b -> c) in degrees."""
        ba = (a[0] - b[0], a[1] - b[1])
        bc = (c[0] - b[0], c[1] - b[1])

        dot = ba[0] * bc[0] + ba[1] * bc[1]
        mag_ba = math.hypot(ba[0], ba[1])
        mag_bc = math.hypot(bc[0], bc[1])

        if mag_ba * mag_bc == 0:
            return 180.0

        cosine_angle = max(-1.0, min(1.0, dot / (mag_ba * mag_bc)))
        return math.degrees(math.acos(cosine_angle))

    @staticmethod
    def _euclidean_dist(p1: Any, p2: Any) -> float:
        """Calculate 2D distance between two landmarks (normalized coordinates)."""
        return math.hypot(p1.x - p2.x, p1.y - p2.y)

    def analyze(
        self,
        image_input: Any,
        side_image_input: Optional[Any] = None,
        weight_kg: Optional[float] = 70.0,
        height_cm: Optional[float] = 175.0,
        gender: Optional[str] = "male",
        view_type: str = "front"
    ) -> Dict[str, Any]:
        """
        Analyze a body photo (and optional side profile) for posture, muscle symmetry, and somatotype.
        """
        img_bgr = self._decode_image(image_input)
        h, w = img_bgr.shape[:2]

        # Convert to RGB MediaPipe Image
        img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=img_rgb)

        # Run inference
        detection_result = self.detector.detect(mp_image)

        if not detection_result.pose_landmarks or len(detection_result.pose_landmarks) == 0:
            return {
                "success": False,
                "error": "No person detected in the frame. Please step back 6-8 feet and ensure your full body is visible."
            }

        landmarks = detection_result.pose_landmarks[0]

        # Extract Segmentation Mask if available
        mask_np = None
        if detection_result.segmentation_masks and len(detection_result.segmentation_masks) > 0:
            mask_mp = detection_result.segmentation_masks[0]
            mask_np = mask_mp.numpy_view()
            # Binarize mask
            mask_np = (mask_np > 0.5).astype(np.uint8)

        # ─── 1. POSTURAL ALIGNMENT ANALYSIS ──────────────────────────────────────
        # Landmarks:
        # 11: left_shoulder, 12: right_shoulder
        # 23: left_hip, 24: right_hip
        # 25: left_knee, 26: right_knee
        # 27: left_ankle, 28: right_ankle
        # 7: left_ear, 8: right_ear

        ls, rs = landmarks[11], landmarks[12]
        lh, rh = landmarks[23], landmarks[24]
        lk, rk = landmarks[25], landmarks[26]
        la, ra = landmarks[27], landmarks[28]
        le, re = landmarks[7], landmarks[8]

        # Shoulder Tilt Angle (degrees relative to horizon)
        shoulder_dx = (rs.x - ls.x) * w
        shoulder_dy = (rs.y - ls.y) * h
        shoulder_tilt = abs(math.degrees(math.atan2(shoulder_dy, shoulder_dx)))
        if shoulder_tilt > 90:
            shoulder_tilt = abs(180 - shoulder_tilt)

        # Pelvic / Hip Tilt Angle
        hip_dx = (rh.x - lh.x) * w
        hip_dy = (rh.y - lh.y) * h
        pelvis_tilt = abs(math.degrees(math.atan2(hip_dy, hip_dx)))
        if pelvis_tilt > 90:
            pelvis_tilt = abs(180 - pelvis_tilt)

        # Head / Neck Lateral Tilt
        ear_dx = (re.x - le.x) * w
        ear_dy = (re.y - le.y) * h
        head_tilt = abs(math.degrees(math.atan2(ear_dy, ear_dx)))
        if head_tilt > 90:
            head_tilt = abs(180 - head_tilt)

        # Knee Valgus / Knock-Knee Angle (Hip -> Knee -> Ankle)
        left_knee_angle = self._calculate_angle((lh.x, lh.y), (lk.x, lk.y), (la.x, la.y))
        right_knee_angle = self._calculate_angle((rh.x, rh.y), (rk.x, rk.y), (ra.x, ra.y))

        # Classify Posture Statuses
        shoulder_status = "OPTIMAL" if shoulder_tilt < 2.5 else ("MILD_TILT" if shoulder_tilt < 5.0 else "UNEVEN")
        pelvis_status = "OPTIMAL" if pelvis_tilt < 2.5 else ("MILD_TILT" if pelvis_tilt < 5.0 else "UNEVEN")
        head_status = "OPTIMAL" if head_tilt < 3.0 else "TILTED"

        # Knee tracking
        knee_status = "OPTIMAL"
        if left_knee_angle < 168 or right_knee_angle < 168:
            knee_status = "KNEE_VALGUS"  # Knock-knees
        elif left_knee_angle > 185 or right_knee_angle > 185:
            knee_status = "KNEE_VARUS"   # Bow-legged

        # Overall Posture Score Calculation (0 to 100)
        deductions = 0.0
        deductions += min(20.0, shoulder_tilt * 4.0)
        deductions += min(20.0, pelvis_tilt * 4.0)
        deductions += min(15.0, head_tilt * 3.0)
        if knee_status != "OPTIMAL":
            deductions += 15.0
        posture_score = max(50, int(round(100.0 - deductions)))

        # ─── 2. MUSCLE GIRTH, SYMMETRY & HYPERTROPHY ─────────────────────────────
        # Landmark indices:
        # Left arm: 11 (shoulder) -> 13 (elbow) -> 15 (wrist)
        # Right arm: 12 (shoulder) -> 14 (elbow) -> 16 (wrist)
        le_mid = ((landmarks[11].x + landmarks[13].x) / 2.0, (landmarks[11].y + landmarks[13].y) / 2.0)
        re_mid = ((landmarks[12].x + landmarks[14].x) / 2.0, (landmarks[12].y + landmarks[14].y) / 2.0)

        # Estimate arm diameter from mask or bone spacing
        left_arm_girth_norm = 0.04
        right_arm_girth_norm = 0.04
        if mask_np is not None:
            # Sample horizontal mask width at arm midpoints
            ly_pixel = int(np.clip(le_mid[1] * h, 0, h - 1))
            ry_pixel = int(np.clip(re_mid[1] * h, 0, h - 1))
            
            # Left arm segment slice
            lx_pixel = int(np.clip(le_mid[0] * w, 0, w - 1))
            left_slice = mask_np[ly_pixel, max(0, lx_pixel - 40):min(w, lx_pixel + 40)]
            if np.sum(left_slice) > 0:
                left_arm_girth_norm = float(np.sum(left_slice)) / w

            rx_pixel = int(np.clip(re_mid[0] * w, 0, w - 1))
            right_slice = mask_np[ry_pixel, max(0, rx_pixel - 40):min(w, rx_pixel + 40)]
            if np.sum(right_slice) > 0:
                right_arm_girth_norm = float(np.sum(right_slice)) / w

        # Arm Symmetry Ratio (0 to 100%)
        min_arm = min(left_arm_girth_norm, right_arm_girth_norm)
        max_arm = max(left_arm_girth_norm, right_arm_girth_norm)
        arm_symmetry = round((min_arm / max_arm) * 100.0, 1) if max_arm > 0 else 100.0

        # Leg / Quad Symmetry
        lt_mid = ((lh.x + lk.x) / 2.0, (lh.y + lk.y) / 2.0)
        rt_mid = ((rh.x + rk.x) / 2.0, (rh.y + rk.y) / 2.0)
        left_thigh_girth_norm = 0.08
        right_thigh_girth_norm = 0.08
        if mask_np is not None:
            lty_pixel = int(np.clip(lt_mid[1] * h, 0, h - 1))
            rty_pixel = int(np.clip(rt_mid[1] * h, 0, h - 1))
            ltx_pixel = int(np.clip(lt_mid[0] * w, 0, w - 1))
            rtx_pixel = int(np.clip(rt_mid[0] * w, 0, w - 1))

            l_thigh_slice = mask_np[lty_pixel, max(0, ltx_pixel - 60):min(w, ltx_pixel + 60)]
            r_thigh_slice = mask_np[rty_pixel, max(0, rtx_pixel - 60):min(w, rtx_pixel + 60)]
            if np.sum(l_thigh_slice) > 0:
                left_thigh_girth_norm = float(np.sum(l_thigh_slice)) / w
            if np.sum(r_thigh_slice) > 0:
                right_thigh_girth_norm = float(np.sum(r_thigh_slice)) / w

        min_leg = min(left_thigh_girth_norm, right_thigh_girth_norm)
        max_leg = max(left_thigh_girth_norm, right_thigh_girth_norm)
        leg_symmetry = round((min_leg / max_leg) * 100.0, 1) if max_leg > 0 else 100.0

        # ─── 3. ANTHROPOMETRICS & V-TAPER PROPORTIONS ─────────────────────────────
        shoulder_width_norm = self._euclidean_dist(ls, rs)
        hip_width_norm = self._euclidean_dist(lh, rh)

        # Estimate waist narrowness (midpoint between bottom rib / torso and hips)
        torso_mid_y = int(np.clip(((ls.y + rs.y + lh.y + rh.y) / 4.0) * h, 0, h - 1))
        waist_width_norm = hip_width_norm * 0.95
        if mask_np is not None:
            waist_row = mask_np[torso_mid_y, :]
            waist_pixels = np.sum(waist_row)
            if waist_pixels > 0:
                waist_width_norm = float(waist_pixels) / w

        # Shoulder-to-Waist Ratio (Adonis Index / V-Taper)
        swr = round(shoulder_width_norm / max(0.01, waist_width_norm), 2)
        whr = round(waist_width_norm / max(0.01, hip_width_norm), 2)

        # Somatotype classification
        # Mesomorph: High SWR (> 1.35), broad shoulders
        # Ectomorph: Narrow frame, long limbs
        # Endomorph: Wider waist/hips, higher WHR
        meso_score = min(7.0, max(1.0, (swr - 1.0) * 8.0))
        endo_score = min(7.0, max(1.0, (whr - 0.75) * 10.0))
        ecto_score = max(1.0, 8.0 - (meso_score * 0.6 + endo_score * 0.6))

        somatotype_name = "Balanced Athletic"
        if meso_score >= max(ecto_score, endo_score):
            somatotype_name = "Mesomorph (Athletic / V-Taper)"
        elif ecto_score >= max(meso_score, endo_score):
            somatotype_name = "Ectomorph (Lean / Fast Metabolism)"
        else:
            somatotype_name = "Endomorph (Solid / Strength-Oriented)"

        # ─── 4. LEAN MUSCLE MASS ESTIMATE (US Navy Formula) ──────────────────────
        # Approximate neck and waist circumferences from normalized widths scaled to user height
        height_cm_val = height_cm or 175.0
        weight_kg_val = weight_kg or 70.0
        
        # Scaling factor from normalized coordinates to real cm
        pixel_to_cm = height_cm_val / max(0.1, abs(la.y - landmarks[0].y)) if abs(la.y - landmarks[0].y) > 0.3 else 1.8
        est_waist_cm = round(waist_width_norm * pixel_to_cm * math.pi * 0.85, 1)
        est_neck_cm = round(0.20 * height_cm_val, 1)

        # US Navy Body Fat Formula
        body_fat_pct = 15.0
        try:
            if gender and gender.lower() == "female":
                est_hip_cm = round(hip_width_norm * pixel_to_cm * math.pi * 0.9, 1)
                body_fat_pct = 163.205 * math.log10(est_waist_cm + est_hip_cm - est_neck_cm) - 97.684 * math.log10(height_cm_val) - 78.387
            else:
                body_fat_pct = 86.010 * math.log10(max(10.0, est_waist_cm - est_neck_cm)) - 70.041 * math.log10(height_cm_val) + 36.76
            body_fat_pct = round(max(8.0, min(38.0, body_fat_pct)), 1)
        except Exception:
            body_fat_pct = 15.0

        lean_mass_kg = round(weight_kg_val * (1.0 - (body_fat_pct / 100.0)), 1)
        fat_mass_kg = round(weight_kg_val - lean_mass_kg, 1)

        # ─── 4B. SIDE PROFILE ANALYSIS (IF PROVIDED IN 360 SCAN) ─────────────────
        forward_head_cm = 0.0
        forward_head_status = "OPTIMAL"
        pelvic_tilt_type = "NEUTRAL"
        pelvic_tilt_degrees = 0.0
        side_landmarks_detected = False

        if side_image_input is not None:
            try:
                side_bgr = self._decode_image(side_image_input)
                side_rgb = cv2.cvtColor(side_bgr, cv2.COLOR_BGR2RGB)
                side_mp = mp.Image(image_format=mp.ImageFormat.SRGB, data=side_rgb)
                side_result = self.detector.detect(side_mp)
                if side_result.pose_landmarks and len(side_result.pose_landmarks) > 0:
                    slm = side_result.pose_landmarks[0]
                    side_landmarks_detected = True
                    # Check which side is facing camera
                    left_vis = slm[11].visibility + slm[23].visibility + slm[7].visibility
                    right_vis = slm[12].visibility + slm[24].visibility + slm[8].visibility

                    ear = slm[7] if left_vis >= right_vis else slm[8]
                    shoulder = slm[11] if left_vis >= right_vis else slm[12]
                    hip = slm[23] if left_vis >= right_vis else slm[24]
                    knee = slm[25] if left_vis >= right_vis else slm[26]

                    # Forward Head Posture (Plumb Line: Ear horizontal shift relative to Shoulder)
                    head_offset_norm = abs(ear.x - shoulder.x)
                    forward_head_cm = round(head_offset_norm * pixel_to_cm * 10.0, 1)
                    if forward_head_cm > 4.5:
                        forward_head_status = "SEVERE_FORWARD_HEAD"
                        deductions += 12.0
                    elif forward_head_cm > 2.5:
                        forward_head_status = "MILD_FORWARD_HEAD"
                        deductions += 6.0

                    # Pelvic Tilt (Side View angle)
                    pelvic_angle = self._calculate_angle((shoulder.x, shoulder.y), (hip.x, hip.y), (knee.x, knee.y))
                    pelvic_tilt_degrees = round(abs(180.0 - pelvic_angle), 1)
                    if pelvic_angle < 168.0:
                        pelvic_tilt_type = "ANTERIOR_PELVIC_TILT"
                        deductions += 8.0
                    elif pelvic_angle > 185.0:
                        pelvic_tilt_type = "POSTERIOR_PELVIC_TILT"
                        deductions += 8.0
            except Exception as e:
                print(f"[SideScan] Warning: Failed to process side profile: {e}")

        # Recalculate composite posture score with side profile
        posture_score = max(50, int(round(100.0 - deductions)))

        # ─── 5. VECTOR SILHOUETTE OUTLINE (FOR GHOST OVERLAY) ─────────────────────
        silhouette_points = []
        if mask_np is not None:
            # Find external contours of the mask
            contours, _ = cv2.findContours(mask_np, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            if contours:
                largest_contour = max(contours, key=cv2.contourArea)
                # Simplify contour with Douglas-Peucker algorithm for lightweight JSON
                epsilon = 0.005 * cv2.arcLength(largest_contour, True)
                approx = cv2.approxPolyDP(largest_contour, epsilon, True)
                for pt in approx:
                    px, py = pt[0]
                    silhouette_points.append([round(float(px) / w, 3), round(float(py) / h, 3)])

        # Key Skeletal Coordinates (normalized)
        key_joints = {
            "head": [round(landmarks[0].x, 3), round(landmarks[0].y, 3)],
            "left_shoulder": [round(ls.x, 3), round(ls.y, 3)],
            "right_shoulder": [round(rs.x, 3), round(rs.y, 3)],
            "left_elbow": [round(landmarks[13].x, 3), round(landmarks[13].y, 3)],
            "right_elbow": [round(landmarks[14].x, 3), round(landmarks[14].y, 3)],
            "left_hip": [round(lh.x, 3), round(lh.y, 3)],
            "right_hip": [round(rh.x, 3), round(rh.y, 3)],
            "left_knee": [round(lk.x, 3), round(lk.y, 3)],
            "right_knee": [round(rk.x, 3), round(rk.y, 3)],
            "left_ankle": [round(la.x, 3), round(la.y, 3)],
            "right_ankle": [round(ra.x, 3), round(ra.y, 3)],
        }

        # ─── 6. AI WORKOUT & CORRECTIVE PRESCRIPTION ─────────────────────────────
        corrective_exercises = []
        if forward_head_status != "OPTIMAL":
            corrective_exercises.append({
                "exercise": "Cervical Chin Tucks & Wall Angels",
                "sets": 3,
                "reps": 12,
                "reason": f"Correct {forward_head_cm}cm forward head posture and strengthen deep neck flexors"
            })

        if pelvic_tilt_type == "ANTERIOR_PELVIC_TILT":
            corrective_exercises.append({
                "exercise": "Half-Kneeling Hip Flexor Stretch & Glute Bridges",
                "sets": 3,
                "duration": "45 secs",
                "reason": "Neutralize anterior pelvic tilt and awaken dormant glutes"
            })

        if shoulder_status != "OPTIMAL":
            corrective_exercises.append({
                "exercise": "Face Pulls",
                "sets": 3,
                "reps": 15,
                "reason": f"Correct {shoulder_tilt:.1f}° shoulder tilt and balance upper traps"
            })
            corrective_exercises.append({
                "exercise": "Doorway Chest Stretch",
                "sets": 2,
                "duration": "45 secs",
                "reason": "Open tight anterior delts & pectorals"
            })

        if knee_status == "KNEE_VALGUS":
            corrective_exercises.append({
                "exercise": "Banded Lateral Monster Walks",
                "sets": 3,
                "reps": 12,
                "reason": "Strengthen gluteus medius to eliminate inward knee cave"
            })
            corrective_exercises.append({
                "exercise": "Goblet Squats with Knee Band",
                "sets": 3,
                "reps": 10,
                "reason": "Reinforce proper knee tracking over toes"
            })

        if arm_symmetry < 95.0:
            dominant = "right" if right_arm_girth_norm > left_arm_girth_norm else "left"
            lagging = "left" if dominant == "right" else "right"
            corrective_exercises.append({
                "exercise": f"Single-Arm Incline Dumbbell Curls ({lagging.capitalize()} Arm Focus)",
                "sets": 3,
                "reps": 12,
                "reason": f"Eliminate {100.0 - arm_symmetry:.1f}% arm volume gap"
            })

        if not corrective_exercises:
            corrective_exercises.append({
                "exercise": "Deadbugs & Bird Dogs",
                "sets": 3,
                "reps": 10,
                "reason": "Maintain pristine core stability and spine alignment"
            })

        return {
            "success": True,
            "posture": {
                "score": posture_score,
                "shoulder_tilt_degrees": round(shoulder_tilt, 1),
                "shoulder_status": shoulder_status,
                "pelvis_tilt_degrees": round(pelvis_tilt, 1),
                "pelvis_status": pelvis_status,
                "head_tilt_degrees": round(head_tilt, 1),
                "head_status": head_status,
                "forward_head_cm": forward_head_cm,
                "forward_head_status": forward_head_status,
                "pelvic_tilt_type": pelvic_tilt_type,
                "knee_alignment": knee_status,
                "left_knee_angle": round(left_knee_angle, 1),
                "right_knee_angle": round(right_knee_angle, 1),
                "is_360_scan": side_landmarks_detected
            },
            "muscle_metrics": {
                "arm_symmetry_score": arm_symmetry,
                "leg_symmetry_score": leg_symmetry,
                "estimated_lean_mass_kg": lean_mass_kg,
                "estimated_fat_mass_kg": fat_mass_kg,
                "estimated_body_fat_pct": body_fat_pct,
                "v_taper_ratio": swr,
                "waist_to_hip_ratio": whr,
                "somatotype": somatotype_name,
                "somatotype_scores": {
                    "ectomorph": round(ecto_score, 1),
                    "mesomorph": round(meso_score, 1),
                    "endomorph": round(endo_score, 1)
                }
            },
            "silhouette_outline": silhouette_points,
            "key_joints": key_joints,
            "prescriptions": corrective_exercises
        }
