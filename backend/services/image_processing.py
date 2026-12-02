import base64
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

# Safe MediaPipe import (supports both mp.solutions.face_mesh and mp.tasks.vision.FaceLandmarker)
try:
    import mediapipe as mp
    _MP_FACE_MESH = getattr(getattr(mp, "solutions", None), "face_mesh", None)
    _MP_TASKS_VISION = getattr(getattr(mp, "tasks", None), "vision", None)
    _MP_BASE_OPTIONS = getattr(getattr(mp, "tasks", None), "BaseOptions", None)
except Exception:
    mp = None
    _MP_FACE_MESH = None
    _MP_TASKS_VISION = None
    _MP_BASE_OPTIONS = None

REGION_LABELS_TR: Dict[str, str] = {
    "forehead": "Alın",
    "right_cheek": "Sağ Yanak",
    "left_cheek": "Sol Yanak",
    "chin": "Çene",
}

# MediaPipe 468-point Face Mesh anatomical landmark subsets
FACE_OVAL_LANDMARKS = [
    10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
    397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
    172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
]
LEFT_EYE_LANDMARKS = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246]
RIGHT_EYE_LANDMARKS = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398]
LEFT_EYEBROW_LANDMARKS = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46]
RIGHT_EYEBROW_LANDMARKS = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276]
LIPS_LANDMARKS = [
    61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291,
    375, 321, 405, 314, 17, 84, 181, 91, 146,
]
# Nose shadow-prone anatomical landmarks (nostrils, alar wing creases, sub-nasal philtrum, inner-canthus nose walls)
NOSTRIL_PHILTRUM_LANDMARKS = [2, 97, 98, 99, 326, 327, 328, 94, 164, 167, 393, 19, 1, 37, 0, 267]
LEFT_ALAR_CREASE_LANDMARKS = [48, 49, 102, 129, 209, 64, 240, 98, 219, 218, 115, 220]
RIGHT_ALAR_CREASE_LANDMARKS = [278, 279, 331, 358, 429, 294, 460, 327, 439, 438, 344, 440]
LEFT_NOSE_WALL_SHADOW = [55, 193, 245, 188, 122, 196, 174, 217, 168]
RIGHT_NOSE_WALL_SHADOW = [285, 417, 465, 412, 351, 419, 399, 437, 168]

# Cached FaceLandmarker instance for speed across requests
_CACHED_LANDMARKER = None


@dataclass
class FacePreprocessResult:
    cropped_bgr: np.ndarray
    clahe_bgr: np.ndarray
    face_detected: bool
    detection_method: str
    region_polygons: Dict[str, np.ndarray]
    region_masks: Dict[str, np.ndarray]
    skin_mask: np.ndarray
    redness_percentage: float
    redness_level: str


def decode_image(image_bytes: bytes) -> np.ndarray:
    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Görüntü dosyası çözümlenemedi. Lütfen geçerli bir JPEG veya PNG görsel yükleyin.")
    max_dim = 1280
    h, w = img.shape[:2]
    if max(h, w) > max_dim:
        scale = max_dim / float(max(h, w))
        img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    return img


