"use client";

import { useEffect, useState } from "react";
import { BarChart3, ClipboardList, ScanFace, Settings2, ShieldCheck } from "lucide-react";

import ApiSettingsModal from "@/components/ApiSettingsModal";
import MetricsView from "@/components/MetricsView";
import ResultsView from "@/components/ResultsView";
import ScanView from "@/components/ScanView";
import { analyzeFaceImage, checkBackendHealth } from "@/lib/api";
import { AnalyzeResponse } from "@/types/analysis";

type TabId = "scan" | "results" | "metrics";

const NAV_ITEMS: { id: TabId; label: string; shortLabel: string; icon: typeof ScanFace }[] = [
  { id: "scan", label: "Tarama Ekranı", shortLabel: "Tara", icon: ScanFace },
  { id: "results", label: "Analiz & Cilt Koçu", shortLabel: "Sonuçlar", icon: ClipboardList },
  { id: "metrics", label: "Model Metrikleri", shortLabel: "Metrikler", icon: BarChart3 },
];

export default function DermAIHomePage() {
  const [activeTab, setActiveTab] = useState<TabId>("scan");
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [apiModalOpen, setApiModalOpen] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    checkBackendHealth().then((res) => {
      if (mounted) setApiOnline(Boolean(res));
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleAnalyze = async (file: File) => {
    setError(null);
    setIsAnalyzing(true);
    try {
      const result = await analyzeFaceImage(file);
      setAnalysis(result);
      setApiOnline(true);
      setActiveTab("results");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Fotoğraf analiz edilirken beklenmedik bir hata oluştu."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      {/* Top Clinical Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => setActiveTab("scan")}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-navy-900 text-tealmed-400 shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-extrabold tracking-tight text-navy-900">
                  derm<span className="text-tealmed-600">AI</span>
                </span>
                <span className="rounded-md bg-tealmed-50 px-1.5 py-0.5 text-[10px] font-bold text-tealmed-700">
                  v1.0
                </span>
              </div>
              <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
                Akıllı Akne Analizi & Kişiselleştirilmiş Cilt Koçu
              </p>
            </div>
          </button>

          {/* Desktop Tab Switcher */}
          <nav className="hidden items-center gap-1 rounded-2xl bg-slate-100 p-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                    active
                      ? "bg-navy-900 text-white shadow-sm"
                      : "text-slate-600 hover:bg-white/70 hover:text-navy-900"
                  }`}
                >
                  <item.icon className={`h-4 w-4 ${active ? "text-tealmed-400" : ""}`} />
                  <span>{item.label}</span>
                  {item.id === "results" && analysis && (
                    <span className="h-2 w-2 rounded-full bg-tealmed-400" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Clinical Badge & Server Settings Button */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setApiModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-navy-900 hover:border-tealmed-300 hover:bg-tealmed-50 transition"
              title="Sunucu Bağlantı Ayarları"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  apiOnline === true
                    ? "bg-emerald-500"
                    : apiOnline === false
                    ? "bg-amber-500"
                    : "bg-slate-400 animate-pulse"
                }`}
              />
              <Settings2 className="h-3.5 w-3.5 text-tealmed-700" />
              <span className="hidden sm:inline">Sunucu</span>
            </button>
            <span className="hidden rounded-full border border-tealmed-200 bg-tealmed-50 px-3 py-1 text-[11px] font-bold text-tealmed-700 sm:inline-block">
              Eğitim Amaçlı AI
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 sm:px-6 md:pb-10">
        {activeTab === "scan" && (
          <ScanView
            onAnalyze={handleAnalyze}
            isAnalyzing={isAnalyzing}
            error={error}
            apiOnline={apiOnline}
            onOpenApiSettings={() => setApiModalOpen(true)}
          />
        )}
        {activeTab === "results" && (
          <ResultsView
            data={analysis}
            onNewScan={() => {
              setActiveTab("scan");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}
        {activeTab === "metrics" && <MetricsView />}
      </main>

      {/* Mobile-First Bottom Tab Navigation (Capacitor APK & Mobile Web) */}
      <nav
        aria-label="Mobil Navigasyon"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid grid-cols-3 gap-1 px-2 pt-1.5">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold transition-colors ${
                  active ? "bg-tealmed-50 text-tealmed-700" : "text-slate-500"
                }`}
              >
                <item.icon className={`h-5 w-5 ${active ? "text-tealmed-600" : "text-slate-400"}`} />
                <span>{item.shortLabel}</span>
                {item.id === "results" && analysis && (
                  <span className="absolute right-6 top-2 h-2 w-2 rounded-full bg-tealmed-500" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
      <ApiSettingsModal
        open={apiModalOpen}
        onClose={() => setApiModalOpen(false)}
        onUpdated={(online) => setApiOnline(online)}
      />
    </div>
  );
}

