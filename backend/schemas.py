from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class LesionDetection(BaseModel):
    id: int
    label: str
    confidence: float
    bbox: List[int] = Field(..., description="[x1, y1, x2, y2] in cropped face coordinates")
    region: str = Field(..., description="forehead | right_cheek | left_cheek | chin")
    region_label_tr: str


class RegionalDistribution(BaseModel):
    forehead: int = 0
    right_cheek: int = 0
    left_cheek: int = 0
    chin: int = 0


class IGAScore(BaseModel):
    grade: int = Field(..., ge=1, le=3, description="Clinical IGA Grade (1: Hafif, 2: Orta, 3: Şiddetli)")
    label: str
    severity_key: str = Field(..., description="mild | moderate | severe")
    description: str


class MonthlyGoal(BaseModel):
    month: int
    month_label: str
    title: str
    focus: str
    expected_outcome: str
    progress_percent: int


class EstimatedTimeline(BaseModel):
    duration_label: str
    cycle_note: str
    monthly_goals: List[MonthlyGoal]


class RoutineStep(BaseModel):
    step_number: int
    title: str
    active_ingredient: str
    ingredient_benefit: str
    duration_seconds: int
    duration_label: str
    instructions: str


class RegionalTip(BaseModel):
    region_key: str
    region_name_tr: str
    lesion_count: int
    summary: str
    tips: List[str]


class AnalyzeResponse(BaseModel):
    brand: str = "dermAI"
    analysis_id: str
    model_mode: str = Field(
        ...,
        description="custom_yolov8 | yolov8n_fallback | cv_demo_fallback",
    )
    face_detected: bool
    face_detection_method: str
    original_cropped: str = Field(..., description="Base64 JPEG data URI of cropped face")
    clahe_preprocessed: str = Field(..., description="Base64 JPEG data URI of CLAHE normalized face")
    ai_detected_boxes: str = Field(..., description="Base64 JPEG data URI with AI detection overlays")
    total_lesions: int
    redness_percentage: float
    redness_level: str
    iga_score: IGAScore
    regional_distribution: RegionalDistribution
    regional_percentages: Dict[str, float]
    dominant_region: str
    dominant_region_tr: str
    detections: List[LesionDetection]
    estimated_timeline: EstimatedTimeline
    am_routine: List[RoutineStep]
    pm_routine: List[RoutineStep]
    regional_tips: RegionalTip
    disclaimer: str
    processing_time_ms: int
    note: Optional[str] = None

