"use client";

import { ShieldCheck, AlertTriangle, Flame } from "lucide-react";
import { ThreatLevel } from "@/types";
import { cn } from "@/lib/utils";

interface ThreatBadgeProps {
  status: ThreatLevel;
  fallCount?: number;
}

export function ThreatBadge({ status, fallCount = 0 }: ThreatBadgeProps) {
  const isDanger = status === "DANGER" || fallCount > 0;
  const isWarning = status === "WARNING" && !isDanger;

  if (isDanger) {
    return (
      <div className="relative overflow-hidden rounded-xl border border-red-500/50 bg-gradient-to-r from-red-950/80 via-red-900/40 to-slate-950/80 p-4 shadow-[0_0_30px_rgba(239,68,68,0.25)] animate-pulse">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/20 text-red-400 border border-red-500/40 shadow-[0_0_15px_rgba(239,68,68,0.5)]">
              <Flame className="h-7 w-7 animate-bounce" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500 animate-ping" />
                <h3 className="font-mono text-xl font-extrabold tracking-wider text-red-400">
                  SYSTEM STATE: DANGER
                </h3>
              </div>
              <p className="text-xs text-red-200/80 font-mono mt-0.5">
                {fallCount > 0
                  ? `CRITICAL INCIDENT: ${fallCount} Confirmed Human Fall Event(s) Active`
                  : "Critical crowd threshold breached in monitored sector"}
              </p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-500/20 border border-red-500/40 text-red-300 font-mono text-xs font-bold">
            IMMEDIATE ACTION REQUIRED
          </div>
        </div>
      </div>
    );
  }

  if (isWarning) {
    return (
      <div className="rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-950/60 via-slate-900/40 to-slate-950/80 p-4 shadow-[0_0_20px_rgba(245,158,11,0.15)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full bg-amber-400" />
                <h3 className="font-mono text-xl font-bold tracking-wider text-amber-400">
                  SYSTEM STATE: WARNING
                </h3>
              </div>
              <p className="text-xs text-slate-300 font-mono mt-0.5">
                High crowd congestion detected. Density approaching safety limit.
              </p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/30 text-amber-300 font-mono text-xs">
            SECTOR MONITORED
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-r from-emerald-950/40 via-slate-900/40 to-slate-950/80 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
              <h3 className="font-mono text-xl font-bold tracking-wider text-emerald-400">
                SYSTEM STATE: SAFE
              </h3>
            </div>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              All sectors within normal crowd capacity. Zero fall hazards detected.
            </p>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono text-xs">
          ALL ZONES NORMAL
        </div>
      </div>
    </div>
  );
}
