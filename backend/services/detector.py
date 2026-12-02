from pathlib import Path
from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np

from schemas import IGAScore
from services.image_processing import REGION_LABELS_TR, map_point_to_region

try:
    from ultralytics import YOLO
except Exception:
    YOLO = None

CLASS_NAME_MAP_TR: Dict[str, str] = {
    "papule": "Papül",
    "papules": "Papül",
    "pustule": "Püstül",
    "pustules": "Püstül",
    "comedone": "Komedon",
    "comedones": "Komedon",
    "whitehead": "Komedon",
    "blackhead": "Komedon",
    "nodule": "Nodül",
    "nodules": "Nodül",
    "cyst": "Nodül",
    "acne": "Akne",
}


def _nms_boxes(
    candidates: List[Tuple[float, int, int, int, int, str]],
    iou_thresh: float = 0.22,
) -> List[Tuple[float, int, int, int, int, str]]:
    """Standard Non-Maximum Suppression to prevent overlapping lesion boxes."""
    if not candidates:
        return []
    ordered = sorted(candidates, key=lambda c: c[0], reverse=True)
    kept: List[Tuple[float, int, int, int, int, str]] = []

    for cand in ordered:
        _, x1, y1, x2, y2, _ = cand
        area_a = max(1, (x2 - x1) * (y2 - y1))
        overlap = False
        for k in kept:
            _, kx1, ky1, kx2, ky2, _ = k
            ix1, iy1 = max(x1, kx1), max(y1, ky1)
            ix2, iy2 = min(x2, kx2), min(y2, ky2)
            if ix2 > ix1 and iy2 > iy1:
                inter = (ix2 - ix1) * (iy2 - iy1)
                area_b = max(1, (kx2 - kx1) * (ky2 - ky1))
                iou = inter / float(area_a + area_b - inter)
                contain = inter / float(min(area_a, area_b))
                if iou > iou_thresh or contain > 0.48:
                    overlap = True
                    break
        if not overlap:
            kept.append(cand)
    return kept


def _hessian_blobness_ratio(field: np.ndarray, py: int, px: int, sigma: float = 2.5) -> Tuple[float, float]:
    """
    Computes 2x2 Hessian eigenvalues at (py, px) on a smoothed patch to distinguish
    isotropic round acne bumps/spots (high ratio, >=0.30) from linear edges, hairs,
    wrinkles, and shadow grooves (low ratio, ~0.0-0.20).
    Returns (isotropy_ratio, trace_sign_consistency).
    """
    h, w = field.shape[:2]
    r = max(10, int(sigma * 4))
    y1, y2 = max(0, py - r), min(h, py + r + 1)
    x1, x2 = max(0, px - r), min(w, px + r + 1)
    patch = cv2.GaussianBlur(field[y1:y2, x1:x2], (0, 0), sigmaX=sigma)
    cy, cx = py - y1, px - x1
    if cy < 1 or cy >= patch.shape[0] - 1 or cx < 1 or cx >= patch.shape[1] - 1:
        return 0.0, 0.0

    ixx = float(patch[cy, cx + 1] - 2.0 * patch[cy, cx] + patch[cy, cx - 1])
    iyy = float(patch[cy + 1, cx] - 2.0 * patch[cy, cx] + patch[cy - 1, cx])
    ixy = float(
        (patch[cy + 1, cx + 1] - patch[cy + 1, cx - 1] - patch[cy - 1, cx + 1] + patch[cy - 1, cx - 1]) * 0.25
    )

    tr = ixx + iyy
    det = ixx * iyy - ixy * ixy
    disc = max(0.0, (ixx - iyy) ** 2 + 4.0 * ixy * ixy)
    root = float(np.sqrt(disc))
    lam1 = 0.5 * (tr + root)
    lam2 = 0.5 * (tr - root)

    # Both eigenvalues must share the same sign for a genuine round pit/dome (not a saddle/ridge!)
    if lam1 * lam2 <= 0:
        return 0.0, det
    ratio = min(abs(lam1), abs(lam2)) / max(abs(lam1), abs(lam2), 1e-6)
    return float(ratio), float(tr)


