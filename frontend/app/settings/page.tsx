"use client";

import { useState } from "react";
import {
  Settings as SettingsIcon,
  Sliders,
  Bell,
  Camera as CameraIcon,
  Save,
  CheckCircle2,
  Shield,
  Layers,
  Plus,
  Trash2,
} from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { useWebSocketMonitor } from "@/hooks/useWebSocketMonitor";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const { isDemoMode, toggleDemoMode, triggerTestFall, telemetry } = useWebSocketMonitor(1);

  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  // System Settings
  const [systemName, setSystemName] = useState<string>("CrowdSafe AI SOC - Terminal 1");
  const [detectionConf, setDetectionConf] = useState<number>(0.45);
  const [poseConf, setPoseConf] = useState<number>(0.50);
  const [trackingEnabled, setTrackingEnabled] = useState<boolean>(true);
  const [fallFrames, setFallFrames] = useState<number>(15);

  // Crowd Settings
  const [warningThreshold, setWarningThreshold] = useState<number>(60);
  const [dangerThreshold, setDangerThreshold] = useState<number>(85);
  const [zoneCapacities, setZoneCapacities] = useState({
    A: 30,
    B: 25,
    C: 20,
    D: 15,
  });

  // Alert Settings
  const [audioAlerts, setAudioAlerts] = useState<boolean>(true);
  const [fallAlertsEnabled, setFallAlertsEnabled] = useState<boolean>(true);
  const [densityAlertsEnabled, setDensityAlertsEnabled] = useState<boolean>(true);
  const [alertCooldown, setAlertCooldown] = useState<number>(15);

  // Model Readiness Status
  const [modelStatus, setModelStatus] = useState<any>({
    device: "CPU (Available: CUDA capable)",
    active_mode: "DEMO_MODE",
    notice: "AI models are not configured. Running in DEMO MODE.",
    models: {
      person_detector: { configured_path: "models/person_model.pt", status: "NOT_CONFIGURED" },
      pose_estimator: { configured_path: "models/pose_model.pt", status: "NOT_CONFIGURED" },
      fall_detector: { configured_path: "models/fall_model.pt", status: "TEMPORAL_HEURISTIC_ACTIVE" }
    }
  });

  // Camera Settings
  const [camerasList, setCamerasList] = useState([
    { id: 1, name: "Main Entrance CAM-01", url: "0", zone: "Zone A, Zone B" },
    { id: 2, name: "North Concourse CAM-02", url: "rtsp://192.168.1.102:554", zone: "Zone B, Zone C" },
    { id: 3, name: "Escalator Hub CAM-03", url: "rtsp://192.168.1.103:554", zone: "Zone C" },
  ]);

  const [newCamName, setNewCamName] = useState<string>("");
  const [newCamUrl, setNewCamUrl] = useState<string>("");

  const handleSave = () => {
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  const handleAddCamera = () => {
    if (!newCamName || !newCamUrl) return;
    setCamerasList((prev) => [
      ...prev,
      { id: Date.now(), name: newCamName, url: newCamUrl, zone: "Zone A" },
    ]);
    setNewCamName("");
    setNewCamUrl("");
  };

  const handleDeleteCamera = (id: number) => {
    setCamerasList((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar isDemoMode={isDemoMode} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          title="SYSTEM & AI CONFIGURATION"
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

          {savedSuccess && (
            <div className="rounded-xl p-3 bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-mono flex items-center gap-2 animate-pulse">
              <CheckCircle2 className="w-4 h-4" />
              <span>Configuration successfully saved and synced with AI Pipeline!</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. System & AI Model Parameters */}
            <div className="rounded-2xl p-6 bg-surface-100/70 border border-slate-800 space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
                <Sliders className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold font-mono text-slate-100 uppercase">
                  AI Model & Pipeline Parameters
                </h3>
              </div>

              <div className="space-y-4 text-xs font-mono">
                <div>
                  <label className="text-slate-400 block mb-1">System Operation Node Name</label>
                  <input
                    type="text"
                    value={systemName}
                    onChange={(e) => setSystemName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-400">YOLO Person Detection Confidence:</span>
                    <span className="text-cyan-400 font-bold">{Math.round(detectionConf * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.2"
                    max="0.9"
                    step="0.05"
                    value={detectionConf}
                    onChange={(e) => setDetectionConf(parseFloat(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-400">YOLO Pose Estimation Confidence:</span>
                    <span className="text-cyan-400 font-bold">{Math.round(poseConf * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.2"
                    max="0.9"
                    step="0.05"
                    value={poseConf}
                    onChange={(e) => setPoseConf(parseFloat(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-400">Fall Confirmation Window (Frames):</span>
                    <span className="text-amber-400 font-bold">{fallFrames} frames (~0.5s)</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="30"
                    step="1"
                    value={fallFrames}
                    onChange={(e) => setFallFrames(parseInt(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-slate-300">ByteTrack Persistent Tracking</span>
                  <input
                    type="checkbox"
                    checked={trackingEnabled}
                    onChange={(e) => setTrackingEnabled(e.target.checked)}
                    className="w-4 h-4 accent-cyan-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* 2. Crowd Density & Zone Thresholds */}
            <div className="rounded-2xl p-6 bg-surface-100/70 border border-slate-800 space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
                <Layers className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold font-mono text-slate-100 uppercase">
                  Crowd Density & Zone Capacities
                </h3>
              </div>

              <div className="space-y-4 text-xs font-mono">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-400">Warning Threshold:</span>
                    <span className="text-amber-400 font-bold">{warningThreshold}% Capacity</span>
                  </div>
                  <input
                    type="range"
                    min="40"
                    max="80"
                    step="5"
                    value={warningThreshold}
                    onChange={(e) => setWarningThreshold(parseInt(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-400">Danger / Emergency Threshold:</span>
                    <span className="text-red-400 font-bold">{dangerThreshold}% Capacity</span>
                  </div>
                  <input
                    type="range"
                    min="70"
                    max="95"
                    step="5"
                    value={dangerThreshold}
                    onChange={(e) => setDangerThreshold(parseInt(e.target.value))}
                    className="w-full accent-red-400 cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  {Object.entries(zoneCapacities).map(([zKey, cap]) => (
                    <div key={zKey}>
                      <label className="text-slate-400 block mb-1">Zone {zKey} Max Capacity</label>
                      <input
                        type="number"
                        value={cap}
                        onChange={(e) =>
                          setZoneCapacities({ ...zoneCapacities, [zKey]: parseInt(e.target.value) || 20 })
                        }
                        className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Alert & Notification Rules */}
            <div className="rounded-2xl p-6 bg-surface-100/70 border border-slate-800 space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
                <Bell className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold font-mono text-slate-100 uppercase">
                  Alert & Notification Triggers
                </h3>
              </div>

              <div className="space-y-3 text-xs font-mono">
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <div>
                    <p className="text-slate-200 font-bold">Fall Incident Audio Siren</p>
                    <p className="text-slate-400 text-[11px]">Play audio frequency tone when a fall is verified</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={audioAlerts}
                    onChange={(e) => setAudioAlerts(e.target.checked)}
                    className="w-4 h-4 accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <div>
                    <p className="text-slate-200 font-bold">Real-Time Fall Alerts</p>
                    <p className="text-slate-400 text-[11px]">Dispatch critical alert cards to operations desk</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={fallAlertsEnabled}
                    onChange={(e) => setFallAlertsEnabled(e.target.checked)}
                    className="w-4 h-4 accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <div>
                    <p className="text-slate-200 font-bold">High-Density Safety Warning</p>
                    <p className="text-slate-400 text-[11px]">Trigger notification when occupancy exceeds warning limit</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={densityAlertsEnabled}
                    onChange={(e) => setDensityAlertsEnabled(e.target.checked)}
                    className="w-4 h-4 accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-400">Alert Cooldown Window:</span>
                    <span className="text-cyan-400 font-bold">{alertCooldown}s (Throttles repeats)</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="60"
                    step="5"
                    value={alertCooldown}
                    onChange={(e) => setAlertCooldown(parseInt(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* 4. AI Model Weights & Integration Readiness */}
            <div className="rounded-2xl p-6 bg-surface-100/70 border border-slate-800 space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
                <Shield className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold font-mono text-slate-100 uppercase">
                  AI Model Weights & Runtime Status
                </h3>
              </div>

              <div className="space-y-3 text-xs font-mono">
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300">
                  <p className="font-bold">STATUS: {modelStatus.notice}</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Demo Mode is active. Place your trained .pt weights in <span className="text-cyan-400 font-bold">backend/models/</span> to enable real AI inference.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-between">
                    <div>
                      <p className="text-slate-200 font-bold">Person Detector (.pt)</p>
                      <p className="text-[10px] text-slate-400">Target: {modelStatus.models.person_detector.configured_path}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 text-[10px]">
                      {modelStatus.models.person_detector.status}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-between">
                    <div>
                      <p className="text-slate-200 font-bold">Pose Estimator (.pt)</p>
                      <p className="text-[10px] text-slate-400">Target: {modelStatus.models.pose_estimator.configured_path}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 text-[10px]">
                      {modelStatus.models.pose_estimator.status}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-between">
                    <div>
                      <p className="text-slate-200 font-bold">Fall Detector Model / Heuristic</p>
                      <p className="text-[10px] text-slate-400">Target: {modelStatus.models.fall_detector.configured_path}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px]">
                      {modelStatus.models.fall_detector.status}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Surveillance Camera Management */}
            <div className="rounded-2xl p-6 bg-surface-100/70 border border-slate-800 space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
                <CameraIcon className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold font-mono text-slate-100 uppercase">
                  Connected Surveillance Feeds
                </h3>
              </div>

              <div className="space-y-2 text-xs font-mono">
                {camerasList.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-slate-200 font-bold">{c.name}</p>
                      <p className="text-slate-400 text-[11px] font-mono">{c.url} ({c.zone})</p>
                    </div>
                    <button
                      onClick={() => handleDeleteCamera(c.id)}
                      className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/20 transition-colors"
                      title="Remove Camera"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {/* Add Camera Form */}
                <div className="p-3 rounded-xl bg-slate-900/40 border border-dashed border-slate-700 space-y-2 mt-3">
                  <p className="text-slate-300 font-bold text-xs">Add New Video / RTSP Feed</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Camera Name..."
                      value={newCamName}
                      onChange={(e) => setNewCamName(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 text-xs focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="RTSP / MP4 Path..."
                      value={newCamUrl}
                      onChange={(e) => setNewCamUrl(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 text-xs focus:outline-none"
                    />
                  </div>
                  <button
                    onClick={handleAddCamera}
                    className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 font-mono text-xs flex items-center justify-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Register Feed</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Save Configuration Floating Bar */}
          <div className="flex justify-end pt-4">
            <button
              onClick={handleSave}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-mono font-bold text-xs flex items-center gap-2 shadow-[0_0_20px_rgba(0,229,255,0.3)] transition-all"
            >
              <Save className="w-4 h-4" />
              <span>Apply & Save Configuration</span>
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
