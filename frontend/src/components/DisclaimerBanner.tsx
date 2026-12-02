"use client";

import { ShieldAlert } from "lucide-react";
import { DISCLAIMER_TR } from "@/types/analysis";

interface DisclaimerBannerProps {
  compact?: boolean;
  className?: string;
}

export default function DisclaimerBanner({
  compact = false,
  className = "",
}: DisclaimerBannerProps) {
  return (
    <div
      role="note"
      aria-label="Yasal ve Eğitim Uyarısı"
      className={`rounded-2xl border border-amber-200/90 bg-amber-50/90 text-navy-900 shadow-sm ${
        compact ? "px-3.5 py-2.5" : "px-4 py-3.5"
      } ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
          <ShieldAlert className="h-4 w-4" />
        </div>
        <div className="space-y-0.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
            Zorunlu Eğitim ve Bilgilendirme Uyarısı
          </p>
          <p className={`${compact ? "text-xs" : "text-xs sm:text-[13px]"} leading-relaxed text-slate-700`}>
            {DISCLAIMER_TR}
          </p>
        </div>
      </div>
    </div>
  );
}

