"use client";

import { Users, AlertTriangle, ShieldCheck } from "lucide-react";
import { ZoneStatusData } from "@/types";
import { cn } from "@/lib/utils";

interface ZoneCardProps {
  zoneKey: string;
  name: string;
  data?: ZoneStatusData;
}

export function ZoneCard({ zoneKey, name, data }: ZoneCardProps) {
  const count = data?.people || 0;
  const capacity = data?.capacity || 30;
  const percentage = data?.percentage || Math.round((count / capacity) * 100);
  const status = data?.status || "SAFE";
  const density = data?.density || "NORMAL";

  const isDanger = status === "DANGER";
  const isWarning = status === "WARNING";

  return (
    <div
      className={cn(
        "rounded-2xl p-4.5 backdrop-blur-md border transition-all duration-200",
        isDanger
          ? "bg-red-950/20 border-red-500/40 shadow-[0_0_20px_rgba(239,68,68,0.15)]"
          : isWarning
          ? "bg-amber-950/20 border-amber-500/30 shadow-[0_0_15px_rgba(245,158,11,0.1)]"
          : "bg-surface-100/60 border-slate-800/80 hover:border-slate-700/80"
      )}
    >
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-cyan-400">
              ZONE {zoneKey}
            </span>
            <span className="text-xs text-slate-300 font-medium truncate max-w-[130px] sm:max-w-none">
              {name}
            </span>
          </div>
        </div>

        {/* Status Tag */}
        <span
          className={cn(
            "text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border",
            isDanger
              ? "bg-red-500/20 text-red-400 border-red-500/40 animate-pulse"
              : isWarning
              ? "bg-amber-500/20 text-amber-400 border-amber-500/40"
              : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
          )}
        >
          {status}
        </span>
      </div>

      {/* People Count & Density */}
      <div className="mt-3 flex items-baseline justify-between">
        <div>
          <span className="text-2xl font-extrabold font-mono text-slate-100">{count}</span>
          <span className="text-xs text-slate-400 font-mono ml-1.5">/ {capacity} capacity</span>
        </div>
        <span
          className={cn(
            "text-xs font-mono font-semibold",
            isDanger ? "text-red-400" : isWarning ? "text-amber-400" : "text-slate-400"
          )}
        >
          {density} DENSITY
        </span>
      </div>

      {/* Occupancy Progress Bar */}
      <div className="mt-3">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1">
          <span>Occupancy</span>
          <span className={cn(isDanger ? "text-red-400 font-bold" : isWarning ? "text-amber-400" : "text-slate-300")}>
            {percentage}%
          </span>
        </div>
        <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800/80">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-300",
              isDanger
                ? "bg-red-500 shadow-[0_0_10px_#EF4444]"
                : isWarning
                ? "bg-amber-500 shadow-[0_0_10px_#F59E0B]"
                : "bg-gradient-to-r from-cyan-500 to-emerald-500"
            )}
            style={{ width: `${Math.min(100, percentage)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
