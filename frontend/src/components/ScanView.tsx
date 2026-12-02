"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  FlipHorizontal2,
  ImagePlus,
  Loader2,
  RefreshCw,
  ScanFace,
  Sparkles,
  Sun,
  Upload,
  X,
} from "lucide-react";
import DisclaimerBanner from "@/components/DisclaimerBanner";

interface ScanViewProps {
  onAnalyze: (file: File) => Promise<void>;
  isAnalyzing: boolean;
  error: string | null;
  apiOnline: boolean | null;
  onOpenApiSettings?: () => void;
}

const ANALYSIS_STAGES = [
  "MediaPipe Face Mesh ile yüz ve 4 anatomik bölge haritalanıyor...",
  "OpenCV CLAHE ile ışık ve lokal kontrast normalize ediliyor...",
  "LAB renk uzayı (a kanalı) ile kızarıklık oranı hesaplanıyor...",
  "YOLOv8 lezyon tespiti ve kişiselleştirilmiş cilt koçu planı hazırlanıyor...",
];

export default function ScanView({
  onAnalyze,
  isAnalyzing,
  error,
  apiOnline,
  onOpenApiSettings,
}: ScanViewProps) {
  const [mode, setMode] = useState<"idle" | "camera" | "preview">("idle");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [stageIndex, setStageIndex] = useState<number>(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (targetFacing: "user" | "environment") => {
      setCameraError(null);
      stopCamera();
      setMode("camera");

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          "Tarayıcınız veya cihazınız canlı kamera erişimini desteklemiyor. Galeriden fotoğraf yükleyebilirsiniz."
        );
        setMode("idle");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: targetFacing,
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch {
        setCameraError(
          "Kamera izni alınamadı veya cihazda kamera bulunamadı. Lütfen kamera iznini onaylayın ya da galeriden fotoğraf seçin."
        );
        setMode("idle");
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    return () => {
      stopCamera();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [stopCamera, previewUrl]);

  useEffect(() => {
    if (!isAnalyzing) {
      setStageIndex(0);
      return;
    }
    const timer = setInterval(() => {
      setStageIndex((prev) => (prev < ANALYSIS_STAGES.length - 1 ? prev + 1 : prev));
    }, 950);
    return () => clearInterval(timer);
  }, [isAnalyzing]);

  const handleFlipCamera = () => {
    const next = facingMode === "user" ? "environment" : "user";
    setFacingMode(next);
    startCamera(next);
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement("canvas");
    const vw = video.videoWidth || 720;
    const vh = video.videoHeight || 960;
    canvas.width = vw;
    canvas.height = vh;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Mirror selfie capture to match preview cleanly
    if (facingMode === "user") {
      ctx.translate(vw, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, vw, vh);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `dermai-scan-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setSelectedFile(file);
        setPreviewUrl(URL.createObjectURL(blob));
        stopCamera();
        setMode("preview");
      },
      "image/jpeg",
      0.92
    );
  };

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    stopCamera();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setCameraError(null);
    setMode("preview");
  };

  const handleReset = () => {
    stopCamera();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setCameraError(null);
    setMode("idle");
  };

  const handleSubmit = async () => {
    if (!selectedFile || isAnalyzing) return;
    await onAnalyze(selectedFile);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-8">
      {/* Hero Medical Header */}
      <section className="relative overflow-hidden rounded-3xl bg-navy-900 p-5 sm:p-7 text-white shadow-clinical-lg">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-tealmed-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-10 h-44 w-44 rounded-full bg-sky-500/10 blur-3xl" />

        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-tealmed-500/30 bg-tealmed-500/15 px-3 py-1 text-xs font-semibold text-tealmed-200">
              <Sparkles className="h-3.5 w-3.5" />
              <span>YOLOv8 + MediaPipe + CLAHE Klinik Ön Analiz</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              dermAI <span className="text-tealmed-400">Akıllı Cilt Tarama</span>
            </h1>
            <p className="max-w-xl text-xs sm:text-sm leading-relaxed text-slate-300">
              Yüzünüzdeki 4 anatomik bölgeyi otomatik haritalayan, LAB kızarıklık oranını ölçen ve
              eğitim amaçlı kişiselleştirilmiş dermokozmetik bakım takvimi üreten yapay zeka cilt koçu.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenApiSettings}
            className="flex shrink-0 items-center gap-2 self-start rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2 text-left backdrop-blur-sm transition hover:bg-white/20 active:scale-95"
            title="API sunucu adresini düzenle"
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                apiOnline === true
                  ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]"
                  : apiOnline === false
                  ? "bg-amber-400"
                  : "bg-slate-400 animate-pulse"
              }`}
            />
            <div className="text-left">
              <p className="text-[10px] uppercase tracking-wider text-slate-300">dermAI API ⚙</p>
              <p className="text-xs font-semibold text-white">
                {apiOnline === true
                  ? "Çevrimiçi"
                  : apiOnline === false
                  ? "Sunucu Ayarla"
                  : "Kontrol Ediliyor..."}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Main Capture / Upload Card */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-clinical">
        {/* MODE: IDLE */}
        {mode === "idle" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {/* Open Live Camera */}
              <button
                type="button"
                onClick={() => startCamera("user")}
                className="group flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-tealmed-600 bg-gradient-to-b from-tealmed-50/70 to-white p-6 text-center transition-all hover:shadow-md active:scale-[0.99]"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-tealmed-600 text-white shadow-md transition-transform group-hover:scale-105">
                  <Camera className="h-7 w-7" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-navy-900">Canlı Kamera ile Tara</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Oval yüz hizalama rehberi ile ideal açıda anlık fotoğraf çekin.
                  </p>
                </div>
              </button>

              {/* Upload From Gallery */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="group flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition-all hover:border-navy-900 hover:bg-white active:scale-[0.99]"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-900 text-white shadow-md transition-transform group-hover:scale-105">
                  <ImagePlus className="h-7 w-7" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-navy-900">Galeriden Fotoğraf Yükle</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    JPEG, PNG veya WEBP formatında net, gün ışığında çekilmiş yüz fotoğrafı seçin.
                  </p>
                </div>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
            />

            {/* Capture Tips */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {[
                {
                  icon: Sun,
                  title: "Homojen & İyi Işık",
                  desc: "Gölge oluşmaması için yüzünüz doğal ışığa dönük olsun.",
                },
                {
                  icon: ScanFace,
                  title: "Tam Karşıdan Hizalama",
                  desc: "Alın, her iki yanak ve çene çerçeve içinde net görünsün.",
                },
                {
                  icon: CheckCircle2,
                  title: "Temiz & Filtresiz",
                  desc: "Doğru kızarıklık ölçümü için güzellik filtresi ve makyaj kullanmayın.",
                },
              ].map((tip) => (
                <div
                  key={tip.title}
                  className="flex items-start gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/80 p-3"
                >
                  <tip.icon className="mt-0.5 h-4 w-4 shrink-0 text-tealmed-600" />
                  <div>
                    <p className="text-xs font-bold text-navy-900">{tip.title}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{tip.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MODE: LIVE CAMERA WITH OVAL FACE GUIDE OVERLAY */}
        {mode === "camera" && (
          <div className="space-y-4">
            <div className="relative mx-auto aspect-[3/4] max-h-[540px] w-full max-w-[420px] overflow-hidden rounded-3xl bg-navy-950 shadow-inner">
              <video
                ref={videoRef}
                playsInline
                autoPlay
                muted
                className={`h-full w-full object-cover ${
                  facingMode === "user" ? "-scale-x-100" : ""
                }`}
              />

              {/* Oval Face Alignment Guide Overlay */}
              <svg
                viewBox="0 0 360 480"
                className="pointer-events-none absolute inset-0 h-full w-full"
                preserveAspectRatio="xMidYMid slice"
              >
                <defs>
                  <mask id="face-oval-mask">
                    <rect width="360" height="480" fill="white" />
                    <ellipse cx="180" cy="222" rx="112" ry="152" fill="black" />
                  </mask>
                </defs>
                {/* Dimmed outer surround */}
                <rect
                  width="360"
                  height="480"
                  fill="rgba(15, 23, 42, 0.56)"
                  mask="url(#face-oval-mask)"
                />
                {/* Medical Turquoise Oval Guide */}
                <ellipse
                  cx="180"
                  cy="222"
                  rx="112"
                  ry="152"
                  fill="none"
                  stroke="#14B8A6"
                  strokeWidth="3"
                  strokeDasharray="10 7"
                />
                {/* Subtle anatomical crosshairs */}
                <line
                  x1="180"
                  y1="76"
                  x2="180"
                  y2="92"
                  stroke="#2DD4BF"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <line
                  x1="180"
                  y1="352"
                  x2="180"
                  y2="368"
                  stroke="#2DD4BF"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <line
                  x1="74"
                  y1="222"
                  x2="90"
                  y2="222"
                  stroke="#2DD4BF"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <line
                  x1="270"
                  y1="222"
                  x2="286"
                  y2="222"
                  stroke="#2DD4BF"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>

              {/* Mandatory Instruction Banner Inside Live Camera */}
              <div className="pointer-events-none absolute inset-x-4 top-4 z-10 flex justify-center">
                <div className="rounded-2xl border border-tealmed-400/40 bg-navy-900/85 px-4 py-2 text-center backdrop-blur-md">
                  <p className="text-xs sm:text-[13px] font-semibold text-white">
                    Yüzünüzü çerçeveye ortalayın ve iyi ışıkta çekin
                  </p>
                </div>
              </div>

              {/* Camera Controls */}
              <div className="absolute inset-x-0 bottom-5 z-10 flex items-center justify-center gap-6">
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md hover:bg-white/25 transition"
                  title="Kamerayı Kapat"
                  aria-label="Kamerayı kapat"
                >
                  <X className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-tealmed-500 text-white shadow-lg transition active:scale-90 hover:bg-tealmed-400"
                  title="Fotoğraf Çek"
                  aria-label="Fotoğraf çek"
                >
                  <Camera className="h-7 w-7" />
                </button>

                <button
                  type="button"
                  onClick={handleFlipCamera}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md hover:bg-white/25 transition"
                  title="Kamerayı Çevir"
                  aria-label="Ön ve arka kamerayı değiştir"
                >
                  <FlipHorizontal2 className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODE: PREVIEW & SUBMIT */}
        {mode === "preview" && previewUrl && (
          <div className="space-y-5">
            <div className="relative mx-auto aspect-[4/4.3] max-h-[440px] w-full max-w-[380px] overflow-hidden rounded-2xl border border-slate-200 bg-navy-950 shadow-sm">
              <img
                src={previewUrl}
                alt="Seçilen yüz fotoğrafı"
                className="h-full w-full object-cover"
              />
              {isAnalyzing && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-navy-900/80 p-6 text-center text-white backdrop-blur-sm">
                  <Loader2 className="h-10 w-10 animate-spin text-tealmed-400" />
                  <p className="text-sm font-bold">dermAI Görüntüyü Analiz Ediyor...</p>
                  <p className="text-xs leading-relaxed text-tealmed-100">
                    {ANALYSIS_STAGES[stageIndex]}
                  </p>
                  <div className="mt-1 h-1.5 w-48 overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full bg-tealmed-400 transition-all duration-500"
                      style={{ width: `${((stageIndex + 1) / ANALYSIS_STAGES.length) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={handleSubmit}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-tealmed-600 px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-tealmed-700 disabled:opacity-60 active:scale-[0.99]"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Analiz Ediliyor...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>dermAI Analizini Başlat</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => startCamera(facingMode)}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-navy-900 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Yeniden Çek</span>
              </button>

              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                <span>Başka Fotoğraf</span>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
            />
          </div>
        )}

        {/* Errors */}
        {(cameraError || error) && (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-800">
            <p className="font-semibold">İşlem Tamamlanamadı</p>
            <p className="mt-0.5 text-rose-700">{cameraError || error}</p>
          </div>
        )}
      </section>

      {/* Mandatory Legal & Educational Disclaimer */}
      <DisclaimerBanner />
    </div>
  );
}