def encode_image_base64(bgr_img: np.ndarray, quality: int = 92) -> str:
    ok, buf = cv2.imencode(".jpg", bgr_img, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
    if not ok:
        raise RuntimeError("Görsel Base64 formatına dönüştürülemedi.")
    b64 = base64.b64encode(buf.tobytes()).decode("utf-8")
    return f"data:image/jpeg;base64,{b64}"


def compute_adaptive_skin_mask(bgr_img: np.ndarray, base_face_mask: np.ndarray) -> np.ndarray:
    """
    Combines YCrCb + HSV skin-tone ranges with an adaptive LAB luminance/chroma filter
    anchored on the face core so hair, eyebrows, eyelashes, earrings, ears, and dark
    background shadows are strictly excluded across diverse skin tones.
    """
    h, w = bgr_img.shape[:2]
    ycrcb = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2YCrCb)
    hsv = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2HSV)
    lab = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2LAB)

    y_ch, cr_ch, cb_ch = cv2.split(ycrcb)
    h_ch, s_ch, v_ch = cv2.split(hsv)
    l_ch, a_ch, b_ch = cv2.split(lab)

    # Broad inclusive skin-tone gamut (handles fair to deep skin + erythematous acne spots)
    ycrcb_skin = (
        (y_ch >= 45)
        & (cr_ch >= 128) & (cr_ch <= 192)
        & (cb_ch >= 72) & (cb_ch <= 136)
    )
    hsv_skin = (
        ((h_ch <= 28) | (h_ch >= 162))
        & (s_ch >= 14) & (s_ch <= 210)
        & (v_ch >= 48)
    )
    color_skin = (ycrcb_skin & hsv_skin).astype(np.uint8) * 255

    # Intersect with face geometric mask
    candidate = cv2.bitwise_and(color_skin, base_face_mask)

    # Adaptive luminance/hair rejection using the median facial skin tone
    skin_pixels_l = l_ch[candidate > 0]
    skin_pixels_b = b_ch[candidate > 0]
    if skin_pixels_l.size > 200:
        med_l = float(np.median(skin_pixels_l))
        mad_l = float(np.median(np.abs(skin_pixels_l.astype(np.float32) - med_l))) + 1.0
        # Reject pixels much darker than facial skin (hair strands, eyebrows, deep shadow edges)
        min_l = max(48.0, med_l - max(36.0, 3.2 * mad_l))
        # Reject very saturated yellow/brown hair pixels that deviate sharply from skin b-channel
        med_b = float(np.median(skin_pixels_b))
        max_b = min(195.0, med_b + 26.0)

        adaptive_ok = (l_ch >= min_l) & (b_ch <= max_b)
        candidate = cv2.bitwise_and(candidate, (adaptive_ok.astype(np.uint8) * 255))

    # Morphological cleanup: close small holes (so dark comedones/papules inside skin remain included!)
    k_close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))
    k_open = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    candidate = cv2.morphologyEx(candidate, cv2.MORPH_CLOSE, k_close)
    candidate = cv2.morphologyEx(candidate, cv2.MORPH_OPEN, k_open)
    # Re-apply base face mask (which already has eyes/eyebrows/lips cut out)
    candidate = cv2.bitwise_and(candidate, base_face_mask)

    # Keep only the largest connected facial skin component (removes isolated ear/neck fragments)
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(candidate, connectivity=8)
    if num_labels > 1:
        areas = stats[1:, cv2.CC_STAT_AREA]
        largest_idx = 1 + int(np.argmax(areas))
        max_area = int(areas[largest_idx - 1])
        cleaned = np.zeros_like(candidate)
        for lbl in range(1, num_labels):
            if stats[lbl, cv2.CC_STAT_AREA] >= max_area * 0.12:
                cleaned[labels == lbl] = 255
        candidate = cleaned

    # Final mild erosion (4px) to avoid hairline/jawline boundary edge artifacts
    k_erode = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    candidate = cv2.erode(candidate, k_erode, iterations=1)

    return candidate