class DermAIDetector:
    """
    Loads custom YOLOv8 acne model from `models/best.pt`.
    If `models/best.pt` is not yet placed, runs an illumination-invariant, dual-cue
    dermatological detector (adaptive LAB erythema + Hessian isotropic 3D bump cue
    on CLAHE luminance) that performs accurately across studio lighting AND dim,
    hazy, or backlit indoor webcams/phone cameras.
    """

    def __init__(self, model_path: Optional[str] = None) -> None:
        base_dir = Path(__file__).resolve().parent.parent
        self.best_model_path = Path(model_path) if model_path else (base_dir / "models" / "best.pt")
        self.ensemble_model_path = base_dir / "models" / "best_ensemble.pt"
        self.fallback_yolo_path = base_dir / "models" / "yolov8n.pt"
        self.model = None
        self.ensemble_model = None
        self.model_mode = "cv_demo_fallback"
        self._load_model()

    def _load_model(self) -> None:
        if YOLO is None:
            self.model_mode = "cv_demo_fallback"
            return

        if self.best_model_path.exists():
            try:
                self.model = YOLO(str(self.best_model_path))
                self.model_mode = "custom_yolov8"
                if self.ensemble_model_path.exists():
                    try:
                        self.ensemble_model = YOLO(str(self.ensemble_model_path))
                    except Exception as exc:
                        print(f"[dermAI] Warning: Failed to load ensemble model: {exc}")
                return
            except Exception as exc:
                print(f"[dermAI] Warning: Failed to load {self.best_model_path}: {exc}")

        if self.fallback_yolo_path.exists():
            try:
                self.model = YOLO(str(self.fallback_yolo_path))
                self.model_mode = "yolov8n_fallback"
                return
            except Exception as exc:
                print(f"[dermAI] Warning: Failed to load {self.fallback_yolo_path}: {exc}")

        self.model = None
        self.model_mode = "cv_demo_fallback"

    def _classify_box_subtype(
        self,
        raw_name: str,
        x1: int,
        y1: int,
        x2: int,
        y2: int,
        a_ch: np.ndarray,
        l_ch: np.ndarray,
        healthy_a: float,
    ) -> str:
        """
        If the YOLOv8 weights output fine-grained classes (papule/pustule/comedone/nodule),
        preserve them directly. If the weights output generic `acne`, derive clinical
        sub-type from the lesion's in-box LAB erythema & luminance profile.
        """
        mapped = CLASS_NAME_MAP_TR.get(raw_name.lower(), "Akne")
        if mapped != "Akne":
            return mapped

        roi_a = a_ch[y1:y2, x1:x2]
        roi_l = l_ch[y1:y2, x1:x2]
        if roi_a.size < 9:
            return "Papül"

        peak_a = float(np.percentile(roi_a, 85))
        delta_a = peak_a - healthy_a
        bw, bh = max(1, x2 - x1), max(1, y2 - y1)
        size = max(bw, bh)
        bright_core = (float(np.percentile(roi_l, 96)) - float(np.median(roi_l))) >= 14.0

        if size >= 34 and delta_a >= 14.0 and not bright_core:
            return "Nodül"
        if (bright_core and delta_a >= 8.5) or delta_a >= 12.5:
            return "Püstül"
        if delta_a >= 4.2:
            return "Papül"
        return "Komedon"

    def _detect_with_custom_yolo(
        self,
        cropped_bgr: np.ndarray,
        clahe_bgr: np.ndarray,
        skin_mask: np.ndarray,
        region_polygons: Dict[str, np.ndarray],
        region_masks: Dict[str, np.ndarray],
        conf_threshold: float = 0.22,
    ) -> List[dict]:
        """
        Runs trained YOLOv8 acne model (`models/best.pt`) with multi-view (original + CLAHE)
        inference and optional companion ensemble (`models/best_ensemble.pt`) for low-light/
        diverse-skin robustness, filtered strictly through the MediaPipe facial skin mask
        so eyes, eyebrows, lips, nostrils, ears, and background are never boxed.
        """
        h, w = cropped_bgr.shape[:2]
        lab = cv2.cvtColor(cropped_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
        l_ch, a_ch = lab[:, :, 0], lab[:, :, 1]
        skin_bool = skin_mask > 0
        healthy_a = float(np.percentile(a_ch[skin_bool], 25)) if np.count_nonzero(skin_bool) > 100 else 135.0

        # Slightly dilate skin_mask by 4px so genuine lesions right on cheek margins aren't clipped
        # while eyes, eyebrows, lips, nostrils, ears, and background remain excluded.
        k_tol = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
        allow_mask = cv2.dilate(skin_mask, k_tol, iterations=1) if np.count_nonzero(skin_bool) > 200 else None

        raw_candidates: List[Tuple[float, int, int, int, int, str]] = []

        # Collect predictions from primary YOLOv8 (`best.pt`) + optional companion YOLOv8 (`best_ensemble.pt`)
        # across both original and CLAHE-normalized images for illumination robustness
        runs = [
            (self.model, cropped_bgr, conf_threshold),
            (self.model, clahe_bgr, conf_threshold + 0.04),
        ]
        if self.ensemble_model is not None:
            runs.append((self.ensemble_model, cropped_bgr, conf_threshold))
            runs.append((self.ensemble_model, clahe_bgr, conf_threshold + 0.05))

        for mdl, img_in, c_th in runs:
            results = mdl.predict(source=img_in, conf=c_th, iou=0.45, imgsz=640, verbose=False)
            if not results:
                continue
            r = results[0]
            names = getattr(r, "names", {}) or {}
            boxes = getattr(r, "boxes", None)
            if boxes is None:
                continue

            for box in boxes:
                xyxy = box.xyxy[0].cpu().numpy().astype(int).tolist()
                x1 = max(0, xyxy[0])
                y1 = max(0, xyxy[1])
                x2 = min(w - 1, xyxy[2])
                y2 = min(h - 1, xyxy[3])
                if (x2 - x1) < 5 or (y2 - y1) < 5:
                    continue
                # Reject abnormally giant boxes (>22% of face width/height)
                if (x2 - x1) > int(w * 0.22) or (y2 - y1) > int(h * 0.22):
                    continue

                cx, cy = int((x1 + x2) / 2), int((y1 + y2) / 2)
                # Strict MediaPipe anatomical filter: center must be inside valid facial skin (not eyes/lips/nose/ear/bg)
                if allow_mask is not None:
                    if allow_mask[cy, cx] == 0:
                        continue
                    roi_allow = allow_mask[y1:y2, x1:x2]
                    if roi_allow.size == 0 or float(np.mean(roi_allow > 0)) < 0.45:
                        continue

                conf = round(float(box.conf[0].cpu().numpy()), 2)
                cls_id = int(box.cls[0].cpu().numpy())
                raw_name = str(names.get(cls_id, "acne"))
                label_tr = self._classify_box_subtype(raw_name, x1, y1, x2, y2, a_ch, l_ch, healthy_a)
                raw_candidates.append((conf, x1, y1, x2, y2, label_tr))

        # Deduplicate multi-view & ensemble predictions cleanly via NMS
        kept = _nms_boxes(raw_candidates, iou_thresh=0.30)[:45]

        detections: List[dict] = []
        for idx, (conf, x1, y1, x2, y2, label_tr) in enumerate(kept):
            cx, cy = (x1 + x2) / 2.0, (y1 + y2) / 2.0
            region = map_point_to_region(cx, cy, region_polygons, region_masks)
            detections.append(
                {
                    "id": idx + 1,
                    "label": label_tr,
                    "confidence": conf,
                    "bbox": [x1, y1, x2, y2],
                    "region": region,
                    "region_label_tr": REGION_LABELS_TR[region],
                }
            )
        return detections

    def _detect_with_cv_fallback(
        self,
        cropped_bgr: np.ndarray,
        clahe_bgr: np.ndarray,
        skin_mask: np.ndarray,
        region_polygons: Dict[str, np.ndarray],
        region_masks: Dict[str, np.ndarray],
    ) -> List[dict]:
        """
        Illumination-Invariant Dual-Cue Acne Detector:
          - Automatically detects low-contrast / dim / hazy backlit lighting via facial skin
            LAB `a` dynamic range (`a_spread`) and applies adaptive chroma gain restoration
            (untouched on well-lit studio photos where `a_spread >= 11`).
          - Cue 1 (Erythema): Shadow-invariant normalized LAB `a` multi-scale peaks calibrated
            against the patient's healthy 25th-percentile skin baseline.
          - Cue 2 (3D Bump / Closed Comedone / Low-Light Texture): CLAHE luminance multi-scale
            isotropic blob detector filtered by 2x2 Hessian blobness so raised bumps and papules
            are accurately detected even under dim, washed-out, or cool backlit indoor cameras
            without triggering on shadows, hair, or linear creases.
        """
        h, w = cropped_bgr.shape[:2]
        if np.count_nonzero(skin_mask) < 400:
            return []

        lab = cv2.cvtColor(cropped_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
        l_ch, a_ch, _ = lab[:, :, 0], lab[:, :, 1], lab[:, :, 2]

        lab_clahe = cv2.cvtColor(clahe_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
        l_clahe = lab_clahe[:, :, 0]

        bgr_f = cropped_bgr.astype(np.float32)
        g_rgb, r_rgb = bgr_f[:, :, 1], bgr_f[:, :, 2]
        rg_diff = np.clip((r_rgb - g_rgb) * 0.14, 0.0, 22.0)

        skin_bool = skin_mask > 0
        healthy_a = float(np.percentile(a_ch[skin_bool], 25))
        p95_a = float(np.percentile(a_ch[skin_bool], 95))
        a_spread = max(1.0, p95_a - healthy_a)
        healthy_l = float(np.percentile(l_ch[skin_bool], 55))
        healthy_lc = float(np.percentile(l_clahe[skin_bool], 55))

        # Automatic illumination chroma restoration:
        #   - Well-lit photos (a_spread >= 11.0): chroma_gain = 1.0 (zero change)
        #   - Hazy / dim / cool backlit webcams (a_spread ~ 3-7): restores compressed redness up to 2.6x
        chroma_gain = float(np.clip(11.0 / max(a_spread, 3.6), 1.0, 2.6))
        is_low_light_or_hazy = (a_spread < 7.5) or (healthy_l < 132.0)

        # Normalized LAB `a` restored to consistent clinical dynamic range
        a_norm = healthy_a + (a_ch - healthy_a) * chroma_gain
        erythema = a_norm + (rg_diff * (1.0 if chroma_gain <= 1.2 else 1.25))
        healthy_ery = float(np.percentile(erythema[skin_bool], 25))

        # Fill non-skin with healthy baseline so mask borders never create fake DoG peaks
        ery_clean = np.where(skin_bool, erythema, healthy_ery)
        a_norm_clean = np.where(skin_bool, a_norm, healthy_a)
        l_clean = np.where(skin_bool, l_ch, healthy_l)
        lc_clean = np.where(skin_bool, l_clahe, healthy_lc)

        # Safe eroded masks
        k_safe = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
        safe_skin = cv2.erode(skin_mask, k_safe, iterations=1) > 0
        if np.count_nonzero(safe_skin) < 200:
            safe_skin = skin_bool

        k_inner = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))
        deep_skin = cv2.erode(skin_mask, k_inner, iterations=1) > 0
        if np.count_nonzero(deep_skin) < 200:
            deep_skin = safe_skin

        # Local and wide baselines
        local_bg_l = cv2.GaussianBlur(l_clean, (0, 0), sigmaX=16)
        local_bg_a = cv2.GaussianBlur(a_norm_clean, (0, 0), sigmaX=16)
        wide_bg_a = cv2.GaussianBlur(a_norm_clean, (0, 0), sigmaX=34)
        global_excess_a = np.clip(a_norm_clean - healthy_a, 0.0, 42.0)

        raw_candidates: List[Tuple[float, int, int, int, int, str]] = []

        # =========================================================================
        # CUE 1: Illumination-Normalized Multi-Scale Erythema Peak Detection
        # =========================================================================
        scales = [
            (2.0, 6.5, 9),    # small spots (comedones / small papules)
            (4.0, 12.5, 16),  # medium inflammatory papules / pustules
            (7.0, 22.0, 24),  # larger pustules / nodules
        ]

        for sig_in, sig_out, box_rad in scales:
            dog = cv2.GaussianBlur(ery_clean, (0, 0), sigmaX=sig_in) - cv2.GaussianBlur(ery_clean, (0, 0), sigmaX=sig_out)
            boosted = dog + 0.18 * cv2.GaussianBlur(global_excess_a, (0, 0), sigmaX=sig_in)
            response = np.where(safe_skin & (dog > 0.75), boosted, 0.0)

            pos_vals = dog[safe_skin & (dog > 0)]
            if pos_vals.size < 30:
                continue

            k_size = max(7, int(box_rad * 1.2) | 1)
            dilated = cv2.dilate(response, np.ones((k_size, k_size), np.uint8))
            is_peak = (response == dilated) & (response > 0)

            std_dog = float(np.std(pos_vals))
            med_dog = float(np.median(pos_vals))
            dog_thresh = max(1.8 if is_low_light_or_hazy else 2.0, med_dog + 1.50 * std_dog)

            peak_ys, peak_xs = np.where(
                is_peak & ((dog >= dog_thresh) | ((dog >= 1.4) & (global_excess_a >= 8.5)))
            )

            for py, px in zip(peak_ys, peak_xs):
                x1 = max(0, int(px - box_rad))
                y1 = max(0, int(py - box_rad))
                x2 = min(w - 1, int(px + box_rad))
                y2 = min(h - 1, int(py + box_rad))

                roi_skin = skin_mask[y1:y2, x1:x2]
                if roi_skin.size == 0 or float(np.mean(roi_skin > 0)) < 0.84:
                    continue

                inner_r = max(2, box_rad // 3)
                patch_a = a_norm[max(0, py - inner_r):min(h, py + inner_r + 1),
                                 max(0, px - inner_r):min(w, px + inner_r + 1)]
                patch_l = l_ch[max(0, py - inner_r):min(h, py + inner_r + 1),
                               max(0, px - inner_r):min(w, px + inner_r + 1)]

                peak_a = float(np.percentile(patch_a, 80))
                center_l = float(np.mean(patch_l))
                max_center_l = float(np.max(patch_l))

                local_delta_a = peak_a - float(local_bg_a[py, px])
                wide_delta_a = peak_a - float(wide_bg_a[py, px])
                global_delta_a = peak_a - healthy_a
                delta_l = center_l - float(local_bg_l[py, px])

                # When chroma_gain amplifies hazy lighting, require slightly stronger local peak sharpness
                # so smooth chin/cheek shading doesn't trigger false boxes while real bumps remain locked
                min_local_req = 1.7 + 0.55 * max(0.0, chroma_gain - 1.0)
                min_wide_req = 2.4 + 0.65 * max(0.0, chroma_gain - 1.0)
                if local_delta_a < min_local_req and wide_delta_a < min_wide_req:
                    continue
                if global_delta_a < 3.4:
                    continue
                if delta_l < -16.0 and global_delta_a < 8.5:
                    continue
                if center_l < (healthy_l - 48.0) and global_delta_a < 11.0:
                    continue

                effective_local = max(local_delta_a, wide_delta_a)
                infl_score = (0.58 * global_delta_a) + (0.42 * effective_local * 1.85) + (
                    min(5.0, max(0.0, -delta_l * 0.18)) if global_delta_a >= 10.0 else 0.0
                )

                has_bright_core = (max_center_l - center_l) >= 12.0 and global_delta_a >= 10.5 and effective_local >= 3.2

                if box_rad >= 18 and global_delta_a >= 16.5 and delta_l < -10.0 and not has_bright_core:
                    label = "Nodül"
                elif has_bright_core or (global_delta_a >= 14.5 and effective_local >= 4.2 and box_rad >= 14):
                    label = "Püstül"
                elif global_delta_a >= 5.2 and effective_local >= 2.0:
                    label = "Papül"
                else:
                    label = "Komedon"

                norm_infl = max(0.0, infl_score - 3.0)
                conf_raw = 0.62 + 0.35 * (1.0 - float(np.exp(-norm_infl / 14.5))) + (0.02 if has_bright_core else 0.0)
                conf = round(float(np.clip(conf_raw, 0.62, 0.96)), 2)

                ref_a = min(float(local_bg_a[py, px]), healthy_a + global_delta_a * 0.45)
                sub_a = a_norm[y1:y2, x1:x2] - ref_a
                hot_ys, hot_xs = np.where(sub_a >= max(1.5, (peak_a - ref_a) * 0.40))
                if hot_xs.size >= 6:
                    pad = 5
                    tx1 = max(0, x1 + int(hot_xs.min()) - pad)
                    ty1 = max(0, y1 + int(hot_ys.min()) - pad)
                    tx2 = min(w - 1, x1 + int(hot_xs.max()) + pad)
                    ty2 = min(h - 1, y1 + int(hot_ys.max()) + pad)
                    bw_t, bh_t = max(1, tx2 - tx1), max(1, ty2 - ty1)
                    aspect = bw_t / float(bh_t)
                    if 0.35 <= aspect <= 2.75 and bw_t <= int(w * 0.14) and bh_t <= int(h * 0.14):
                        x1, y1, x2, y2 = tx1, ty1, tx2, ty2

                raw_candidates.append((conf, x1, y1, x2, y2, label))

        # =========================================================================
        # CUE 2: Hessian-Filtered 3D Bump / Closed-Comedone Cue (for Dim/Hazy Lighting)
        # Activates when lighting compresses redness (backlit/cool/dim webcams) OR
        # catches prominent raised skin-colored bumps & post-acne spots inside smooth skin.
        # =========================================================================
        if is_low_light_or_hazy or len(raw_candidates) < 6:
            # Dark-spot / bump-shadow DoG on CLAHE luminance (positive = compact darker spot/bump)
            bump_scales = [
                (2.4, 7.2, 11),   # compact papules / comedones
                (4.2, 13.0, 16),  # larger raised bumps
            ]
            # Also detect bright raised whitehead peaks (positive = bright dome on dim skin)
            for sig_in, sig_out, box_rad in bump_scales:
                dog_dark = cv2.GaussianBlur(lc_clean, (0, 0), sigmaX=sig_out) - cv2.GaussianBlur(lc_clean, (0, 0), sigmaX=sig_in)
                dog_bright = -dog_dark

                for polarity, field, sign_expected in [
                    ("dark", dog_dark, 1.0),
                    ("bright", dog_bright, -1.0),
                ]:
                    resp = np.where(deep_skin & (field > 0), field, 0.0)
                    pos = resp[deep_skin & (resp > 0)]
                    if pos.size < 40:
                        continue

                    k_sz = max(9, int(box_rad * 1.4) | 1)
                    dil = cv2.dilate(resp, np.ones((k_sz, k_sz), np.uint8))
                    is_pk = (resp == dil) & (resp > 0)

                    med_p = float(np.median(pos))
                    std_p = float(np.std(pos))
                    # Stricter threshold for bright bumps so random specular highlights don't trigger
                    mult = 2.45 if polarity == "dark" else 3.10
                    min_abs = 4.2 if polarity == "dark" else 5.2
                    th = max(min_abs, med_p + mult * std_p)

                    pys, pxs = np.where(is_pk & (resp >= th))
                    for py, px in zip(pys, pxs):
                        x1 = max(0, int(px - box_rad))
                        y1 = max(0, int(py - box_rad))
                        x2 = min(w - 1, int(px + box_rad))
                        y2 = min(h - 1, int(py + box_rad))

                        # Require >= 92% skin interior purity (rejects hairline/jawline/ear/nose edges)
                        roi_skin = skin_mask[y1:y2, x1:x2]
                        if roi_skin.size == 0 or float(np.mean(roi_skin > 0)) < 0.92:
                            continue

                        # Hessian blobness check on CLAHE L: reject linear edges, hairs, creases!
                        iso_ratio, tr = _hessian_blobness_ratio(lc_clean, py, px, sigma=max(2.0, sig_in * 0.95))
                        if iso_ratio < 0.30 or (tr * sign_expected) <= 0:
                            continue

                        # Check local redness & bump strength
                        inner_r = max(2, box_rad // 3)
                        patch_a = a_norm[max(0, py - inner_r):min(h, py + inner_r + 1),
                                         max(0, px - inner_r):min(w, px + inner_r + 1)]
                        peak_a = float(np.percentile(patch_a, 80))
                        g_da = peak_a - healthy_a
                        l_da = peak_a - float(local_bg_a[py, px])
                        bump_val = float(resp[py, px])
                        z_bump = (bump_val - med_p) / max(std_p, 1.0)

                        # Require either supporting redness OR strong isotropic 3D bump signature
                        if g_da < 1.5 and l_da < 0.8 and z_bump < 3.4:
                            continue

                        # Classify cleanly: redder/stronger bumps -> Papül, milder raised/closed -> Komedon
                        if g_da >= 5.5 or (g_da >= 3.2 and z_bump >= 3.3):
                            label = "Papül"
                        else:
                            label = "Komedon"

                        bump_score = (z_bump * 2.2) + max(0.0, g_da * 0.75)
                        conf_raw = 0.62 + 0.28 * (1.0 - float(np.exp(-max(0.0, bump_score - 3.5) / 10.0)))
                        conf = round(float(np.clip(conf_raw, 0.62, 0.89)), 2)

                        raw_candidates.append((conf, x1, y1, x2, y2, label))

        # Apply NMS and keep up to 36 strongest lesions
        kept = _nms_boxes(raw_candidates, iou_thresh=0.20)[:36]

        detections: List[dict] = []
        for idx, (conf, x1, y1, x2, y2, label) in enumerate(kept):
            cx, cy = (x1 + x2) / 2.0, (y1 + y2) / 2.0
            region = map_point_to_region(cx, cy, region_polygons, region_masks)
            detections.append(
                {
                    "id": idx + 1,
                    "label": label,
                    "confidence": conf,
                    "bbox": [x1, y1, x2, y2],
                    "region": region,
                    "region_label_tr": REGION_LABELS_TR[region],
                }
            )
        return detections

    def detect(
        self,
        cropped_bgr: np.ndarray,
        clahe_bgr: np.ndarray,
        skin_mask: np.ndarray,
        region_polygons: Dict[str, np.ndarray],
        region_masks: Dict[str, np.ndarray],
    ) -> Tuple[List[dict], str]:
        if self.model is not None and self.model_mode == "custom_yolov8":
            dets = self._detect_with_custom_yolo(cropped_bgr, clahe_bgr, skin_mask, region_polygons, region_masks)
            return dets, "custom_yolov8"

        if self.model is not None and self.model_mode == "yolov8n_fallback":
            try:
                _ = self.model.predict(source=clahe_bgr, conf=0.5, verbose=False)
            except Exception:
                pass
            dets = self._detect_with_cv_fallback(cropped_bgr, clahe_bgr, skin_mask, region_polygons, region_masks)
            return dets, "yolov8n_fallback"

        dets = self._detect_with_cv_fallback(cropped_bgr, clahe_bgr, skin_mask, region_polygons, region_masks)
        return dets, "cv_demo_fallback"


def calculate_iga_score(total_lesions: int, redness_pct: float, detections: List[dict]) -> IGAScore:
    """
    Computes an educational clinical IGA (Investigator's Global Assessment) Severity Score:
      - Grade 1: Hafif (Mild)
      - Grade 2: Orta (Moderate)
      - Grade 3: Şiddetli (Severe)
    """
    nodule_count = sum(1 for d in detections if d.get("label") == "Nodül")
    pustule_count = sum(1 for d in detections if d.get("label") == "Püstül")

    if total_lesions >= 20 or nodule_count >= 3 or (total_lesions >= 14 and redness_pct >= 38.0):
        return IGAScore(
            grade=3,
            label="Grade 3: Şiddetli",
            severity_key="severe",
            description=(
                "Yaygın lezyon yoğunluğu ve/veya belirgin kızarıklık profili gözlemlendi. "
                "Nazik bariyer odaklı bakımın yanı sıra bir dermatoloji uzmanından bireysel değerlendirme almanız önerilir."
            ),
        )
    if total_lesions >= 8 or pustule_count >= 4 or (total_lesions >= 6 and redness_pct >= 30.0):
        return IGAScore(
            grade=2,
            label="Grade 2: Orta",
            severity_key="moderate",
            description=(
                "Birden fazla yüz bölgesinde orta düzeyde komedon/papül yoğunluğu tespit edildi. "
                "Düzenli, tahriş etmeyen ve güneş korumalı bir dermokozmetik rutin cilt dengesini destekleyebilir."
            ),
        )

    if total_lesions == 0:
        desc = (
            "Belirgin aktif akne lezyonu tespit edilmedi. Mevcut cilt dengesini ve bariyer sağlığını "
            "korumak için nazik temizleme, nemlendirme ve günlük SPF 50+ rutini önerilir."
        )
    else:
        desc = (
            "Sınırlı sayıda yüzeysel lezyon profili gözlemlendi. Gözenek dengesi ve nazik bariyer bakımı "
            "ile cilt görünümünün desteklenmesi hedeflenir."
        )

    return IGAScore(
        grade=1,
        label="Grade 1: Hafif",
        severity_key="mild",
        description=desc,
    )
