"use client";

import { useCallback, useRef, useState } from "react";
import { Layers, MoveHorizontal } from "lucide-react";

export type LayerKey = "original" | "clahe" | "ai";

interface BeforeAfterSliderProps {
  originalImg: string;
  claheImg: string;
  aiImg: string;
}

const LAYER_META: Record<LayerKey, { label: string; short: string; badgeClass: string }> = {
  original: {
    label: "Orijinal Yüz",
    short: "Orijinal",
    badgeClass: "bg-navy-900/85 text-white",
  },
  clahe: {
    label: "CLAHE Ön İşleme",
    short: "CLAHE",
    badgeClass: "bg-sky-900/85 text-sky-100",
  },
  ai: {
    label: "Yapay Zeka Tespiti",
    short: "AI Tespit",
    badgeClass: "bg-tealmed-700/90 text-white",
  },
};

const PRESETS: { id: string; label: string; left: LayerKey; right: LayerKey }[] = [
  { id: "orig-ai", label: "Orijinal ↔ AI Tespit", left: "original", right: "ai" },
  { id: "orig-clahe", label: "Orijinal ↔ CLAHE", left: "original", right: "clahe" },
  { id: "clahe-ai", label: "CLAHE ↔ AI Tespit", left: "clahe", right: "ai" },
];

export default function BeforeAfterSlider({
  originalImg,
  claheImg,
  aiImg,
}: BeforeAfterSliderProps) {
  const [leftLayer, setLeftLayer] = useState<LayerKey>("original");
  const [rightLayer, setRightLayer] = useState<LayerKey>("ai");
  const [position, setPosition] = useState<number>(52);
  const [dragging, setDragging] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const imageMap: Record<LayerKey, string> = {
    original: originalImg,
    clahe: claheImg,
    ai: aiImg,
  };

  const updateFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    setPosition(Math.min(98, Math.max(2, pct)));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  return (
    <section className="rounded-3xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-clinical">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-tealmed-50 text-tealmed-600">
              <Layers className="h-4 w-4" />
            </span>
            <h3 className="text-base font-bold text-navy-900">
              Etkileşimli Katman Karşılaştırıcı
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Kaydırıcıyı sürükleyerek Orijinal Yüz, CLAHE Ön İşleme ve Yapay Zeka Tespit katmanlarını karşılaştırın.
          </p>
        </div>

        {/* Quick comparison presets */}
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => {
            const active = leftLayer === p.left && rightLayer === p.right;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setLeftLayer(p.left);
                  setRightLayer(p.right);
                }}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? "bg-navy-900 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive split viewport */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative mx-auto aspect-[4/4.3] max-h-[480px] w-full max-w-[440px] cursor-ew-resize select-none overflow-hidden rounded-2xl border border-slate-200 bg-navy-950 touch-none"
      >
        {/* Base (Right) Image */}
        <img
          src={imageMap[rightLayer]}
          alt={LAYER_META[rightLayer].label}
          draggable={false}
          className="h-full w-full object-cover"
        />

        {/* Clipped (Left) Image */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          <img
            src={imageMap[leftLayer]}
            alt={LAYER_META[leftLayer].label}
            draggable={false}
            className="h-full w-full object-cover"
          />
        </div>

        {/* Vertical divider line & handle */}
        <div
          className="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-white shadow-[0_0_12px_rgba(0,0,0,0.6)]"
          style={{ left: `${position}%` }}
        >
          <div className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-tealmed-600 text-white shadow-lg">
            <MoveHorizontal className="h-4 w-4" />
          </div>
        </div>

        {/* Corner labels */}
        <span
          className={`pointer-events-none absolute bottom-3 left-3 z-10 rounded-lg px-2.5 py-1 text-[11px] font-semibold backdrop-blur-sm ${LAYER_META[leftLayer].badgeClass}`}
        >
          Sol: {LAYER_META[leftLayer].label}
        </span>
        <span
          className={`pointer-events-none absolute bottom-3 right-3 z-10 rounded-lg px-2.5 py-1 text-[11px] font-semibold backdrop-blur-sm ${LAYER_META[rightLayer].badgeClass}`}
        >
          Sağ: {LAYER_META[rightLayer].label}
        </span>
      </div>

      {/* Range accessibility control + 3-layer thumbnails */}
      <div className="mx-auto mt-4 max-w-[440px] space-y-3">
        <input
          type="range"
          min={2}
          max={98}
          value={Math.round(position)}
          onChange={(e) => setPosition(Number(e.target.value))}
          aria-label="Katman karşılaştırma kaydırıcısı"
          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-tealmed-600"
        />

        <div className="grid grid-cols-3 gap-2">
          {(["original", "clahe", "ai"] as LayerKey[]).map((key) => {
            const isLeft = leftLayer === key;
            const isRight = rightLayer === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (key !== leftLayer) setRightLayer(key);
                }}
                className={`group relative overflow-hidden rounded-xl border p-1 text-left transition-all ${
                  isLeft || isRight
                    ? "border-tealmed-500 bg-tealmed-50/40 ring-1 ring-tealmed-500/30"
                    : "border-slate-200 bg-slate-50 hover:border-slate-300"
                }`}
              >
                <img
                  src={imageMap[key]}
                  alt={LAYER_META[key].label}
                  className="h-14 w-full rounded-lg object-cover"
                />
                <div className="mt-1 flex items-center justify-between px-1">
                  <span className="truncate text-[11px] font-semibold text-navy-900">
                    {LAYER_META[key].short}
                  </span>
                  {(isLeft || isRight) && (
                    <span className="rounded bg-navy-900 px-1 py-0.5 text-[9px] font-bold text-white">
                      {isLeft ? "SOL" : "SAĞ"}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