def _masks_to_polygons(region_masks: Dict[str, np.ndarray], h: int, w: int) -> Dict[str, np.ndarray]:
    polygons: Dict[str, np.ndarray] = {}
    for key, mask in region_masks.items():
        cnts, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        if cnts:
            largest = max(cnts, key=cv2.contourArea)
            hull = cv2.convexHull(largest).reshape(-1, 2)
            polygons[key] = hull.astype(np.int32)
        else:
            polygons[key] = np.array([[w // 2, h // 2]], dtype=np.int32)
    return polygons


def _build_proportional_regions(
    bgr_img: np.ndarray,
) -> Tuple[Dict[str, np.ndarray], Dict[str, np.ndarray], np.ndarray]:
    """Fallback 4-region masks intersected with adaptive skin segmentation (zero cheek gaps)."""
    h, w = bgr_img.shape[:2]
    base_face = np.zeros((h, w), dtype=np.uint8)
    cv2.ellipse(base_face, (w // 2, h // 2), (int(w * 0.44), int(h * 0.46)), 0, 0, 360, 255, -1)

    skin_mask = compute_adaptive_skin_mask(bgr_img, base_face)

    # Split detected skin bounding box into 4 contiguous anatomical zones without dead gaps
    ys, xs = np.where(skin_mask > 0)
    if xs.size > 100:
        x1, x2 = int(xs.min()), int(xs.max())
        y1, y2 = int(ys.min()), int(ys.max())
    else:
        x1, x2, y1, y2 = int(w * 0.1), int(w * 0.9), int(h * 0.08), int(h * 0.92)

    bw, bh = max(1, x2 - x1), max(1, y2 - y1)
    y_forehead = y1 + int(bh * 0.34)
    y_chin = y1 + int(bh * 0.74)
    x_mid = x1 + bw // 2

    region_masks: Dict[str, np.ndarray] = {}
    for key in ("forehead", "right_cheek", "left_cheek", "chin"):
        m = np.zeros((h, w), dtype=np.uint8)
        if key == "forehead":
            m[y1:y_forehead, x1:x2] = 255
        elif key == "right_cheek":
            m[y_forehead:y_chin, x1:x_mid] = 255
        elif key == "left_cheek":
            m[y_forehead:y_chin, x_mid:x2] = 255
        else:
            m[y_chin:y2, x1:x2] = 255
        region_masks[key] = cv2.bitwise_and(m, skin_mask)

    polygons = _masks_to_polygons(region_masks, h, w)
    return polygons, region_masks, skin_mask


def _get_face_landmarker():
    global _CACHED_LANDMARKER
    if _CACHED_LANDMARKER is not None:
        return _CACHED_LANDMARKER
    task_model = Path(__file__).resolve().parent.parent / "models" / "face_landmarker.task"
    if _MP_TASKS_VISION is not None and _MP_BASE_OPTIONS is not None and task_model.exists():
        try:
            options = _MP_TASKS_VISION.FaceLandmarkerOptions(
                base_options=_MP_BASE_OPTIONS(model_asset_path=str(task_model)),
                num_faces=1,
                min_face_detection_confidence=0.22,
                min_face_presence_confidence=0.22,
            )
            _CACHED_LANDMARKER = _MP_TASKS_VISION.FaceLandmarker.create_from_options(options)
            return _CACHED_LANDMARKER
        except Exception as exc:
            print(f"[dermAI] Warning: FaceLandmarker init failed: {exc}")
    return None


def _run_mediapipe_once(rgb: np.ndarray) -> Optional[np.ndarray]:
    """Runs MediaPipe FaceMesh / FaceLandmarker on a single RGB array and returns pixel landmarks."""
    h, w = rgb.shape[:2]

    if _MP_FACE_MESH is not None:
        with _MP_FACE_MESH.FaceMesh(
            static_image_mode=True,
            max_num_faces=1,
            refine_landmarks=True,
            min_detection_confidence=0.25,
        ) as face_mesh:
            results = face_mesh.process(rgb)
        if not results.multi_face_landmarks:
            return None
        lm = results.multi_face_landmarks[0].landmark
        return np.array([[p.x * w, p.y * h] for p in lm], dtype=np.float32)

    landmarker = _get_face_landmarker()
    if landmarker is not None:
        try:
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb))
            res = landmarker.detect(mp_image)
            if not res.face_landmarks:
                return None
            lm = res.face_landmarks[0]
            return np.array([[p.x * w, p.y * h] for p in lm], dtype=np.float32)
        except Exception as exc:
            print(f"[dermAI] Warning: FaceLandmarker detect failed: {exc}")
            return None

    return None


def _extract_landmarks_from_mediapipe(bgr_img: np.ndarray) -> Optional[np.ndarray]:
    """
    Extracts 468/478 face mesh landmarks with robust retry for zoomed-in close-ups
    and screen-photographed moiré images (border padding + gentle moiré smoothing).
    """
    h, w = bgr_img.shape[:2]
    rgb = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2RGB)

    # Pass 1: Direct detection
    pts = _run_mediapipe_once(rgb)
    if pts is not None and len(pts) >= 468:
        return np.clip(pts, [0, 0], [w - 1, h - 1]).astype(np.int32)

    # Pass 2: 30% border padding + gentle moiré-smoothing for close-up / screen-captured faces
    pad_y, pad_x = int(h * 0.30), int(w * 0.30)
    smoothed = cv2.GaussianBlur(rgb, (5, 5), 1.1)
    padded = cv2.copyMakeBorder(smoothed, pad_y, pad_y, pad_x, pad_x, cv2.BORDER_REPLICATE)
    pts_pad = _run_mediapipe_once(padded)
    if pts_pad is not None and len(pts_pad) >= 468:
        pts_pad[:, 0] -= pad_x
        pts_pad[:, 1] -= pad_y
        return np.clip(pts_pad, [0, 0], [w - 1, h - 1]).astype(np.int32)

    # Pass 3: Stronger moiré blur + 45% padding for extreme close-ups
    pad_y2, pad_x2 = int(h * 0.45), int(w * 0.45)
    smoothed2 = cv2.GaussianBlur(rgb, (9, 9), 2.0)
    padded2 = cv2.copyMakeBorder(smoothed2, pad_y2, pad_y2, pad_x2, pad_x2, cv2.BORDER_REPLICATE)
    pts_pad2 = _run_mediapipe_once(padded2)
    if pts_pad2 is not None and len(pts_pad2) >= 468:
        pts_pad2[:, 0] -= pad_x2
        pts_pad2[:, 1] -= pad_y2
        return np.clip(pts_pad2, [0, 0], [w - 1, h - 1]).astype(np.int32)

    return None


def _detect_face_mediapipe(
    bgr_img: np.ndarray,
) -> Optional[Tuple[np.ndarray, Dict[str, np.ndarray], Dict[str, np.ndarray], np.ndarray]]:
    pts = _extract_landmarks_from_mediapipe(bgr_img)
    if pts is None or len(pts) < 468:
        return None

    h, w = bgr_img.shape[:2]
    x_min, y_min = int(pts[:, 0].min()), int(pts[:, 1].min())
    x_max, y_max = int(pts[:, 0].max()), int(pts[:, 1].max())
    bw, bh = max(1, x_max - x_min), max(1, y_max - y_min)

    pad_x = int(bw * 0.12)
    pad_top = int(bh * 0.18)
    pad_bottom = int(bh * 0.09)

    cx1 = max(0, x_min - pad_x)
    cy1 = max(0, y_min - pad_top)
    cx2 = min(w, x_max + pad_x)
    cy2 = min(h, y_max + pad_bottom)

    cropped = bgr_img[cy1:cy2, cx1:cx2].copy()
    if cropped.size == 0:
        return None

    ch, cw = cropped.shape[:2]
    target_w = 640
    scale = target_w / float(cw)
    target_h = max(320, int(ch * scale))
    cropped = cv2.resize(cropped, (target_w, target_h), interpolation=cv2.INTER_CUBIC)

    t_pts = pts.copy().astype(np.float32)
    t_pts[:, 0] = np.clip((t_pts[:, 0] - cx1) * scale, 0, target_w - 1)
    t_pts[:, 1] = np.clip((t_pts[:, 1] - cy1) * scale, 0, target_h - 1)
    t_pts = t_pts.astype(np.int32)

    def _hull(indices: List[int]) -> np.ndarray:
        return cv2.convexHull(t_pts[indices]).reshape(-1, 2)

    # Build tight face oval mask (lifted at top of forehead so upper-forehead lesions are captured)
    face_oval = _hull(FACE_OVAL_LANDMARKS)
    top_y = int(face_oval[:, 1].min())
    lift = int(target_h * 0.085)
    face_oval_ext = face_oval.copy()
    face_oval_ext[:, 1] = np.where(
        face_oval_ext[:, 1] <= top_y + int(target_h * 0.08),
        np.clip(face_oval_ext[:, 1] - lift, 4, target_h - 1),
        face_oval_ext[:, 1],
    )

    base_face_mask = np.zeros((target_h, target_w), dtype=np.uint8)
    cv2.fillPoly(base_face_mask, [face_oval_ext], 255)

    # Strictly exclude eyes (+ lashes/inner corner), eyebrows, lips (+ corners), and nose shadow grooves
    excl_mask = np.zeros((target_h, target_w), dtype=np.uint8)
    for lm_group, dilate_px in [
        (LEFT_EYE_LANDMARKS, 24),
        (RIGHT_EYE_LANDMARKS, 24),
        (LEFT_EYEBROW_LANDMARKS, 20),
        (RIGHT_EYEBROW_LANDMARKS, 20),
        (LIPS_LANDMARKS, 22),
        (NOSTRIL_PHILTRUM_LANDMARKS, 22),
        (LEFT_ALAR_CREASE_LANDMARKS, 16),
        (RIGHT_ALAR_CREASE_LANDMARKS, 16),
        (LEFT_NOSE_WALL_SHADOW, 16),
        (RIGHT_NOSE_WALL_SHADOW, 16),
    ]:
        tmp = np.zeros((target_h, target_w), dtype=np.uint8)
        cv2.fillPoly(tmp, [_hull(lm_group)], 255)
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (dilate_px, dilate_px))
        tmp = cv2.dilate(tmp, k, iterations=1)
        excl_mask = cv2.bitwise_or(excl_mask, tmp)

    base_face_mask = cv2.bitwise_and(base_face_mask, cv2.bitwise_not(excl_mask))

    # Refine with adaptive skin-tone mask (eliminates bangs, hair, sideburns, ears, earrings!)
    skin_mask = compute_adaptive_skin_mask(cropped, base_face_mask)

    # Partition the entire facial skin continuously into 4 anatomical zones using landmark anchors
    # (Works accurately for BOTH frontal AND 3/4 side-profile faces!)
    brow_y = int(np.min(t_pts[LEFT_EYEBROW_LANDMARKS + RIGHT_EYEBROW_LANDMARKS, 1]))
    mouth_y = int(np.max(t_pts[LIPS_LANDMARKS, 1]))
    nose_mid_x = int(np.median(t_pts[[168, 6, 197, 195, 5, 4, 1, 2], 0]))

    yy, xx = np.mgrid[0:target_h, 0:target_w]
    forehead_m = ((yy < brow_y + 4) & (skin_mask > 0)).astype(np.uint8) * 255
    chin_m = ((yy >= mouth_y - 4) & (skin_mask > 0)).astype(np.uint8) * 255
    mid_band = (yy >= brow_y + 4) & (yy < mouth_y - 4) & (skin_mask > 0)
    # Anatomical right cheek is to the left of nose bridge in image coordinates; left cheek to the right
    right_cheek_m = (mid_band & (xx < nose_mid_x)).astype(np.uint8) * 255
    left_cheek_m = (mid_band & (xx >= nose_mid_x)).astype(np.uint8) * 255

    region_masks = {
        "forehead": forehead_m,
        "right_cheek": right_cheek_m,
        "left_cheek": left_cheek_m,
        "chin": chin_m,
    }
    region_polygons = _masks_to_polygons(region_masks, target_h, target_w)
    return cropped, region_polygons, region_masks, skin_mask


def _detect_face_haar(bgr_img: np.ndarray) -> Optional[np.ndarray]:
    cascade_cls = getattr(cv2, "CascadeClassifier", None)
    data_mod = getattr(cv2, "data", None)
    if cascade_cls is None or data_mod is None or not hasattr(data_mod, "haarcascades"):
        return None
    try:
        gray = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2GRAY)
        cascade_path = data_mod.haarcascades + "haarcascade_frontalface_default.xml"
        cascade = cascade_cls(cascade_path)
        if cascade.empty():
            return None
        faces = cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(80, 80))
    except Exception:
        return None
    if len(faces) == 0:
        return None
    x, y, fw, fh = max(faces, key=lambda f: f[2] * f[3])
    h, w = bgr_img.shape[:2]
    pad_x = int(fw * 0.14)
    pad_top = int(fh * 0.18)
    pad_bot = int(fh * 0.14)
    cx1, cy1 = max(0, x - pad_x), max(0, y - pad_top)
    cx2, cy2 = min(w, x + fw + pad_x), min(h, y + fh + pad_bot)
    cropped = bgr_img[cy1:cy2, cx1:cx2].copy()
    ch, cw = cropped.shape[:2]
    target_w = 640
    target_h = max(320, int(ch * (target_w / float(cw))))
    return cv2.resize(cropped, (target_w, target_h), interpolation=cv2.INTER_CUBIC)


