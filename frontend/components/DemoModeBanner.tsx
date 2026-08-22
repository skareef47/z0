"use client";

import { Sparkles, PlayCircle, AlertTriangle, ShieldCheck, Cpu } from "lucide-react";

interface DemoModeBannerProps {
  isDemoMode: boolean;
  notice?: string;
  modelsConfigured?: boolean;
  onTriggerFall?: () => void;
  onToggleDemoMode?: (enabled: boolean) => void;
}

export function DemoModeBanner({
  isDemoMode,
  notice,
  modelsConfigured = false,
  onTriggerFall,
  onToggleDemoMode,
}: DemoModeBannerProps) {
  if (isDemoMode) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-950/40 via-slate-900/60 to-slate-950/80 p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-amber-400">
                SIMULATION DEMO MODE ACTIVE
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                Offline Ready
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Simulating crowd movement, ByteTrack tracking, and fall scenarios. Model weights not required.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          {onTriggerFall && (
            <button
              onClick={onTriggerFall}
              className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-300 font-mono text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-[0_0_10px_rgba(239,68,68,0.2)]"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              <span>Simulate Fall Event</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // LIVE AI MODE: Check if models are unconfigured
  if (!modelsConfigured || notice) {
    return (
      <div className="rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-950/50 via-slate-900/80 to-slate-950/90 p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30">
            <AlertTriangle className="w-4 h-4 animate-bounce" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-amber-300">
                LIVE AI MODE: MODELS NOT CONFIGURED
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-red-500/20 text-red-300">
                Awaiting .pt files
              </span>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              {notice || "AI models are not configured. Add .pt files to backend/models/."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          {onToggleDemoMode && (
            <button
              onClick={() => onToggleDemoMode(true)}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 font-mono text-xs font-semibold transition-colors flex items-center gap-1.5"
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>Switch to Demo Mode</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // LIVE AI MODE with models active
  return (
    <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-r from-emerald-950/40 via-slate-900/60 to-slate-950/80 p-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <ShieldCheck className="w-4 h-4" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-emerald-400">
              LIVE AI INFERENCE ACTIVE
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
              Real Weights Loaded
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Streaming real-time frame inference via YOLO Person Detector, ByteTrack, and Pose Estimator.
          </p>
        </div>
      </div>
    </div>
  );
}
