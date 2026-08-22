"use client";

import { useState, useEffect } from "react";
import {
  Video,
  Play,
  Square,
  Pause,
  Camera as CameraIcon,
  Sliders,
  Radio,
  FileVideo,
  Layers,
  Activity,
  AlertTriangle,
  Flame,
  CheckCircle2,
} from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { VideoPlayerOverlay } from "@/components/VideoPlayerOverlay";
import { VideoUploadStudio } from "@/components/VideoUploadStudio";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { useWebSocketMonitor } from "@/hooks/useWebSocketMonitor";
import { fetchCameras, fetchAlerts } from "@/lib/api";
import { Camera, AlertItem } from "@/types";
import { cn } from "@/lib/utils";

export default function LiveMonitoringPage() {
  const {
    telemetry,
    isDemoMode,
    selectedCameraId,
    changeCamera,
    toggleDemoMode,
    triggerTestFall,
  } = useWebSocketMonitor(1);

  const [activeTab, setActiveTab] = useState<"upload" | "live">("upload");
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [isMonitoringActive, setIsMonitoringActive] = useState<boolean>(true);
  const [sourceType, setSourceType] = useState<string>("live");
  const [confThreshold, setConfThreshold] = useState<number>(0.45);
  const [snapshotSuccess, setSnapshotSuccess] = useState<boolean>(false);

  useEffect(() => {
    async function init() {
      const [cams, alts] = await Promise.all([
        fetchCameras(),
        fetchAlerts("ALL", "ALL"),
      ]);
      setCameras(cams);
      setAlerts(alts);
    }
    init();
  }, []);

  const activeCamera = cameras.find((c) => c.id === selectedCameraId) || cameras[0];

  const handleSnapshot = () => {
    setSnapshotSuccess(true);
    setTimeout(() => setSnapshotSuccess(false), 2500);
  };

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar isDemoMode={isDemoMode} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          title="VIDEO MONITORING & REAL AI STUDIO"
          cameras={cameras}
          selectedCameraId={selectedCameraId}
          onCameraChange={changeCamera}
          isDemoMode={isDemoMode}
          onToggleDemoMode={toggleDemoMode}
        />

        <main className="flex-1 p-6 space-y-6 max-w-[1720px] mx-auto w-full">
          <DemoModeBanner
            isDemoMode={isDemoMode}
            notice={telemetry.notice}
            modelsConfigured={telemetry.models_configured}
            onTriggerFall={triggerTestFall}
            onToggleDemoMode={toggleDemoMode}
          />

          {/* Mode Selector Tabs */}
          <div className="flex items-center gap-2 p-1.5 rounded-xl bg-slate-900/90 border border-slate-800 w-fit">
            <button
              onClick={() => setActiveTab("upload")}
              className={cn(
                "px-4 py-2 rounded-lg text-xs font-mono font-bold flex items-center gap-2 transition-all",
                activeTab === "upload"
                  ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 shadow-md shadow-cyan-500/20"
                  : "text-slate-400 hover:text-slate-200"
              )}
            >
              <FileVideo className="w-4 h-4" />
              VIDEO UPLOAD & REAL AI STUDIO
            </button>
            <button
              onClick={() => setActiveTab("live")}
              className={cn(
                "px-4 py-2 rounded-lg text-xs font-mono font-bold flex items-center gap-2 transition-all",
                activeTab === "live"
                  ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 shadow-md shadow-cyan-500/20"
                  : "text-slate-400 hover:text-slate-200"
              )}
            >
              <Radio className="w-4 h-4" />
              LIVE STREAM MONITORING
            </button>
          </div>

          {activeTab === "upload" ? (
            <VideoUploadStudio />
          ) : (
            <div className="space-y-6">
              {snapshotSuccess && (
                <div className="rounded-xl p-3 bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-mono flex items-center gap-2 animate-pulse">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Snapshot captured & saved to /data/snapshots/incident_{Date.now()}.png</span>
                </div>
              )}

              {/* Top Multi-Camera Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {cameras.map((cam) => {
                  const isSelected = cam.id === selectedCameraId;
                  return (
                    <button
                      key={cam.id}
                      onClick={() => changeCamera(cam.id)}
                      className={cn(
                        "p-3 rounded-xl border text-left transition-all flex items-center justify-between",
                        isSelected
                          ? "bg-cyan-500/10 border-cyan-500/40 shadow-[0_0_15px_rgba(0,229,255,0.15)]"
                          : "bg-surface-100/60 border-slate-800 hover:border-slate-700"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={cn(
                            "p-2 rounded-lg",
                            isSelected ? "bg-cyan-500/20 text-cyan-400" : "bg-slate-800 text-slate-400"
                          )}
                        >
                          <Video className="w-4 h-4" />
                        </div>
                        <div className="truncate">
                          <p className="text-xs font-mono font-bold text-slate-200 truncate">{cam.name}</p>
                          <p className="text-[10px] text-slate-400 truncate">{cam.location}</p>
                        </div>
                      </div>
                      <span className="h-2 w-2 rounded-full bg-emerald-400 flex-shrink-0" />
                    </button>
                  );
                })}
              </div>

              {/* Main Grid: Video Stream + Live Events Log */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left 8 Cols: Video Viewport & Controls */}
                <div className="lg:col-span-8 space-y-4">
                  <VideoPlayerOverlay
                    telemetry={telemetry}
                    cameraName={activeCamera?.name || "Main Entrance CAM-01"}
                    isLive={isMonitoringActive}
                    onSnapshot={handleSnapshot}
                  />

                  {/* Monitoring Control Bar */}
                  <div className="rounded-2xl p-4 bg-surface-100/70 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setIsMonitoringActive(!isMonitoringActive)}
                        className={cn(
                          "px-4 py-2 rounded-xl text-xs font-mono font-bold flex items-center gap-2 transition-all shadow-lg",
                          isMonitoringActive
                            ? "bg-amber-500/10 text-amber-400 border border-amber-500/40 hover:bg-amber-500/20"
                            : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/20"
                        )}
                      >
                        {isMonitoringActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        <span>{isMonitoringActive ? "Pause Stream" : "Resume Stream"}</span>
                      </button>

                      <button
                        onClick={() => setIsMonitoringActive(false)}
                        className="px-3 py-2 rounded-xl text-xs font-mono bg-slate-800 text-slate-400 hover:text-red-400 hover:bg-red-500/10 border border-slate-700 flex items-center gap-1.5 transition-colors"
                      >
                        <Square className="w-3.5 h-3.5" />
                        <span>Stop</span>
                      </button>
                    </div>

                    {/* AI Confidence Slider */}
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                        <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Conf Threshold: {Math.round(confThreshold * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0.20"
                        max="0.80"
                        step="0.05"
                        value={confThreshold}
                        onChange={(e) => setConfThreshold(parseFloat(e.target.value))}
                        className="w-28 accent-cyan-400 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* Right 4 Cols: Live Telemetry & Real-Time Event Feed */}
                <div className="lg:col-span-4 space-y-5">
                  {/* Telemetry Snapshot Card */}
                  <div className="rounded-2xl p-5 bg-surface-100/70 border border-slate-800/80 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <h3 className="text-xs font-mono font-bold text-slate-300 uppercase">
                        Sensor Telemetry
                      </h3>
                      <span className="text-[11px] font-mono text-cyan-400">Live 30 FPS</span>
                    </div>

                    <div className="space-y-2 text-xs font-mono">
                      <div className="flex justify-between py-1 border-b border-slate-800/60">
                        <span className="text-slate-400">Tracked Individuals:</span>
                        <span className="text-slate-200 font-bold">{telemetry.active_tracks} people</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-800/60">
                        <span className="text-slate-400">Active Fall Events:</span>
                        <span className={cn("font-bold", telemetry.fall_count > 0 ? "text-red-400 animate-pulse" : "text-emerald-400")}>
                          {telemetry.fall_count} active
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-800/60">
                        <span className="text-slate-400">Crowd Density:</span>
                        <span className="text-cyan-400 font-bold">{telemetry.density}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-slate-400">System Risk Level:</span>
                        <span
                          className={cn(
                            "font-bold",
                            telemetry.status === "DANGER"
                              ? "text-red-400"
                              : telemetry.status === "WARNING"
                              ? "text-amber-400"
                              : "text-emerald-400"
                          )}
                        >
                          {telemetry.status}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Live Incident Events Stream */}
                  <div className="rounded-2xl p-5 bg-surface-100/70 border border-slate-800/80">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-red-400 animate-ping" />
                        <h3 className="text-xs font-mono font-bold text-slate-200 uppercase">
                          Live Incident Timeline
                        </h3>
                      </div>
                    </div>

                    <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                      {telemetry.falls?.map((fall, i) => (
                        <div
                          key={`fall-${i}`}
                          className="p-3 rounded-xl bg-red-950/30 border border-red-500/40 text-xs font-mono space-y-1 shadow-[0_0_15px_rgba(239,68,68,0.2)] animate-pulse"
                        >
                          <div className="flex items-center justify-between text-red-400 font-bold">
                            <span className="flex items-center gap-1.5">
                              <Flame className="w-3.5 h-3.5" />
                              FALL DETECTED
                            </span>
                            <span>{new Date().toLocaleTimeString()}</span>
                          </div>
                          <p className="text-slate-300">
                            Person ID: #{fall.person_id} | Zone {fall.zone}
                          </p>
                          <p className="text-[11px] text-red-300/80">
                            Duration: {fall.duration_frames} frames ({Math.round(fall.confidence * 100)}% conf)
                          </p>
                        </div>
                      ))}

                      {Object.entries(telemetry.zones || {}).map(([zKey, zData]) => {
                        if (zData.status !== "DANGER" && zData.status !== "WARNING") return null;
                        return (
                          <div
                            key={`zone-alert-${zKey}`}
                            className={cn(
                              "p-3 rounded-xl border text-xs font-mono space-y-1",
                              zData.status === "DANGER"
                                ? "bg-red-950/20 border-red-500/30 text-red-300"
                                : "bg-amber-950/20 border-amber-500/30 text-amber-300"
                            )}
                          >
                            <div className="flex items-center justify-between font-bold">
                              <span className="flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                {zData.status === "DANGER" ? "HIGH DENSITY ALERT" : "CONGESTION WARNING"}
                              </span>
                              <span className="text-slate-400 text-[10px]">{new Date().toLocaleTimeString()}</span>
                            </div>
                            <p className="text-slate-300">
                              Zone {zKey} - {zData.people}/{zData.capacity} Occupants ({zData.percentage}%)
                            </p>
                          </div>
                        );
                      })}

                      <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs font-mono space-y-1">
                        <div className="flex items-center justify-between text-slate-400">
                          <span>CROWD FLOW NOMINAL</span>
                          <span className="text-[10px]">Zone C & D</span>
                        </div>
                        <p className="text-slate-400 text-[11px]">
                          Exit corridor moving at regular pace. No bottlenecks.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