def apply_clahe_lab(bgr_img: np.ndarray) -> np.ndarray:
    """Normalizes illumination and local contrast using OpenCV CLAHE on LAB L-channel."""
    lab = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2LAB)
    l_ch, a_ch, b_ch = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.2, tileGridSize=(8, 8))
    l_norm = clahe.apply(l_ch)
    merged = cv2.merge((l_norm, a_ch, b_ch))
    return cv2.cvtColor(merged, cv2.COLOR_LAB2BGR)


def compute_lab_redness(bgr_img: np.ndarray, skin_mask: np.ndarray) -> Tuple[float, str]:
    """
    Computes skin redness / erythema ratio (%) from the LAB color space `a` channel
    strictly inside the refined facial skin mask (excluding eyes, eyebrows, lips, hair).
    """
    lab = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2LAB)
    a_channel = lab[:, :, 1].astype(np.float32)

    valid_pixels = a_channel[skin_mask > 0]
    if valid_pixels.size < 50:
        valid_pixels = a_channel.reshape(-1)

    baseline_a = float(np.percentile(valid_pixels, 30))
    mean_a = float(np.mean(valid_pixels))

    # Adaptive localized erythema ratio (pixels markedly redder than patient's baseline skin)
    red_threshold = max(140.0, baseline_a + 5.5)
    elevated_ratio = float(np.mean(valid_pixels > red_threshold)) * 100.0
    intensity_score = np.clip((mean_a - 134.0) / 22.0, 0.0, 1.0) * 60.0
    redness_pct = round(float(np.clip(0.60 * elevated_ratio + 0.40 * intensity_score, 4.0, 92.0)), 1)

    if redness_pct < 22.0:
        level = "Düşük"
    elif redness_pct < 42.0:
        level = "Orta"
    else:
        level = "Yüksek"

    return redness_pct, level


