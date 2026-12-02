import time
import uuid
from typing import Dict

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from schemas import AnalyzeResponse, LesionDetection, RegionalDistribution
from services.detector import DermAIDetector, calculate_iga_score
from services.image_processing import (
    REGION_LABELS_TR,
    decode_image,
    draw_ai_detections,
    encode_image_base64,
    preprocess_face,
)
from services.routine_engine import (
    DISCLAIMER_TR,
    build_estimated_timeline,
    build_regional_tips,
    build_routines,
)

app = FastAPI(
    title="dermAI API",
    description=(
        "dermAI - Akıllı Akne Analizi ve Kişiselleştirilmiş Cilt Koçu servisi. "
        "MediaPipe Face Mesh, OpenCV CLAHE, LAB Kızarıklık Analizi ve YOLOv8 tabanlı "
        "eğitim amaçlı dermokozmetik cilt analizi sunar."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# Open CORS for all origins (Vercel, Capacitor WebView, localhost, Hugging Face Spaces)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

detector = DermAIDetector()

ALLOWED_MIME_PREFIXES = ("image/",)
MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024  # 15 MB


@app.get("/")
def root():
    return {
        "service": "dermAI API",
        "version": "1.0.0",
        "status": "online",
        "model_mode": detector.model_mode,
        "docs": "/docs",
        "endpoints": {
            "health": "GET /health",
            "analyze": "POST /analyze",
        },
        "disclaimer": DISCLAIMER_TR,
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "brand": "dermAI",
        "model_mode": detector.model_mode,
        "best_pt_loaded": detector.model_mode == "custom_yolov8",
    }


@app.post("/analyze", response_model=AnalyzeResponse)
async def analyze_skin(file: UploadFile = File(...)):
    started = time.perf_counter()

    if file.content_type and not file.content_type.startswith(ALLOWED_MIME_PREFIXES):
        raise HTTPException(
            status_code=400,
            detail="Desteklenmeyen dosya türü. Lütfen JPEG, PNG veya WEBP formatında bir fotoğraf yükleyin.",
        )

    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Yüklenen dosya boş.")
    if len(image_bytes) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Dosya boyutu 15 MB sınırını aşıyor. Lütfen daha küçük bir fotoğraf yükleyin.",
        )

    try:
        bgr_img = decode_image(image_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    # 1-3. Face detection, 4-region mapping, CLAHE normalization, LAB redness %
    prep = preprocess_face(bgr_img)

    # 4. YOLOv8 (or calibrated multi-scale dermatology fallback) acne detection
    raw_detections, model_mode = detector.detect(
        cropped_bgr=prep.cropped_bgr,
        clahe_bgr=prep.clahe_bgr,
        skin_mask=prep.skin_mask,
        region_polygons=prep.region_polygons,
        region_masks=prep.region_masks,
    )

    regional_counts: Dict[str, int] = {
        "forehead": 0,
        "right_cheek": 0,
        "left_cheek": 0,
        "chin": 0,
    }
    for det in raw_detections:
        reg = det["region"]
        if reg in regional_counts:
            regional_counts[reg] += 1

    total_lesions = len(raw_detections)
    if total_lesions > 0:
        regional_percentages = {
            k: round((v / float(total_lesions)) * 100.0, 1)
            for k, v in regional_counts.items()
        }
        dominant_region = max(regional_counts.items(), key=lambda item: item[1])[0]
    else:
        regional_percentages = {k: 0.0 for k in regional_counts}
        dominant_region = "forehead"

    # Clinical IGA severity score
    iga_score = calculate_iga_score(total_lesions, prep.redness_percentage, raw_detections)

    # Render AI detections overlay
    ai_boxes_bgr = draw_ai_detections(prep.cropped_bgr, raw_detections, prep.region_polygons)

    # 5. Personalized educational skincare timeline & AM/PM routine engine
    timeline = build_estimated_timeline(iga_score.grade, prep.redness_percentage)
    am_routine, pm_routine = build_routines(iga_score.grade, prep.redness_percentage)
    regional_tips = build_regional_tips(dominant_region, regional_counts)

    elapsed_ms = int((time.perf_counter() - started) * 1000)

    note = None
    if model_mode != "custom_yolov8":
        note = (
            "Sistem şu anda models/best.pt ağırlığı bulunmadığı için test/demo yedek tespit motoru "
            f"({model_mode}) ile çalışmaktadır. Eğitilmiş YOLOv8 ağırlığını backend/models/best.pt konumuna ekleyebilirsiniz."
        )

    return AnalyzeResponse(
        brand="dermAI",
        analysis_id=f"DERM-{uuid.uuid4().hex[:8].upper()}",
        model_mode=model_mode,
        face_detected=prep.face_detected,
        face_detection_method=prep.detection_method,
        original_cropped=encode_image_base64(prep.cropped_bgr),
        clahe_preprocessed=encode_image_base64(prep.clahe_bgr),
        ai_detected_boxes=encode_image_base64(ai_boxes_bgr),
        total_lesions=total_lesions,
        redness_percentage=prep.redness_percentage,
        redness_level=prep.redness_level,
        iga_score=iga_score,
        regional_distribution=RegionalDistribution(**regional_counts),
        regional_percentages=regional_percentages,
        dominant_region=dominant_region,
        dominant_region_tr=REGION_LABELS_TR[dominant_region],
        detections=[LesionDetection(**d) for d in raw_detections],
        estimated_timeline=timeline,
        am_routine=am_routine,
        pm_routine=pm_routine,
        regional_tips=regional_tips,
        disclaimer=DISCLAIMER_TR,
        processing_time_ms=elapsed_ms,
        note=note,
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=7860, reload=True)

