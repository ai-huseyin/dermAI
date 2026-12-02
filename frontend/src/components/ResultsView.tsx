"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Download,
  Flame,
  Info,
  Loader2,
  MapPin,
  Moon,
  RotateCcw,
  ScanSearch,
  Sparkles,
  Sun,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import DisclaimerBanner from "@/components/DisclaimerBanner";
import StepTimer from "@/components/StepTimer";
import { generateDermAIPdfReport } from "@/lib/pdfReport";
import { AnalyzeResponse } from "@/types/analysis";

interface ResultsViewProps {
  data: AnalyzeResponse | null;
  onNewScan: () => void;
}

export default function ResultsView({ data, onNewScan }: ResultsViewProps) {
  const [routineTab, setRoutineTab] = useState<"am" | "pm">("am");
  const [downloadingPdf, setDownloadingPdf] = useState<boolean>(false);

  const regionChartData = useMemo(() => {
    if (!data) return [];
    return [
      {
        key: "forehead",
        name: "Alın",
        count: data.regional_distribution.forehead,
        pct: data.regional_percentages.forehead ?? 0,
      },
      {
        key: "right_cheek",
        name: "Sağ Yanak",
        count: data.regional_distribution.right_cheek,
        pct: data.regional_percentages.right_cheek ?? 0,
      },
      {
        key: "left_cheek",
        name: "Sol Yanak",
        count: data.regional_distribution.left_cheek,
        pct: data.regional_percentages.left_cheek ?? 0,
      },
      {
        key: "chin",
        name: "Çene",
        count: data.regional_distribution.chin,
        pct: data.regional_percentages.chin ?? 0,
      },
    ];
  }, [data]);

  const lesionTypeCounts = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, number>();
    for (const det of data.detections) {
      map.set(det.label, (map.get(det.label) || 0) + 1);
    }
    return Array.from(map.entries());
  }, [data]);

  if (!data) {
    return (
      <div className="mx-auto max-w-2xl space-y-5 py-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-clinical">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-tealmed-50 text-tealmed-600">
            <ScanSearch className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-navy-900">Henüz Analiz Sonucu Yok</h2>
          <p className="mt-2 text-sm text-slate-500">
            Klinik IGA skorunuzu, 4 bölgeli haritalamanızı ve kişiselleştirilmiş AM/PM bakım
            rutininizi görmek için önce Tarama Ekranından bir fotoğraf analiz edin.
          </p>
          <button
            type="button"
            onClick={onNewScan}
            className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-tealmed-600 px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-tealmed-700 transition"
          >
            <Sparkles className="h-4 w-4" />
            <span>Tarama Ekranına Git</span>
          </button>
        </div>
        <DisclaimerBanner />
      </div>
    );
  }

  const igaBadgeStyle =
    data.iga_score.grade === 1
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : data.iga_score.grade === 2
      ? "bg-amber-50 text-amber-700 border-amber-200"
      : "bg-rose-50 text-rose-700 border-rose-200";

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      await generateDermAIPdfReport(data);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const activeRoutine = routineTab === "am" ? data.am_routine : data.pm_routine;

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-10">
      {/* Top Action & Meta Bar */}
      <div className="flex flex-col gap-3 rounded-3xl bg-navy-900 p-4 sm:p-5 text-white shadow-clinical sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-tealmed-500/20 px-2.5 py-0.5 text-[11px] font-bold text-tealmed-300">
              {data.analysis_id}
            </span>
            <span className="rounded-lg bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
              {data.processing_time_ms} ms
            </span>
            <span className="rounded-lg bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
              {data.model_mode === "custom_yolov8" ? "YOLOv8 best.pt" : "Demo / Test Yedek Motor"}
            </span>
          </div>
          <h2 className="mt-1.5 text-lg sm:text-xl font-bold">
            dermAI Analiz Sonucu & Kişiselleştirilmiş Cilt Koçu
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-tealmed-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md transition hover:bg-tealmed-500 disabled:opacity-60 active:scale-95"
          >
            {downloadingPdf ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>PDF Rapor İndir</span>
          </button>

          <button
            type="button"
            onClick={onNewScan}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-white transition hover:bg-white/20"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Yeni Tarama</span>
          </button>
        </div>
      </div>

      {/* Optional Fallback Info Banner */}
      {data.note && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50/90 px-4 py-3 text-xs text-sky-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
          <p className="leading-relaxed">{data.note}</p>
        </div>
      )}

      {/* 1. Interactive Before/After Layer Comparator */}
      <BeforeAfterSlider
        originalImg={data.original_cropped}
        claheImg={data.clahe_preprocessed}
        aiImg={data.ai_detected_boxes}
      />

      {/* 2. Clinical Summary KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {/* IGA Severity */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-clinical">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              IGA Şiddet Derecesi
            </span>
            <Activity className="h-4 w-4 text-tealmed-600" />
          </div>
          <div className="mt-3 flex items-center gap-2.5">
            <span className={`rounded-xl border px-3 py-1 text-sm font-extrabold ${igaBadgeStyle}`}>
              {data.iga_score.label}
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-600">
            {data.iga_score.description}
          </p>
        </div>

        {/* Total Lesions */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-clinical">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Toplam Lezyon Sayısı
            </span>
            <AlertCircle className="h-4 w-4 text-tealmed-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-4xl font-extrabold tracking-tight text-navy-900">
              {data.total_lesions}
            </span>
            <span className="text-xs font-semibold text-slate-500">tespit edilen odak</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {lesionTypeCounts.length > 0 ? (
              lesionTypeCounts.map(([label, count]) => (
                <span
                  key={label}
                  className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-navy-800"
                >
                  {label}: {count}
                </span>
              ))
            ) : (
              <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                Aktif lezyon gözlenmedi
              </span>
            )}
          </div>
        </div>

        {/* Redness / Inflammation % */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-clinical">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Kızarıklık Oranı (LAB a)
            </span>
            <Flame className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-4xl font-extrabold tracking-tight text-navy-900">
              %{data.redness_percentage.toFixed(1)}
            </span>
            <span className="rounded-lg bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700">
              {data.redness_level}
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-tealmed-500 via-amber-400 to-rose-500 transition-all duration-700"
              style={{ width: `${Math.min(100, Math.max(4, data.redness_percentage))}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Yüz derisi maskesi içindeki LAB renk uzayı eritema yoğunluğu.
          </p>
        </div>
      </section>

      {/* 3. 4-Region Distribution Chart + Dominant Regional Tips */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Bar Chart */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-clinical lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-navy-900">4 Yüz Bölgesi Lezyon Dağılımı</h3>
              <p className="text-xs text-slate-500">
                MediaPipe anatomik haritalaması üzerinden bölgesel yoğunluk
              </p>
            </div>
            <span className="rounded-xl bg-tealmed-50 px-3 py-1 text-xs font-bold text-tealmed-700">
              Yoğun: {data.dominant_region_tr}
            </span>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regionChartData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#334155", fontSize: 12, fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "#F1F5F9" }}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #E2E8F0",
                    fontSize: "12px",
                  }}
                  formatter={(value: number) => [`${value} Lezyon`, "Tespit"]}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={46}>
                  {regionChartData.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={entry.key === data.dominant_region ? "#0D9488" : "#0F172A"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {regionChartData.map((r) => (
              <div
                key={r.key}
                className={`rounded-xl border px-3 py-2 text-center ${
                  r.key === data.dominant_region
                    ? "border-tealmed-300 bg-tealmed-50/70"
                    : "border-slate-100 bg-slate-50"
                }`}
              >
                <p className="text-[11px] font-semibold text-slate-500">{r.name}</p>
                <p className="text-sm font-extrabold text-navy-900">
                  {r.count} <span className="text-[11px] font-medium text-tealmed-700">(%{r.pct})</span>
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Dominant Region Lifestyle Tips */}
        <div className="rounded-3xl border border-tealmed-200/80 bg-gradient-to-b from-tealmed-50/50 to-white p-5 shadow-clinical lg:col-span-5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-tealmed-600 text-white">
              <MapPin className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-tealmed-700">
                Bölgesel Yaşam Tarzı Rehberi
              </p>
              <h3 className="text-base font-bold text-navy-900">
                {data.regional_tips.region_name_tr} Bölgesi Odaklı İpuçları
              </h3>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-600">
            {data.regional_tips.summary}
          </p>

          <ul className="mt-4 space-y-2.5">
            {data.regional_tips.tips.map((tip, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 rounded-2xl border border-slate-200/70 bg-white p-3 text-xs leading-relaxed text-slate-700"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-tealmed-600" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 4. Estimated Improvement Timeline (1., 2., 3. Month) */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-clinical">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-tealmed-400">
              <CalendarClock className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-navy-900">
                Tahmini İyileşme Süreci Zaman Çizelgesi
              </h3>
              <p className="text-xs text-slate-500">
                28 günlük epidermal cilt yenilenme döngüsüne göre eğitim amaçlı projeksiyon
              </p>
            </div>
          </div>
          <span className="self-start rounded-full bg-tealmed-600 px-4 py-1.5 text-xs font-bold text-white sm:self-auto">
            Tahmini Süre: {data.estimated_timeline.duration_label}
          </span>
        </div>

        <p className="mt-3 rounded-2xl bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
          {data.estimated_timeline.cycle_note}
        </p>

        {/* Visual Milestone Cards + Progress Bars */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {data.estimated_timeline.monthly_goals.map((goal) => (
            <div
              key={goal.month}
              className="relative flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/50 p-4"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-navy-900 px-2.5 py-1 text-[11px] font-bold text-white">
                    {goal.month_label}
                  </span>
                  <span className="text-xs font-extrabold text-tealmed-700">
                    %{goal.progress_percent}
                  </span>
                </div>
                <h4 className="mt-3 text-sm font-bold text-navy-900">{goal.title}</h4>
                <p className="mt-1 text-xs font-semibold text-tealmed-700">{goal.focus}</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {goal.expected_outcome}
                </p>
              </div>

              <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-tealmed-600 to-tealmed-400"
                  style={{ width: `${goal.progress_percent}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. AM & PM Interactive Routine Planner with Step Timers */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-clinical">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-navy-900">
              Sabah (AM) & Akşam (PM) İnteraktif Rutin Planlayıcı
            </h3>
            <p className="text-xs text-slate-500">
              İlaç içermeyen, bariyer dostu dermokozmetik rutin ve adım bazlı geri sayım zamanlayıcıları
            </p>
          </div>

          {/* AM / PM Switcher */}
          <div className="inline-flex rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setRoutineTab("am")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                routineTab === "am"
                  ? "bg-white text-navy-900 shadow-sm"
                  : "text-slate-500 hover:text-navy-900"
              }`}
            >
              <Sun className="h-4 w-4 text-amber-500" />
              <span>Sabah Rutini (AM)</span>
            </button>
            <button
              type="button"
              onClick={() => setRoutineTab("pm")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                routineTab === "pm"
                  ? "bg-navy-900 text-white shadow-sm"
                  : "text-slate-500 hover:text-navy-900"
              }`}
            >
              <Moon className="h-4 w-4 text-tealmed-400" />
              <span>Akşam Rutini (PM)</span>
            </button>
          </div>
        </div>

        <div className="mt-5 space-y-3.5">
          {activeRoutine.map((step) => (
            <div
              key={`${routineTab}-${step.step_number}`}
              className="rounded-2xl border border-slate-200/90 bg-slate-50/50 p-4 transition hover:border-tealmed-300 hover:bg-white"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-xs font-extrabold text-white">
                    {step.step_number}
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-navy-900">{step.title}</h4>
                      <span className="rounded-lg bg-tealmed-50 border border-tealmed-200 px-2.5 py-0.5 text-[11px] font-bold text-tealmed-700">
                        {step.active_ingredient}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        • {step.duration_label}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-700">
                      {step.ingredient_benefit}
                    </p>
                    <p className="text-xs leading-relaxed text-slate-500">{step.instructions}</p>
                  </div>
                </div>

                {/* Working Mini Countdown Timer */}
                <StepTimer
                  durationSeconds={step.duration_seconds}
                  label={step.duration_label}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Mandatory Legal & Educational Disclaimer */}
      <DisclaimerBanner />
    </div>
  );
}

