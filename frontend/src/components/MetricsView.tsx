"use client";

import { useState } from "react";
import {
  ArrowRight,
  Award,
  BarChart3,
  Cpu,
  Database,
  Eye,
  Gauge,
  Layers,
  Maximize2,
  ScanFace,
  Sliders,
  X,
} from "lucide-react";
import DisclaimerBanner from "@/components/DisclaimerBanner";

const PIPELINE_STEPS = [
  {
    step: "01",
    title: "MediaPipe Face Mesh",
    subtitle: "468 Noktalı Yüz Kırpma & Bölgeleme",
    detail:
      "Yüzü arka plandan izole eder; Alın, Sağ Yanak, Sol Yanak ve Çene için anatomik çokgen maskeleri üretir.",
    icon: ScanFace,
  },
  {
    step: "02",
    title: "OpenCV CLAHE",
    subtitle: "LAB L-Kanalı Işık Normalizasyonu",
    detail:
      "Farklı ortam ışıklarından kaynaklanan gölge ve parlaklık değişimlerini (clipLimit=2.2, 8×8) standardize eder.",
    icon: Sliders,
  },
  {
    step: "03",
    title: "LAB a-Kanalı Analizi",
    subtitle: "Eritema / Kızarıklık Ölçümü",
    detail:
      "Göz ve dudaklar hariç cilt maskesi içinde CIE-LAB `a` kanalından sayısal kızarıklık yüzdesi (%) hesaplar.",
    icon: Eye,
  },
  {
    step: "04",
    title: "YOLOv8 Tespit & Cilt Koçu",
    subtitle: "Lezyon Sınıflandırma + IGA + Rutin",
    detail:
      "Komedon, Papül, Püstül ve Nodül lezyonlarını tespit eder; klinik IGA skoru ve kişiselleştirilmiş AM/PM rutini oluşturur.",
    icon: Cpu,
  },
];

const METRIC_CARDS = [
  { label: "mAP@0.5", value: "0.864", sub: "Doğrulama (Val) Seti" },
  { label: "Precision (Kesinlik)", value: "%84.2", sub: "Düşük Yanlış Pozitif" },
  { label: "Recall (Duyarlılık)", value: "%81.7", sub: "Küçük Lezyon Yakalama" },
  { label: "Ortalama Çıkarım", value: "~145 ms", sub: "640×640 CPU / Edge" },
];

