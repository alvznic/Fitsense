"""
Posture & Muscle Body Scanner Router
=====================================
Exposes REST endpoint for analyzing user posture, body type, and muscle symmetry.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
from app.services.body_posture_scanner import BodyPostureScanner

router = APIRouter(prefix="/api/v1/scan", tags=["Body & Posture Scanner"])

class PostureScanRequest(BaseModel):
    image: str = Field(..., description="Base64 encoded full body photo (front view)")
    side_image: Optional[str] = Field(None, description="Optional base64 encoded side profile photo")
    weight_kg: Optional[float] = Field(70.0, description="User body weight in kg")
    height_cm: Optional[float] = Field(175.0, description="User height in cm")
    gender: Optional[str] = Field("male", description="Gender (male/female)")
    view_type: Optional[str] = Field("front", description="Camera view angle (front/side)")

@router.post("/posture")
async def analyze_posture(payload: PostureScanRequest) -> Dict[str, Any]:
    """
    Analyze full body snapshot for posture alignment, somatotype, and muscle symmetry.
    Returns scores, anthropometrics, silhouette outline vector, and corrective exercises.
    """
    try:
        scanner = BodyPostureScanner.get_instance()
        result = scanner.analyze(
            image_input=payload.image,
            side_image_input=payload.side_image,
            weight_kg=payload.weight_kg,
            height_cm=payload.height_cm,
            gender=payload.gender,
            view_type=payload.view_type
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Scan analysis failed: {str(e)}")
