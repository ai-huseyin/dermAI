export const DISCLAIMER_TR =
  "Bu uygulama yalnızca eğitim ve farkındalık amaçlı geliştirilmiştir; tıbbi teşhis, tedavi veya reçete yerine geçmez. Kesin tanı için dermatoloji uzmanına başvurunuz.";

export interface LesionDetection {
  id: number;
  label: string;
  confidence: number;
  bbox: [number, number, number, number];
  region: "forehead" | "right_cheek" | "left_cheek" | "chin";
  region_label_tr: string;
}

export interface RegionalDistribution {
  forehead: number;
  right_cheek: number;
  left_cheek: number;
  chin: number;
}

export interface IGAScore {
  grade: 1 | 2 | 3;
  label: string;
  severity_key: "mild" | "moderate" | "severe";
  description: string;
}

export interface MonthlyGoal {
  month: number;
  month_label: string;
  title: string;
  focus: string;
  expected_outcome: string;
  progress_percent: number;
}

export interface EstimatedTimeline {
  duration_label: string;
  cycle_note: string;
  monthly_goals: MonthlyGoal[];
}

export interface RoutineStep {
  step_number: number;
  title: string;
  active_ingredient: string;
  ingredient_benefit: string;
  duration_seconds: number;
  duration_label: string;
  instructions: string;
}

export interface RegionalTip {
  region_key: string;
  region_name_tr: string;
  lesion_count: number;
  summary: string;
  tips: string[];
}

export interface AnalyzeResponse {
  brand: string;
  analysis_id: string;
  model_mode: "custom_yolov8" | "yolov8n_fallback" | "cv_demo_fallback" | string;
  face_detected: boolean;
  face_detection_method: string;
  original_cropped: string;
  clahe_preprocessed: string;
  ai_detected_boxes: string;
  total_lesions: number;
  redness_percentage: number;
  redness_level: string;
  iga_score: IGAScore;
  regional_distribution: RegionalDistribution;
  regional_percentages: Record<string, number>;
  dominant_region: string;
  dominant_region_tr: string;
  detections: LesionDetection[];
  estimated_timeline: EstimatedTimeline;
  am_routine: RoutineStep[];
  pm_routine: RoutineStep[];
  regional_tips: RegionalTip;
  disclaimer: string;
  processing_time_ms: number;
  note?: string | null;
}

export interface HealthResponse {
  status: string;
  brand: string;
  model_mode: string;
  best_pt_loaded: boolean;
}

