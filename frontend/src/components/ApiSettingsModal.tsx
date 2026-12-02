"use client";

import { useState } from "react";
import { CheckCircle2, Globe, Loader2, RotateCcw, Server, WifiOff, X } from "lucide-react";
import { checkBackendHealth, getApiUrl, getDefaultApiUrl, setCustomApiUrl } from "@/lib/api";

interface ApiSettingsModalProps {
  open: boolean;
  onClose: () => void;
  onUpdated: (online: boolean) => void;
}

export default function ApiSettingsModal({
  open,
  onClose,
  onUpdated,
}: ApiSettingsModalProps) {
  const [urlInput, setUrlInput] = useState<string>(() => getApiUrl());
  const [testing, setTesting] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!open) return null;

  const handleTestAndSave = async () => {
    const trimmed = urlInput.trim().replace(/\/+$/, "");
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
      setStatusMsg({
        ok: false,
        text: "Adres http:// veya https:// ile başlamalıdır (örn. http://192.168.1.35:7860).",
      });
      return;
    }

    setTesting(true);
    setStatusMsg(null);
    setCustomApiUrl(trimmed);
    const health = await checkBackendHealth(trimmed);
    setTesting(false);

    if (health) {
      setStatusMsg({
        ok: true,
        text: `Bağlantı başarılı! Aktif model: ${
          health.best_pt_loaded ? "YOLOv8 best.pt" : health.model_mode
        }`,
      });
      onUpdated(true);
    } else {
      setStatusMsg({
        ok: false,
        text: "Sunucuya ulaşılamadı. Adres kaydedildi; bilgisayar ve telefonun aynı Wi-Fi ağında olduğundan veya sunucunun açık olduğundan emin olun.",
      });
      onUpdated(false);
    }
  };

  const handleResetDefault = async () => {
    const def = getDefaultApiUrl();
    setUrlInput(def);
    setCustomApiUrl("");
    setTesting(true);
    const health = await checkBackendHealth(def);
    setTesting(false);
    onUpdated(Boolean(health));
    setStatusMsg({
      ok: Boolean(health),
      text: health
        ? `Varsayılan adres (${def}) doğrulandı.`
        : `Varsayılan adrese (${def}) sıfırlandı.`,
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-navy-900 text-tealmed-400">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-navy-900">dermAI Sunucu Bağlantısı</h3>
              <p className="text-xs text-slate-500">Telefon / tablet için canlı API adresini ayarlayın</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-navy-900">
              Backend API Adresi (URL)
            </label>
            <div className="relative">
              <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://kullanici-dermai.hf.space"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-navy-900 outline-none focus:border-tealmed-600 focus:bg-white focus:ring-2 focus:ring-tealmed-500/20"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600">
            <p className="font-bold text-navy-900">İpucu:</p>
            <p className="mt-0.5">
              • <strong>Aynı Wi-Fi üzerinden test:</strong> Bilgisayarınızın yerel IP adresini girin (örn.{" "}
              <code className="rounded bg-white px-1 py-0.5 font-mono">http://192.168.1.35:7860</code>).
            </p>
            <p className="mt-0.5">
              • <strong>Her yerden erişim:</strong> Hugging Face Spaces adresinizi girin (örn.{" "}
              <code className="rounded bg-white px-1 py-0.5 font-mono">https://adiniz-dermai.hf.space</code>).
            </p>
          </div>

          {statusMsg && (
            <div
              className={`flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
                statusMsg.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              {statusMsg.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={testing}
              onClick={handleTestAndSave}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-tealmed-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-tealmed-700 disabled:opacity-60 transition"
            >
              {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>{testing ? "Test Ediliyor..." : "Kaydet ve Bağlan"}</span>
            </button>

            <button
              type="button"
              disabled={testing}
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              title="Varsayılana Sıfırla"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Sıfırla</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