def preprocess_face(bgr_img: np.ndarray) -> FacePreprocessResult:
    """
    Full image preprocessing pipeline:
      1. Face detection & anatomical 4-region mapping (MediaPipe FaceLandmarker/FaceMesh -> Haar -> Skin fallback)
      2. CLAHE illumination/contrast normalization
      3. LAB `a`-channel redness/inflammation computation
    """
    mp_res = _detect_face_mediapipe(bgr_img)
    if mp_res is not None:
        cropped, regions, region_masks, skin_mask = mp_res
        face_detected = True
        method = "mediapipe_face_mesh"
    else:
        haar_crop = _detect_face_haar(bgr_img)
        if haar_crop is not None:
            cropped = haar_crop
            face_detected = True
            method = "opencv_haar_fallback"
        else:
            h, w = bgr_img.shape[:2]
            target_w = 640
            target_h = max(320, int(h * (target_w / float(w))))
            cropped = cv2.resize(bgr_img, (target_w, target_h), interpolation=cv2.INTER_CUBIC)
            face_detected = False
            method = "adaptive_skin_fallback"

        regions, region_masks, skin_mask = _build_proportional_regions(cropped)

    clahe_bgr = apply_clahe_lab(cropped)
    redness_pct, redness_level = compute_lab_redness(cropped, skin_mask)

    return FacePreprocessResult(
        cropped_bgr=cropped,
        clahe_bgr=clahe_bgr,
        face_detected=face_detected,
        detection_method=method,
        region_polygons=regions,
        region_masks=region_masks,
        skin_mask=skin_mask,
        redness_percentage=redness_pct,
        redness_level=redness_level,
    )


