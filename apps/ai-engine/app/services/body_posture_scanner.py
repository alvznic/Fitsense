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

    @staticmethod
    def _measure_contiguous_limb_width(mask_np: Optional[np.ndarray], y_px: int, x_px: int, max_radius: int = 50) -> float:
        """
        Measure contiguous foreground silhouette mask width around (x_px, y_px).
        Avoids bleeding into adjacent body parts (e.g. arm into torso or thighs into each other).
        """
        if mask_np is None:
            return 0.0
        h, w = mask_np.shape[:2]
        if y_px < 0 or y_px >= h or x_px < 0 or x_px >= w:
            return 0.0

        row = mask_np[y_px, :]
        seed_x = x_px
        if row[seed_x] == 0:
            found = False
            for offset in range(1, 16):
                if x_px - offset >= 0 and row[x_px - offset] > 0:
                    seed_x = x_px - offset
                    found = True
                    break
                if x_px + offset < w and row[x_px + offset] > 0:
                    seed_x = x_px + offset
                    found = True
                    break
            if not found:
                return 0.0

        left_edge = seed_x
        while left_edge > max(0, seed_x - max_radius) and row[left_edge] > 0:
            left_edge -= 1

        right_edge = seed_x
        while right_edge < min(w - 1, seed_x + max_radius) and row[right_edge] > 0:
            right_edge += 1

        return float(max(0, right_edge - left_edge))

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

        # Extract Key Anatomical Landmarks:
        # 0: nose, 7: left_ear, 8: right_ear
        # 11: left_shoulder, 12: right_shoulder
        # 13: left_elbow, 14: right_elbow
        # 15: left_wrist, 16: right_wrist
        # 23: left_hip, 24: right_hip
        # 25: left_knee, 26: right_knee
        # 27: left_ankle, 28: right_ankle
        nose = landmarks[0]
        ls, rs = landmarks[11], landmarks[12]
        lh, rh = landmarks[23], landmarks[24]
        lk, rk = landmarks[25], landmarks[26]
        la, ra = landmarks[27], landmarks[28]
        le, re = landmarks[7], landmarks[8]

        # Virtual landmark wrapper for missing or truncated joints
        class VirtualJoint:
            def __init__(self, x, y, z=0.0, visibility=0.8):
                self.x = float(x)
                self.y = float(y)
                self.z = float(z)
                self.visibility = float(visibility)

        # ─── RESILIENT FULL-BODY ESTIMATION & FALLBACKS ───────────────────────────
        # Ensure minimum key points: shoulders and hips must have basic visibility
        shoulders_visible = getattr(ls, 'visibility', 1.0) > 0.20 and getattr(rs, 'visibility', 1.0) > 0.20
        hips_visible = getattr(lh, 'visibility', 1.0) > 0.20 or getattr(rh, 'visibility', 1.0) > 0.20

        if not shoulders_visible or not hips_visible:
            return {
                "success": False,
                "error": "Torso was not clearly detected. Please step back 6 to 8 feet and ensure good frontal lighting."
            }

        # Ankle / Foot Fallback: If ankles are cut off at bottom or occluded, synthesize virtual ankles from knees
        la_vis = getattr(la, 'visibility', 1.0)
        ra_vis = getattr(ra, 'visibility', 1.0)
        if la_vis < 0.25 or la.y > 0.985:
            est_la_y = min(0.995, lk.y + max(0.18, abs(lk.y - lh.y) * 0.95))
            la = VirtualJoint(lk.x, est_la_y, lk.z, 0.75)
        if ra_vis < 0.25 or ra.y > 0.985:
            est_ra_y = min(0.995, rk.y + max(0.18, abs(rk.y - rh.y) * 0.95))
            ra = VirtualJoint(rk.x, est_ra_y, rk.z, 0.75)

        # Head / Crown Fallback: If nose is occluded or clipped at top, estimate from shoulders
        if getattr(nose, 'visibility', 1.0) < 0.25:
            mid_shoulder_x = (ls.x + rs.x) / 2.0
            mid_shoulder_y = (ls.y + rs.y) / 2.0
            nose = VirtualJoint(mid_shoulder_x, max(0.04, mid_shoulder_y - 0.16), 0.0, 0.75)

        # Ears Fallback: If ears occluded, estimate lateral to nose
        if getattr(le, 'visibility', 1.0) < 0.25:
            le = VirtualJoint(max(0.01, nose.x - 0.05), nose.y, 0.0, 0.7)
        if getattr(re, 'visibility', 1.0) < 0.25:
            re = VirtualJoint(min(0.99, nose.x + 0.05), nose.y, 0.0, 0.7)

        # Extract Segmentation Mask if available
        mask_np = None
        if detection_result.segmentation_masks and len(detection_result.segmentation_masks) > 0:
            mask_mp = detection_result.segmentation_masks[0]
            mask_np = mask_mp.numpy_view()
            # Binarize mask
            mask_np = (mask_np > 0.5).astype(np.uint8)

        # ─── REALISTIC PHYSICAL DISTANCE / HEIGHT CALIBRATION ─────────────────────
        height_cm_val = float(height_cm) if height_cm and height_cm > 0 else 175.0
        weight_kg_val = float(weight_kg) if weight_kg and weight_kg > 0 else 70.0
        gender_val = (gender or "male").lower().strip()

        # Anatomical crown estimation (head top is ~12-15% above nose relative to eye/chin)
        torso_top_y = (ls.y + rs.y) / 2.0
        head_height_norm = max(0.08, abs(torso_top_y - nose.y) * 1.5)
        crown_y = max(0.0, nose.y - (head_height_norm * 0.45))
        sole_y = min(1.0, max(la.y, ra.y) + 0.035)
        standing_span_norm = max(0.40, sole_y - crown_y)

        # Centimeters per normalized coordinate unit
        norm_to_cm = height_cm_val / standing_span_norm

        # ─── 1. POSTURAL ALIGNMENT ANALYSIS ──────────────────────────────────────
        # Shoulder Tilt Angle (degrees relative to horizontal plane)
        shoulder_dx = (rs.x - ls.x) * w
        shoulder_dy = (rs.y - ls.y) * h
        shoulder_tilt = abs(math.degrees(math.atan2(shoulder_dy, shoulder_dx)))
        if shoulder_tilt > 90:
            shoulder_tilt = abs(180 - shoulder_tilt)

        # Pelvic / Hip Crest Obliquity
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

        # Knee Valgus / Knock-Knee Angle (Hip -> Knee -> Ankle interior vertex)
        left_knee_angle = self._calculate_angle((lh.x, lh.y), (lk.x, lk.y), (la.x, la.y))
        right_knee_angle = self._calculate_angle((rh.x, rh.y), (rk.x, rk.y), (ra.x, ra.y))

        # Classify Posture Statuses with clinical thresholds
        shoulder_status = "OPTIMAL" if shoulder_tilt < 2.0 else ("MILD_TILT" if shoulder_tilt < 4.5 else "UNEVEN")
        pelvis_status = "OPTIMAL" if pelvis_tilt < 2.0 else ("MILD_TILT" if pelvis_tilt < 4.5 else "UNEVEN")
        head_status = "OPTIMAL" if head_tilt < 2.5 else "TILTED"

        # Knee tracking
        knee_status = "OPTIMAL"
        if left_knee_angle < 168.0 or right_knee_angle < 168.0:
            knee_status = "KNEE_VALGUS"  # Knock-knees
        elif left_knee_angle > 182.0 or right_knee_angle > 182.0:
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
        # Landmark midpoints for bicep/tricep and quadricep
        le_mid = ((landmarks[11].x + landmarks[13].x) / 2.0, (landmarks[11].y + landmarks[13].y) / 2.0)
        re_mid = ((landmarks[12].x + landmarks[14].x) / 2.0, (landmarks[12].y + landmarks[14].y) / 2.0)

        left_arm_girth_norm = 0.04
        right_arm_girth_norm = 0.04
        if mask_np is not None:
            ly_pixel = int(np.clip(le_mid[1] * h, 0, h - 1))
            ry_pixel = int(np.clip(re_mid[1] * h, 0, h - 1))
            lx_pixel = int(np.clip(le_mid[0] * w, 0, w - 1))
            rx_pixel = int(np.clip(re_mid[0] * w, 0, w - 1))

            max_arm_r = int(w * 0.12)
            left_arm_px = self._measure_contiguous_limb_width(mask_np, ly_pixel, lx_pixel, max_radius=max_arm_r)
            right_arm_px = self._measure_contiguous_limb_width(mask_np, ry_pixel, rx_pixel, max_radius=max_arm_r)

            if left_arm_px > 0:
                left_arm_girth_norm = left_arm_px / w
            if right_arm_px > 0:
                right_arm_girth_norm = right_arm_px / w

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

            max_thigh_r = int(w * 0.18)
            left_thigh_px = self._measure_contiguous_limb_width(mask_np, lty_pixel, ltx_pixel, max_radius=max_thigh_r)
            right_thigh_px = self._measure_contiguous_limb_width(mask_np, rty_pixel, rtx_pixel, max_radius=max_thigh_r)

            if left_thigh_px > 0:
                left_thigh_girth_norm = left_thigh_px / w
            if right_thigh_px > 0:
                right_thigh_girth_norm = right_thigh_px / w

        min_leg = min(left_thigh_girth_norm, right_thigh_girth_norm)
        max_leg = max(left_thigh_girth_norm, right_thigh_girth_norm)
        leg_symmetry = round((min_leg / max_leg) * 100.0, 1) if max_leg > 0 else 100.0

        # ─── 3. ANTHROPOMETRICS & V-TAPER PROPORTIONS ─────────────────────────────
        shoulder_width_norm = self._euclidean_dist(ls, rs)
        hip_width_norm = self._euclidean_dist(lh, rh)

        # Estimate waist narrowness, shoulder width, and hip width
        shoulder_mid_y = int(np.clip(((ls.y + rs.y) / 2.0) * h, 0, h - 1))
        hip_mid_y = int(np.clip(((lh.y + rh.y) / 2.0) * h, 0, h - 1))
        torso_mid_y = int(np.clip(((ls.y + rs.y + lh.y + rh.y) / 4.0) * h, 0, h - 1))

        shoulder_width_norm = self._euclidean_dist(ls, rs)
        hip_width_norm = self._euclidean_dist(lh, rh)
        waist_width_norm = hip_width_norm * 0.95

        if mask_np is not None:
            # Measure silhouette contour widths consistently at key elevations
            s_pixels = np.sum(mask_np[shoulder_mid_y, :])
            if s_pixels > 0:
                shoulder_width_norm = float(s_pixels) / w

            w_pixels = np.sum(mask_np[torso_mid_y, :])
            if w_pixels > 0:
                waist_width_norm = float(w_pixels) / w

            h_pixels = np.sum(mask_np[hip_mid_y, :])
            if h_pixels > 0:
                hip_width_norm = float(h_pixels) / w

        # Shoulder-to-Waist Ratio (Adonis Index / V-Taper)
        swr = round(shoulder_width_norm / max(0.01, waist_width_norm), 2)
        whr = round(waist_width_norm / max(0.01, hip_width_norm), 2)

        # Visual Anthropometry from Segmentation Mask
        wsr = round(waist_width_norm / max(0.01, standing_span_norm), 3)
        avg_thigh_norm = (left_thigh_girth_norm + right_thigh_girth_norm) / 2.0
        thigh_ratio = round(avg_thigh_norm / max(0.01, standing_span_norm), 3)

        # Endomorphic visual silhouette traits (relative fatness, wide midsection, solid build)
        visual_endo_evidence = (
            (2.0 if wsr >= 0.182 else (1.0 if wsr >= 0.172 else 0.0)) +
            (1.5 if whr >= 0.94 else (0.8 if whr >= 0.90 else 0.0)) +
            (1.5 if swr <= 1.15 else (0.8 if swr <= 1.19 else 0.0)) +
            (1.0 if thigh_ratio >= 0.082 else 0.0)
        )

        # Ectomorphic visual silhouette traits (linearity, very thin waist & limbs)
        visual_ecto_evidence = (
            (2.5 if wsr <= 0.150 else (1.2 if wsr <= 0.160 else 0.0)) +
            (2.0 if thigh_ratio <= 0.070 else (1.0 if thigh_ratio <= 0.075 else 0.0))
        )

        # Mesomorphic visual silhouette traits (V-taper, wide shoulders relative to waist)
        visual_meso_evidence = (
            (2.5 if swr >= 1.28 else (1.8 if swr >= 1.22 else (1.0 if swr >= 1.18 else 0.0))) +
            (1.5 if whr <= 0.86 else 0.0) +
            (1.0 if (0.145 <= wsr <= 0.175) else 0.0)
        )

        # Somatotype classification using anthropometric Heath-Carter & BMI calibration
        height_m = max(0.5, height_cm_val / 100.0)
        bmi = weight_kg_val / (height_m * height_m)
        hwr = height_cm_val / (max(1.0, weight_kg_val) ** (1.0 / 3.0))

        # Heath-Carter Ectomorphy based on Ponderal Index (Height-Weight Ratio)
        if hwr >= 40.75:
            ecto_score = 0.732 * hwr - 28.58
        elif hwr >= 38.25:
            ecto_score = 0.463 * hwr - 17.63
        else:
            ecto_score = 0.5

        # Endomorphy based on calibrated BMI (accommodates dense athletic muscle mass in 22-28 range)
        if bmi < 18.5:
            bmi_endo = 1.0 + max(0.0, (bmi - 14.0) * 0.2)
        elif bmi < 24.0:
            bmi_endo = 1.8 + (bmi - 18.5) * 0.25
        elif bmi < 28.0:
            bmi_endo = 3.2 + (bmi - 24.0) * 0.35
        else:
            bmi_endo = min(7.0, 4.6 + (bmi - 28.0) * 0.45)

        # Blend visual endomorphy with BMI endomorphy
        if visual_endo_evidence >= 2.0 and bmi >= 26.0:
            endo_score = max(bmi_endo, 1.0 + visual_endo_evidence)
        elif bmi <= 21.0:
            endo_score = min(bmi_endo, 2.5)
        else:
            endo_score = bmi_endo
        endo_score = min(7.0, max(1.0, round(endo_score, 1)))

        # Adjust ecto score based on visual silhouette
        if visual_ecto_evidence >= 2.0:
            ecto_score = max(ecto_score, 4.5)
        elif visual_endo_evidence >= 2.5 and bmi >= 25.0:
            ecto_score = min(2.5, ecto_score)
        ecto_score = min(7.0, max(1.0, round(ecto_score, 1)))

        # Mesomorphy based on athletic musculoskeletal frame & V-taper
        base_meso = 5.2 if (21.5 <= bmi <= 28.0) else (4.5 if (28.0 < bmi <= 30.5) else (3.5 if bmi > 30.5 else 2.8))
        meso_score = min(7.0, max(1.0, round(base_meso + max(-1.2, min(1.8, (swr - 1.20) * 3.5)), 1)))

        somatotype_name = "Balanced Athletic"
        # Biometric ground truth guardrails (aligned with mobile Heath-Carter calibration)
        is_lean = bmi <= 21.0 or (hwr >= 43.5 and bmi <= 21.5)
        lacks_athletic_vtaper = swr < 1.22 and visual_meso_evidence < 2.0
        is_heavy = (
            (bmi >= 30.0 or (bmi >= 28.5 and swr < 1.18)) and visual_meso_evidence < 1.5
        ) or (bmi >= 27.0 and hwr < 38.0 and lacks_athletic_vtaper)

        if is_heavy:
            ecto_score = min(1.8, ecto_score)
            endo_score = max(5.5, endo_score)

        if is_lean or (ecto_score >= max(meso_score, endo_score) and not is_heavy):
            somatotype_name = "Ectomorph (Lean / Fast Metabolism)"
        elif is_heavy or (endo_score >= max(meso_score, ecto_score) and not is_lean):
            somatotype_name = "Endomorph (Solid / Strength-Oriented)"
        else:
            somatotype_name = "Mesomorph (Athletic / V-Taper)"

        # ─── 4. LEAN MUSCLE MASS ESTIMATE (US Navy Formula) ──────────────────────
        waist_width_cm = waist_width_norm * norm_to_cm
        hip_width_cm = hip_width_norm * norm_to_cm

        est_waist_cm = round(waist_width_cm * math.pi * 0.85, 1)
        est_neck_cm = round(0.20 * height_cm_val, 1)

        # US Navy Body Fat Formula
        body_fat_pct = 15.0
        try:
            if gender_val == "female":
                est_hip_cm = round(hip_width_cm * math.pi * 0.9, 1)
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
                    forward_head_cm = round(head_offset_norm * norm_to_cm, 1)
                    if forward_head_cm > 4.5:
                        forward_head_status = "SEVERE_FORWARD_HEAD"
                        deductions += 12.0
                    elif forward_head_cm > 2.5:
                        forward_head_status = "MILD_FORWARD_HEAD"
                        deductions += 6.0

                    # Pelvic Tilt (Side View angle: Shoulder -> Hip -> Knee)
                    pelvic_angle = self._calculate_angle((shoulder.x, shoulder.y), (hip.x, hip.y), (knee.x, knee.y))
                    pelvic_tilt_degrees = round(abs(180.0 - pelvic_angle), 1)
                    if pelvic_angle < 168.0:
                        pelvic_tilt_type = "ANTERIOR_PELVIC_TILT"
                        deductions += 8.0
                    elif pelvic_angle > 184.0:
                        pelvic_tilt_type = "POSTERIOR_PELVIC_TILT"
                        deductions += 8.0
            except Exception as e:
                print(f"[SideScan] Warning: Failed to process side profile: {e}")

        # Recalculate composite posture score with side profile
        posture_score = max(50, int(round(100.0 - deductions)))

        # ─── 5. VECTOR SILHOUETTE OUTLINE (FOR GHOST OVERLAY) ─────────────────────
        silhouette_points = []
        if mask_np is not None:
            contours, _ = cv2.findContours(mask_np, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            if contours:
                largest_contour = max(contours, key=cv2.contourArea)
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

        # ─── 6. CLINICAL-GRADE PREHAB PRESCRIPTIONS ───────────────────────────────
        corrective_exercises = []

        # 1. Forward Head Posture / Upper Cervical Strain
        if forward_head_status != "OPTIMAL":
            corrective_exercises.append({
                "exercise": "Cervical Retraction Chin Tucks",
                "category": "Activation",
                "target": "Longus Colli & Capitis (Deep Neck Flexors)",
                "sets": 3,
                "reps": 12,
                "tempo": "3s Isometric Hold at Apex",
                "coaching_cue": "Pack chin straight backwards like creating a double chin; feel elongation at base of skull.",
                "reason": f"Counteract {forward_head_cm:.1f}cm sagittal plumb-line forward head shift and decompress suboccipital nerves."
            })
            corrective_exercises.append({
                "exercise": "Prone Y-T-W Scapular Raises",
                "category": "Strengthening",
                "target": "Lower Trapezius & Serratus Anterior",
                "sets": 3,
                "reps": 10,
                "tempo": "2-1-2-1 Controlled",
                "coaching_cue": "Slide shoulder blades downward into your back pockets; avoid shrugging into neck.",
                "reason": "Strengthen lower scapular anchors to restore upright thoracic spine alignment."
            })

        # 2. Shoulder Horizon Asymmetry / Elevation
        if shoulder_status != "OPTIMAL":
            elevated_side = "Left" if shoulder_dy > 0 else "Right"
            corrective_exercises.append({
                "exercise": f"Levator Scapulae & Upper Trap Release ({elevated_side} Focus)",
                "category": "Mobility",
                "target": f"Hypertonic Upper Trapezius ({elevated_side} Side)",
                "sets": 2,
                "duration": "45 secs",
                "tempo": "Slow Diaphragmatic Breathing",
                "coaching_cue": f"Depress {elevated_side.lower()} shoulder and gently tilt head to opposite side without forcing.",
                "reason": f"Relieve hypertonicity causing observed {shoulder_tilt:.1f}° lateral shoulder horizon tilt."
            })
            corrective_exercises.append({
                "exercise": "Face Pulls with External Rotation",
                "category": "Strengthening",
                "target": "Infraspinatus, Teres Minor & Mid Trapezius",
                "sets": 3,
                "reps": 15,
                "tempo": "2-1-2-1 Controlled",
                "coaching_cue": "Pull rope towards bridge of nose, rolling thumbs backwards at peak contraction.",
                "reason": "Restore bilateral glenohumeral stability and counteract rounded anterior deltoids."
            })

        # 3. Lateral Pelvic Tilt / Frontal Obliquity
        if pelvis_status != "OPTIMAL":
            corrective_exercises.append({
                "exercise": "Single-Leg Glute Bridges",
                "category": "Activation",
                "target": "Gluteus Maximus & Pelvic Stabilizers",
                "sets": 3,
                "reps": 12,
                "tempo": "2-2-1-1 (2s squeeze at top)",
                "coaching_cue": "Drive through active heel; keep pelvic iliac crests strictly level throughout the ascent.",
                "reason": f"Eliminate unilateral glute amnesia to level observed {pelvis_tilt:.1f}° pelvic tilt."
            })
            corrective_exercises.append({
                "exercise": "90/90 Hip Complex & Quadratus Lumborum Stretch",
                "category": "Mobility",
                "target": "Quadratus Lumborum & Adductor Complex",
                "sets": 2,
                "duration": "45 secs",
                "tempo": "Passive Decompression",
                "coaching_cue": "Anchor both sit bones to floor; lengthen side waist with lateral reach.",
                "reason": "Decompress tight unilateral flank musculature that pulls the pelvic crest upward."
            })

        # 4. Anterior or Posterior Pelvic Tilt (Sagittal)
        if pelvic_tilt_type == "ANTERIOR_PELVIC_TILT":
            corrective_exercises.append({
                "exercise": "Half-Kneeling Psoas Stretch with Posterior Pelvic Tuck",
                "category": "Mobility",
                "target": "Psoas Major & Rectus Femoris",
                "sets": 3,
                "duration": "45 secs",
                "tempo": "Deep Diaphragmatic Hold",
                "coaching_cue": "Squeeze glute of back leg and tuck pelvis under; do NOT arch lower lumbar spine.",
                "reason": f"Lengthen hyperactive hip flexors pulling pelvis into {pelvic_tilt_degrees:.1f}° anterior tilt."
            })
            corrective_exercises.append({
                "exercise": "Deadbug with Lumbar Floor Imprint",
                "category": "Strengthening",
                "target": "Transverse Abdominis & Anterior Core Wall",
                "sets": 3,
                "reps": 10,
                "tempo": "Slow Controlled (3s per extension)",
                "coaching_cue": "Press lower back firmly into floor at all times; exhale fully as opposing limbs extend.",
                "reason": "Re-establish anterior core stiffness to prevent lower back hyperlordosis."
            })
        elif pelvic_tilt_type == "POSTERIOR_PELVIC_TILT":
            corrective_exercises.append({
                "exercise": "Romanian Deadlift Hinge Mobility (Dowrod Focus)",
                "category": "Mobility",
                "target": "Hamstrings & Erector Spinae",
                "sets": 3,
                "reps": 10,
                "tempo": "3-1-1-1",
                "coaching_cue": "Push hips straight back, maintaining slight natural arch in lower back.",
                "reason": f"Restore neutral lumbar lordosis and lengthen shortened hamstrings ({pelvic_tilt_degrees:.1f}° posterior tilt)."
            })

        # 5. Knee Valgus or Varus
        if knee_status == "KNEE_VALGUS":
            corrective_exercises.append({
                "exercise": "Banded Lateral Monster Walks",
                "category": "Activation",
                "target": "Gluteus Medius & Minimus",
                "sets": 3,
                "reps": 15,
                "tempo": "Continuous Tension",
                "coaching_cue": "Place mini-band just above knees; actively push knees outward over pinky toes while stepping.",
                "reason": f"Strengthen external rotators to eliminate inward knee collapse (Left: {left_knee_angle:.0f}°, Right: {right_knee_angle:.0f}°)."
            })
            corrective_exercises.append({
                "exercise": "Single-Leg Romanian Deadlift (Knee Tracking Focus)",
                "category": "Strengthening",
                "target": "Gluteus Medius & Ankle-Knee Proprioceptors",
                "sets": 3,
                "reps": 10,
                "tempo": "3-1-1-1",
                "coaching_cue": "Keep stance knee unlocked and tracked directly over 2nd toe; resist any inward wobble.",
                "reason": "Build functional unilateral leg stability under load."
            })
        elif knee_status == "KNEE_VARUS":
            corrective_exercises.append({
                "exercise": "Adductor Squeeze Glute Bridges",
                "category": "Strengthening",
                "target": "Adductor Longus & Magnus",
                "sets": 3,
                "reps": 12,
                "tempo": "2-2-1-1",
                "coaching_cue": "Squeeze yoga block or foam roller between knees throughout entire bridge.",
                "reason": f"Reinforce medial knee stability to counteract {max(left_knee_angle, right_knee_angle):.0f}° outward knee bow."
            })

        # 6. Bilateral Muscle Asymmetry
        if arm_symmetry < 95.0:
            dominant_arm = "right" if right_arm_girth_norm > left_arm_girth_norm else "left"
            lagging_arm = "left" if dominant_arm == "right" else "right"
            corrective_exercises.append({
                "exercise": f"Unilateral Dumbbell Hammer Curls ({lagging_arm.capitalize()} Arm Focus)",
                "category": "Strengthening",
                "target": f"Brachialis & Biceps Brachii ({lagging_arm.capitalize()} Arm)",
                "sets": 3,
                "reps": 12,
                "tempo": "3-1-1-1 Controlled Eccentric",
                "coaching_cue": f"Start set on {lagging_arm} arm; match reps on dominant arm without exceeding.",
                "reason": f"Direct unilateral volume to balance {100.0 - arm_symmetry:.1f}% bilateral arm volume gap."
            })

        if leg_symmetry < 95.0:
            dominant_leg = "right" if right_thigh_girth_norm > left_thigh_girth_norm else "left"
            lagging_leg = "left" if dominant_leg == "right" else "right"
            corrective_exercises.append({
                "exercise": f"Dumbbell Bulgarian Split Squats ({lagging_leg.capitalize()} Leg Priority)",
                "category": "Strengthening",
                "target": f"Quadriceps & Gluteus Maximus ({lagging_leg.capitalize()} Leg)",
                "sets": 3,
                "reps": 10,
                "tempo": "3-1-1-1 Slow Descent",
                "coaching_cue": "Lower for 3 full seconds until front thigh is parallel; drive up through midfoot.",
                "reason": f"Balance {100.0 - leg_symmetry:.1f}% quad volume disparity through unilateral loading."
            })

        # 7. Baseline Core / Decompression Routine if Posture is Optimal
        if not corrective_exercises:
            corrective_exercises.append({
                "exercise": "Bird-Dog Isometric Holds",
                "category": "Strengthening",
                "target": "Multifidus & Core Anti-Rotational Chain",
                "sets": 3,
                "reps": 8,
                "tempo": "4s Hold per rep",
                "coaching_cue": "Extend opposite arm and leg parallel to floor without tilting pelvis or overarching back.",
                "reason": "Maintain pristine core stability and spinal load tolerance across all compound movements."
            })
            corrective_exercises.append({
                "exercise": "Thoracic Windmill with Foam Roller",
                "category": "Mobility",
                "target": "Thoracic Spine Mobility",
                "sets": 2,
                "reps": 8,
                "tempo": "Controlled Deep Breathing",
                "coaching_cue": "Keep top knee pinned to foam roller; open chest wide to ceiling.",
                "reason": "Preserve rotational mobility in the mid-back and protect lumbar spine integrity."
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
