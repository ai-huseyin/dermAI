"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Pause, Play, RotateCcw, Timer } from "lucide-react";

interface StepTimerProps {
  durationSeconds: number;
  label?: string;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.46);
  } catch {
    // Ignore audio block in restricted WebViews
  }
}

export default function StepTimer({ durationSeconds }: StepTimerProps) {
  const [remaining, setRemaining] = useState<number>(durationSeconds);
  const [running, setRunning] = useState<boolean>(false);
  const [completed, setCompleted] = useState<boolean>(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setRemaining(durationSeconds);
    setRunning(false);
    setCompleted(false);
  }, [durationSeconds]);

  useEffect(() => {
    if (!running) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }

    intervalRef.current = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setCompleted(true);
          playSoftChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running]);

  const progress = Math.min(100, Math.max(0, ((durationSeconds - remaining) / Math.max(1, durationSeconds)) * 100));

  const handleToggle = () => {
    if (completed) {
      setRemaining(durationSeconds);
      setCompleted(false);
      setRunning(true);
      return;
    }
    setRunning((prev) => !prev);
  };

  const handleReset = () => {
    setRunning(false);
    setCompleted(false);
    setRemaining(durationSeconds);
  };

  return (
    <div className="flex flex-col items-end gap-1.5 shrink-0">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleToggle}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
            completed
              ? "bg-emerald-600 text-white shadow-sm"
              : running
              ? "bg-navy-900 text-white shadow-sm ring-2 ring-tealmed-500/40"
              : "bg-tealmed-50 text-tealmed-700 border border-tealmed-200 hover:bg-tealmed-100"
          }`}
          title={running ? "Zamanlayıcıyı Duraklat" : "Geri Sayımı Başlat"}
        >
          {completed ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Tamam</span>
            </>
          ) : running ? (
            <>
              <Pause className="h-3.5 w-3.5" />
              <span className="font-mono tabular-nums">{formatClock(remaining)}</span>
            </>
          ) : (
            <>
              {remaining < durationSeconds ? (
                <Play className="h-3.5 w-3.5" />
              ) : (
                <Timer className="h-3.5 w-3.5" />
              )}
              <span className="font-mono tabular-nums">{formatClock(remaining)}</span>
            </>
          )}
        </button>

        {(running || remaining < durationSeconds) && (
          <button
            type="button"
            onClick={handleReset}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-navy-900 transition-colors"
            title="Sıfırla"
            aria-label="Zamanlayıcıyı sıfırla"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Mini progress track */}
      {(running || remaining < durationSeconds) && (
        <div className="h-1 w-24 overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full transition-all duration-500 ${
              completed ? "bg-emerald-500" : "bg-tealmed-600"
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}