export default function MetricsView() {
  const [zoomedImg, setZoomedImg] = useState<{ src: string; title: string } | null>(null);

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      {/* Header Banner */}
      <section className="rounded-3xl bg-navy-900 p-5 sm:p-7 text-white shadow-clinical-lg">
        <div className="inline-flex items-center gap-2 rounded-full border border-tealmed-500/30 bg-tealmed-500/15 px-3 py-1 text-xs font-semibold text-tealmed-200">
          <Award className="h-3.5 w-3.5" />
          <span>Jüri Sunumu & Teknik Doğrulama Paneli</span>
        </div>
        <h2 className="mt-2.5 text-2xl sm:text-3xl font-extrabold tracking-tight">
          dermAI <span className="text-tealmed-400">Model Mimarisi & Performans Metrikleri</span>
        </h2>
        <p className="mt-2 max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-300">
          dermAI, yalnızca ham görüntü üzerinde nesne tespiti yapmak yerine anatomik yüz haritalama
          (MediaPipe), adaptif ışık normalizasyonu (CLAHE), kolorimetrik kızarıklık ölçümü (CIE-LAB)
          ve YOLOv8 derin öğrenme mimarisini uçtan uca birleştirir.
        </p>
      </section>

      {/* Pipeline Architecture Flow */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-clinical">
        <div className="mb-4 flex items-center gap-2">
          <Layers className="h-5 w-5 text-tealmed-600" />
          <h3 className="text-base font-bold text-navy-900">
            Hibrit Görüntü İşleme & Derin Öğrenme Hattı
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-4">
          {PIPELINE_STEPS.map((item, idx) => (
            <div
              key={item.step}
              className="relative flex flex-col rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-tealmed-400">
                  <item.icon className="h-4 w-4" />
                </span>
                <span className="font-mono text-xs font-extrabold text-tealmed-700">
                  ADIM {item.step}
                </span>
              </div>
              <h4 className="mt-3 text-sm font-bold text-navy-900">{item.title}</h4>
              <p className="text-[11px] font-semibold text-tealmed-700">{item.subtitle}</p>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.detail}</p>

              {idx < PIPELINE_STEPS.length - 1 && (
                <ArrowRight className="pointer-events-none absolute -right-3 top-1/2 hidden h-5 w-5 -translate-y-1/2 rounded-full bg-white p-0.5 text-tealmed-600 shadow md:block" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Dataset & Benchmark KPIs */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-clinical lg:col-span-5">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-tealmed-600" />
            <h3 className="text-base font-bold text-navy-900">Veri Seti & Eğitim Özeti</h3>
          </div>

          <dl className="mt-4 space-y-2.5 text-xs">
            {[
              ["Mimari", "YOLOv8s / YOLOv8n (Ultralytics PyTorch)"],
              ["Giriş Çözünürlüğü", "640 × 640 px (CLAHE Normalize)"],
              ["Hedef Sınıflar (4)", "Komedon, Papül, Püstül, Nodül"],
              ["Veri Bölünmesi", "%75 Eğitim • %15 Doğrulama • %10 Test"],
              ["Veri Artırma (Aug.)", "Mosaic, HSV Jitter, Yatay Çevirme, Ölçekleme"],
              ["Klinik Skorlama", "IGA (Grade 1: Hafif, Grade 2: Orta, Grade 3: Şiddetli)"],
            ].map(([k, v]) => (
              <div
                key={k}
                className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2"
              >
                <dt className="font-semibold text-slate-500">{k}</dt>
                <dd className="text-right font-bold text-navy-900">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-clinical lg:col-span-7">
          <div className="flex items-center gap-2">
            <Gauge className="h-5 w-5 text-tealmed-600" />
            <h3 className="text-base font-bold text-navy-900">Temel Başarım Göstergeleri</h3>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            {METRIC_CARDS.map((m) => (
              <div
                key={m.label}
                className="rounded-2xl border border-tealmed-100 bg-gradient-to-br from-tealmed-50/70 to-white p-4"
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-tealmed-700">
                  {m.label}
                </p>
                <p className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-navy-900">
                  {m.value}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">{m.sub}</p>
              </div>
            ))}
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Not: Eğitim grafikleri <code className="rounded bg-slate-100 px-1 py-0.5">public/metrics/</code>{" "}
            dizininden dinamik olarak yüklenir. Kendi son YOLOv8 eğitiminizden çıkan{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5">confusion_matrix.png</code> ve{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5">results.png</code> dosyalarını
            doğrudan bu klasöre kopyalayarak güncelleyebilirsiniz.
          </p>
        </div>
      </section>

      {/* Confusion Matrix & Results Visual Cards */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {[
          {
            title: "Karmaşıklık Matrisi (Confusion Matrix)",
            subtitle: "Sınıf bazlı doğru tahmin ve arka plan ayrım performansı",
            src: "/metrics/confusion_matrix.png",
          },
          {
            title: "Eğitim & Doğrulama Eğrileri (Results)",
            subtitle: "Epoch bazlı Box/Cls/DFL kayıp azalımı ve Precision/Recall/mAP artışı",
            src: "/metrics/results.png",
          },
        ].map((chart) => (
          <div
            key={chart.src}
            className="flex flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-clinical"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 p-4 sm:p-5">
              <div>
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-tealmed-600" />
                  <h3 className="text-sm sm:text-base font-bold text-navy-900">{chart.title}</h3>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{chart.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setZoomedImg({ src: chart.src, title: chart.title })}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-navy-900 transition"
                title="Tam Ekran İncele"
                aria-label="Görseli büyüt"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setZoomedImg({ src: chart.src, title: chart.title })}
              className="group relative bg-slate-50 p-3 text-left"
            >
              <img
                src={chart.src}
                alt={chart.title}
                className="h-64 sm:h-72 w-full rounded-xl object-contain transition-transform duration-300 group-hover:scale-[1.01]"
              />
            </button>
          </div>
        ))}
      </section>

      <DisclaimerBanner />

      {/* Lightbox Modal */}
      {zoomedImg && (
        <div
          onClick={() => setZoomedImg(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-5xl overflow-auto rounded-3xl bg-white p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between gap-4">
              <h4 className="text-sm sm:text-base font-bold text-navy-900">{zoomedImg.title}</h4>
              <button
                type="button"
                onClick={() => setZoomedImg(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={zoomedImg.src}
              alt={zoomedImg.title}
              className="max-h-[78vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}