def map_point_to_region(
    cx: float,
    cy: float,
    region_polygons: Dict[str, np.ndarray],
    region_masks: Optional[Dict[str, np.ndarray]] = None,
) -> str:
    """Maps a lesion center (cx, cy) to one of the 4 anatomical face regions."""
    ix, iy = int(round(cx)), int(round(cy))
    if region_masks:
        for region_key, mask in region_masks.items():
            h, w = mask.shape[:2]
            if 0 <= iy < h and 0 <= ix < w and mask[iy, ix] > 0:
                return region_key

    pt = (float(cx), float(cy))
    for region_key, poly in region_polygons.items():
        if len(poly) >= 3 and cv2.pointPolygonTest(poly, pt, False) >= 0:
            return region_key

    best_region = "forehead"
    best_dist = float("inf")
    for region_key, poly in region_polygons.items():
        centroid = poly.mean(axis=0)
        dist = float(np.hypot(cx - centroid[0], cy - centroid[1]))
        if dist < best_dist:
            best_dist = dist
            best_region = region_key
    return best_region


def _load_pil_font(size: int) -> Optional[ImageFont.FreeTypeFont]:
    candidates = [
        Path(__file__).resolve().parent.parent.parent / "frontend" / "public" / "fonts" / "DejaVuSans-Bold.ttf",
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
        Path("C:/Windows/Fonts/segoeui.ttf"),
        Path("C:/Windows/Fonts/arialbd.ttf"),
    ]
    for p in candidates:
        if p.exists():
            try:
                return ImageFont.truetype(str(p), size=size)
            except Exception:
                continue
    return None


