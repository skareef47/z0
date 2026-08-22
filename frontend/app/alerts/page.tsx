"use client";

import { useState, useEffect } from "react";
import {
  AlertTriangle,
  Flame,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Camera as CameraIcon,
  Eye,
  Filter,
  Check,
  Sparkles,
} from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { useWebSocketMonitor } from "@/hooks/useWebSocketMonitor";
import { fetchAlerts, acknowledgeAlert, resolveAlert } from "@/lib/api";
import { AlertItem } from "@/types";
import { cn } from "@/lib/utils";

export default function AlertsPage() {
  const { isDemoMode, toggleDemoMode, triggerTestFall, telemetry } = useWebSocketMonitor(1);

  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<string>("ALL");
  const [activeModalAlert, setActiveModalAlert] = useState<AlertItem | null>(null);

  const loadAlerts = async () => {
    const data = await fetchAlerts(
      selectedFilter === "RESOLVED" ? undefined : selectedFilter,
      selectedFilter === "RESOLVED" ? "RESOLVED" : undefined
    );
    setAlerts(data);
  };

  useEffect(() => {
    loadAlerts();
  }, [selectedFilter]);

  const handleAcknowledge = async (id: number) => {
    const updated = await acknowledgeAlert(id);
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, status: "ACKNOWLEDGED" } : a)));
  };

  const handleResolve = async (id: number) => {
    const updated = await resolveAlert(id);
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, status: "RESOLVED" } : a)));
  };

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar isDemoMode={isDemoMode} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          title="INCIDENT MANAGEMENT & SAFETY ALERTS"
          isDemoMode={isDemoMode}
          onToggleDemoMode={toggleDemoMode}
          alertCount={alerts.filter((a) => a.status === "ACTIVE").length}
        />

        <main className="flex-1 p-6 space-y-6 max-w-[1720px] mx-auto w-full">
          <DemoModeBanner
            isDemoMode={isDemoMode}
            notice={telemetry.notice}
            modelsConfigured={telemetry.models_configured}
            onTriggerFall={triggerTestFall}
            onToggleDemoMode={toggleDemoMode}
          />

          {/* Filter Tabs Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 p-1.5 rounded-xl bg-surface-100/80 border border-slate-800">
              {["ALL", "CRITICAL", "HIGH", "MEDIUM", "RESOLVED"].map((tab) => {
                const isSelected = selectedFilter === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => setSelectedFilter(tab)}
                    className={cn(
                      "px-3.5 py-1.5 rounded-lg text-xs font-mono font-medium transition-colors",
                      isSelected
                        ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-[0_0_10px_rgba(0,229,255,0.2)]"
                        : "text-slate-400 hover:text-slate-200"
                    )}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            <div className="text-xs font-mono text-slate-400">
              Total Incidents: <span className="text-cyan-400 font-bold">{alerts.length}</span>
            </div>
          </div>

          {/* Alert Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {alerts.length === 0 ? (
              <div className="col-span-full py-16 text-center text-slate-500 font-mono text-sm">
                No incident alerts found for the selected filter.
              </div>
            ) : (
              alerts.map((alert) => {
                const isCritical = alert.severity === "CRITICAL";
                const isHigh = alert.severity === "HIGH";
                const isResolved = alert.status === "RESOLVED";
                const isAck = alert.status === "ACKNOWLEDGED";

                return (
                  <div
                    key={alert.id}
                    className={cn(
                      "rounded-2xl p-5 border backdrop-blur-md transition-all duration-200 flex flex-col justify-between space-y-4",
                      isCritical && !isResolved
                        ? "bg-red-950/20 border-red-500/40 shadow-[0_0_20px_rgba(239,68,68,0.15)]"
                        : isHigh && !isResolved
                        ? "bg-amber-950/20 border-amber-500/30"
                        : "bg-surface-100/70 border-slate-800 hover:border-slate-700"
                    )}
                  >
                    <div>
                      {/* Top Header */}
                      <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                        <span
                          className={cn(
                            "px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold border",
                            isCritical
                              ? "bg-red-500/20 text-red-400 border-red-500/40"
                              : isHigh
                              ? "bg-amber-500/20 text-amber-400 border-amber-500/40"
                              : "bg-blue-500/20 text-blue-400 border-blue-500/40"
                          )}
                        >
                          {alert.severity} SEVERITY
                        </span>

                        <span className="text-[11px] font-mono text-slate-400">
                          {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                      </div>

                      {/* Title & Message */}
                      <div className="mt-3 space-y-1.5">
                        <h4 className="text-sm font-mono font-bold text-slate-100 flex items-center gap-1.5">
                          {isCritical && <Flame className="w-4 h-4 text-red-400 flex-shrink-0 animate-pulse" />}
                          {isHigh && <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />}
                          <span>{alert.title}</span>
                        </h4>

                        <p className="text-xs text-slate-400 leading-relaxed">
                          {alert.message}
                        </p>
                      </div>

                      {/* Incident Details Metadata */}
                      <div className="mt-4 grid grid-cols-2 gap-2 text-xs font-mono">
                        <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
                          <span className="text-slate-500 block text-[10px]">ZONE</span>
                          <span className="text-slate-200 font-bold">Zone {alert.zone_id || "A"}</span>
                        </div>
                        <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
                          <span className="text-slate-500 block text-[10px]">CAMERA</span>
                          <span className="text-slate-200 font-bold">CAM-0{alert.camera_id || 1}</span>
                        </div>
                        {alert.person_id && (
                          <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
                            <span className="text-slate-500 block text-[10px]">PERSON ID</span>
                            <span className="text-cyan-400 font-bold">#{alert.person_id}</span>
                          </div>
                        )}
                        <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
                          <span className="text-slate-500 block text-[10px]">STATE</span>
                          <span
                            className={cn(
                              "font-bold",
                              isResolved ? "text-emerald-400" : isAck ? "text-amber-400" : "text-red-400"
                            )}
                          >
                            {alert.status}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      <button
                        onClick={() => setActiveModalAlert(alert)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-cyan-400 hover:text-cyan-300 text-xs font-mono flex items-center gap-1.5 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Snapshot</span>
                      </button>

                      <div className="flex items-center gap-2">
                        {!isAck && !isResolved && (
                          <button
                            onClick={() => handleAcknowledge(alert.id)}
                            className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-mono font-medium transition-colors"
                          >
                            Acknowledge
                          </button>
                        )}

                        {!isResolved && (
                          <button
                            onClick={() => handleResolve(alert.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-medium transition-colors flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Resolve</span>
                          </button>
                        )}

                        {isResolved && (
                          <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Resolved</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Snapshot / Event Modal */}
          {activeModalAlert && (
            <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
              <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="font-mono font-bold text-slate-100 text-sm">
                    Incident Snapshot: #{activeModalAlert.id}
                  </h3>
                  <button
                    onClick={() => setActiveModalAlert(null)}
                    className="text-slate-400 hover:text-slate-200 font-mono"
                  >
                    ✕
                  </button>
                </div>

                {/* Simulated CCTV Snapshot with Bounding Box Overlay */}
                <div className="aspect-video w-full rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-tr from-slate-950 via-slate-900 to-slate-950 opacity-90" />
                  <div className="relative z-10 text-center space-y-2">
                    <Flame className="w-8 h-8 text-red-400 mx-auto animate-bounce" />
                    <p className="text-xs font-mono text-slate-300 font-bold">{activeModalAlert.title}</p>
                    <p className="text-[10px] font-mono text-slate-500">Timestamp: {new Date(activeModalAlert.timestamp).toISOString()}</p>
                  </div>
                  <div className="absolute bottom-3 left-3 px-2 py-1 rounded bg-red-950/80 border border-red-500 text-[10px] font-mono text-red-300">
                    CONFIRMED FALL | DURATION: 15 FRAMES
                  </div>
                </div>

                <div className="space-y-1.5 text-xs font-mono text-slate-300">
                  <p><span className="text-slate-500">Summary:</span> {activeModalAlert.message}</p>
                  <p><span className="text-slate-500">Status:</span> {activeModalAlert.status}</p>
                </div>

                <button
                  onClick={() => setActiveModalAlert(null)}
                  className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-xs font-bold transition-colors"
                >
                  Close Snapshot
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
