"use client";

import {
  Info,
  ShieldAlert,
  Cpu,
  Layers,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Code2,
  FileCode,
} from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { useWebSocketMonitor } from "@/hooks/useWebSocketMonitor";

export default function AboutPage() {
  const { isDemoMode, toggleDemoMode, triggerTestFall } = useWebSocketMonitor(1);

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar isDemoMode={isDemoMode} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          title="ABOUT CROWDSAFE AI & SYSTEM ARCHITECTURE"
          isDemoMode={isDemoMode}
          onToggleDemoMode={toggleDemoMode}
        />

        <main className="flex-1 p-6 space-y-6 max-w-[1720px] mx-auto w-full">
          <DemoModeBanner
            isDemoMode={isDemoMode}
            onTriggerFall={triggerTestFall}
            onToggleDemoMode={toggleDemoMode}
          />

          {/* Prototype Disclosure Banner */}
          <div className="rounded-2xl p-6 bg-gradient-to-r from-cyan-950/40 via-slate-900/60 to-slate-950/80 border border-cyan-500/30 space-y-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 shadow-[0_0_15px_rgba(0,229,255,0.2)]">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-mono text-lg font-bold text-slate-100">
                  CROWDSAFE AI Architecture & Pipeline Disclosure
                </h3>
                <p className="text-xs text-cyan-300/80 font-mono">
                  State-of-the-Art Computer Vision & Temporal Multi-Frame Intelligence
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed font-mono">
              CrowdSafe AI processes live CCTV video streams to perform simultaneous person detection, multi-person tracking with persistent IDs, body pose keypoint estimation, temporal fall detection, and multi-zone crowd density analysis.
            </p>
          </div>

          {/* AI Pipeline Breakdown Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <div className="rounded-2xl p-5 bg-surface-100/70 border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-cyan-400 font-mono font-bold text-xs">
                <Cpu className="w-4 h-4" />
                <span>1. Person Detection</span>
              </div>
              <p className="text-xs text-slate-300 font-mono leading-relaxed">
                Ultralytics <span className="text-cyan-300 font-bold">YOLOv8m</span> filtered for COCO class 0 (Person), generating tight bounding boxes and sub-millisecond object proposals.
              </p>
            </div>

            <div className="rounded-2xl p-5 bg-surface-100/70 border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-emerald-400 font-mono font-bold text-xs">
                <Layers className="w-4 h-4" />
                <span>2. Multi-Person Tracking</span>
              </div>
              <p className="text-xs text-slate-300 font-mono leading-relaxed">
                <span className="text-emerald-300 font-bold">ByteTrack</span> algorithm maintaining persistent trajectory identities (IDs), velocity vectors, and dwell timers across occlusions.
              </p>
            </div>

            <div className="rounded-2xl p-5 bg-surface-100/70 border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-purple-400 font-mono font-bold text-xs">
                <Code2 className="w-4 h-4" />
                <span>3. Pose Estimation</span>
              </div>
              <p className="text-xs text-slate-300 font-mono leading-relaxed">
                <span className="text-purple-300 font-bold">YOLOv8m-Pose</span> extracting 17 anatomical keypoints (shoulders, hips, elbows, wrists, knees, ankles) to compute spatial skeletal orientation.
              </p>
            </div>

            <div className="rounded-2xl p-5 bg-surface-100/70 border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-red-400 font-mono font-bold text-xs">
                <ShieldAlert className="w-4 h-4" />
                <span>4. Fall Detection Engine</span>
              </div>
              <p className="text-xs text-slate-300 font-mono leading-relaxed">
                Combines bounding box aspect ratio, torso horizontal angle (&lt; 38°), and temporal multi-frame confirmation (<span className="text-red-300 font-bold">15 consecutive frames</span>).
              </p>
            </div>

            <div className="rounded-2xl p-5 bg-surface-100/70 border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-amber-400 font-mono font-bold text-xs">
                <AlertTriangle className="w-4 h-4" />
                <span>5. Crowd Density Engine</span>
              </div>
              <p className="text-xs text-slate-300 font-mono leading-relaxed">
                Divides CCTV space into configured sectors (Zones A, B, C, D) to compute real-time capacity ratios, bottleneck warnings, and danger thresholds.
              </p>
            </div>

            <div className="rounded-2xl p-5 bg-surface-100/70 border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-blue-400 font-mono font-bold text-xs">
                <FileCode className="w-4 h-4" />
                <span>6. Future Custom Model Ready</span>
              </div>
              <p className="text-xs text-slate-300 font-mono leading-relaxed">
                Built-in drop-in support for custom trained fall models at <span className="text-cyan-300 font-mono">backend/models/best.pt</span> without code alterations.
              </p>
            </div>
          </div>

          {/* End-to-End Workflow Diagram */}
          <div className="rounded-2xl p-6 bg-surface-100/70 border border-slate-800 space-y-4">
            <h3 className="font-mono text-sm font-bold text-slate-200 uppercase">
              End-to-End Surveillance Pipeline Flow
            </h3>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-cyan-300 overflow-x-auto">
              <pre className="leading-relaxed">
{`CCTV / RTSP / MP4 Stream
      ↓
YOLOv8 PERSON DETECTION (Class 0: Person)
      ↓
BYTE TRACKING (Persistent Trajectory IDs)
      ↓
YOLOv8-POSE (17 COCO Keypoints)
      ↓
FALL DETECTION HEURISTIC (15-Frame Temporal Confirmation)
      ↓
CROWD COUNTING & ZONE DENSITY (Zones A, B, C, D)
      ↓
RISK ASSESSMENT ENGINE (SAFE / WARNING / DANGER)
      ↓
ALERT ENGINE (Debounced Persistence to DB)
      ↓
WEBSOCKET HUB (/ws/monitor)
      ↓
NEXT.JS SECURITY OPERATIONS CENTER DASHBOARD`}
              </pre>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