def _ascii_safe(text: str) -> str:
    return (
        text.replace("ü", "u").replace("Ü", "U")
        .replace("ö", "o").replace("Ö", "O")
        .replace("ş", "s").replace("Ş", "S")
        .replace("ğ", "g").replace("Ğ", "G")
        .replace("ç", "c").replace("Ç", "C")
        .replace("ı", "i").replace("İ", "I")
    )


def draw_ai_detections(
    bgr_img: np.ndarray,
    detections: List[dict],
    region_polygons: Dict[str, np.ndarray],
) -> np.ndarray:
    """
    Renders a clean, non-cluttered medical visualization with subtle anatomical region
    contours, crisp lesion bounding boxes, and collision-avoiding compact labels.
    """
    canvas = bgr_img.copy()
    overlay = canvas.copy()

    # Subtle turquoise anatomical contours
    for poly in region_polygons.values():
        if len(poly) >= 3:
            cv2.polylines(overlay, [poly], isClosed=True, color=(136, 148, 13), thickness=1, lineType=cv2.LINE_AA)
    cv2.addWeighted(overlay, 0.32, canvas, 0.68, 0, canvas)

    # Lesion palette (BGR)
    label_colors_bgr = {
        "Papül": (52, 115, 244),       # Clinical orange-coral
        "Püstül": (60, 52, 235),       # Clinical crimson
        "Komedon": (136, 148, 13),     # Medical teal
        "Nodül": (138, 36, 196),       # Deep violet
        "Akne": (136, 148, 13),
    }

    for det in detections:
        x1, y1, x2, y2 = det["bbox"]
        color = label_colors_bgr.get(det["label"], (136, 148, 13))
        cv2.rectangle(canvas, (x1, y1), (x2, y2), color, 2, lineType=cv2.LINE_AA)

    pil_font_xs = _load_pil_font(10)
    pil_font_md = _load_pil_font(13)

    if pil_font_xs is not None and pil_font_md is not None:
        rgb = cv2.cvtColor(canvas, cv2.COLOR_BGR2RGB)
        pil_img = Image.fromarray(rgb)
        draw = ImageDraw.Draw(pil_img)
        h, w = canvas.shape[:2]

        placed_tags: List[Tuple[int, int, int, int]] = []
        all_boxes: List[Tuple[int, int, int, int]] = [tuple(det["bbox"]) for det in detections]

        def _overlaps(a: Tuple[int, int, int, int], b: Tuple[int, int, int, int]) -> bool:
            return not (a[2] < b[0] or a[0] > b[2] or a[3] < b[1] or a[1] > b[3])

        for idx, det in enumerate(detections):
            x1, y1, x2, y2 = det["bbox"]
            label = det["label"]
            conf = det["confidence"]
            bgr = label_colors_bgr.get(label, (136, 148, 13))
            rgb_col = (bgr[2], bgr[1], bgr[0])
            tag = f"{label} {int(conf * 100)}%"
            bb = draw.textbbox((0, 0), tag, font=pil_font_xs)
            tw, th = bb[2] - bb[0], bb[3] - bb[1]
            pw, ph = tw + 7, th + 4

            # Place tag only where it neither overlaps another tag NOR covers another lesion box
            candidates = [
                (min(max(2, x1), w - pw - 2), max(46, y1 - ph - 2)),
                (min(max(2, x1), w - pw - 2), min(h - ph - 2, y2 + 2)),
                (min(w - pw - 2, x2 + 2), max(46, y1)),
                (max(2, x1 - pw - 2), max(46, y1)),
            ]
            chosen = None
            for tx, ty in candidates:
                rect = (tx, ty, tx + pw, ty + ph)
                if any(_overlaps(rect, prev) for prev in placed_tags):
                    continue
                if any(_overlaps(rect, box) for b_i, box in enumerate(all_boxes) if b_i != idx):
                    continue
                chosen = rect
                break

            if chosen is not None:
                placed_tags.append(chosen)
                draw.rounded_rectangle(list(chosen), radius=3, fill=rgb_col)
                draw.text((chosen[0] + 3, chosen[1] + 1), tag, fill=(255, 255, 255), font=pil_font_xs)

        badge_text = f"dermAI Vision | Tespit: {len(detections)}"
        bb = draw.textbbox((0, 0), badge_text, font=pil_font_md)
        bw, bh = bb[2] - bb[0], bb[3] - bb[1]
        draw.rounded_rectangle([12, 12, 26 + bw, 22 + bh], radius=6, fill=(15, 23, 42), outline=(13, 148, 136), width=2)
        draw.text((19, 16), badge_text, fill=(255, 255, 255), font=pil_font_md)

        return cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)

    # ASCII OpenCV fallback
    badge_text = f"dermAI Vision | Tespit: {len(detections)}"
    (bw, bh), _ = cv2.getTextSize(badge_text, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
    cv2.rectangle(canvas, (12, 12), (28 + bw, 26 + bh), (42, 23, 15), -1)
    cv2.putText(canvas, badge_text, (20, 20 + bh), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
    return canvas
