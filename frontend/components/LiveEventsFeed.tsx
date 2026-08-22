"use client";

import { AlertTriangle, Flame, ShieldAlert, CheckCircle2, Info, ChevronRight } from "lucide-react";
import Link from "next/link";
import { AlertItem } from "@/types";
import { cn } from "@/lib/utils";

interface LiveEventsFeedProps {
  alerts: AlertItem[];
  maxItems?: number;
  showViewAll?: boolean;
}

export function LiveEventsFeed({
  alerts,
  maxItems = 6,
  showViewAll = true,
}: LiveEventsFeedProps) {
  const displayAlerts = alerts.slice(0, maxItems);

  const getAlertIcon = (type: string, severity: string) => {
    if (type === "FALL_DETECTED" || severity === "CRITICAL") {
      return <Flame className="w-4 h-4 text-red-400 animate-pulse" />;
    }
    if (type === "HIGH_CROWD_DENSITY" || severity === "HIGH") {
      return <AlertTriangle className="w-4 h-4 text-amber-400" />;
    }
    if (type === "CROWD_SURGE" || severity === "MEDIUM") {
      return <ShieldAlert className="w-4 h-4 text-blue-400" />;
    }
    return <Info className="w-4 h-4 text-emerald-400" />;
  };

  return (
    <div className="rounded-2xl p-5 bg-surface-100/70 backdrop-blur-md border border-slate-800/80">
      <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-red-400 animate-ping" />
          <h3 className="text-sm font-bold font-mono text-slate-100 uppercase tracking-wider">
            Live Incident Feed
          </h3>
        </div>
        {showViewAll && (
          <Link
            href="/alerts"
            className="text-xs font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors"
          >
            <span>All Alerts</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>

      <div className="mt-3 space-y-2.5">
        {displayAlerts.length === 0 ? (
          <div className="py-8 text-center text-slate-500 font-mono text-xs">
            No active safety alerts. System nominal.
          </div>
        ) : (
          displayAlerts.map((alert) => {
            const isCritical = alert.severity === "CRITICAL";
            const isHigh = alert.severity === "HIGH";

            return (
              <div
                key={alert.id}
                className={cn(
                  "p-3 rounded-xl border transition-all duration-150 flex items-start gap-3",
                  isCritical
                    ? "bg-red-950/20 border-red-500/30 hover:border-red-500/50"
                    : isHigh
                    ? "bg-amber-950/20 border-amber-500/30 hover:border-amber-500/50"
                    : "bg-slate-900/60 border-slate-800 hover:border-slate-700"
                )}
              >
                <div
                  className={cn(
                    "p-2 rounded-lg mt-0.5",
                    isCritical
                      ? "bg-red-500/10 border border-red-500/20"
                      : isHigh
                      ? "bg-amber-500/10 border border-amber-500/20"
                      : "bg-slate-800 border border-slate-700"
                  )}
                >
                  {getAlertIcon(alert.alert_type, alert.severity)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "text-xs font-mono font-bold truncate",
                        isCritical
                          ? "text-red-400"
                          : isHigh
                          ? "text-amber-400"
                          : "text-slate-200"
                      )}
                    >
                      {alert.title}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 whitespace-nowrap">
                      {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                    {alert.message}
                  </p>

                  <div className="mt-2 flex items-center gap-2 text-[10px] font-mono">
                    {alert.zone_id && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-cyan-400 border border-slate-700">
                        Zone {alert.zone_id}
                      </span>
                    )}
                    {alert.person_id && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                        ID #{alert.person_id}
                      </span>
                    )}
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded ml-auto font-semibold",
                        alert.status === "ACTIVE"
                          ? "bg-red-500/10 text-red-400 border border-red-500/20"
                          : alert.status === "ACKNOWLEDGED"
                          ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                          : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      )}
                    >
                      {alert.status}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
