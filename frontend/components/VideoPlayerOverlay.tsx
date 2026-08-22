"use client";

import { useRef, useEffect, useState } from "react";
import {
  Maximize,
  Minimize,
  Camera as CameraIcon,
  Eye,
  EyeOff,
  Layers,
  Activity,
  Play,
  Pause,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import { MonitorTelemetry, DetectedPerson } from "@/types";
import { cn } from "@/lib/utils";

interface VideoPlayerOverlayProps {
  telemetry: MonitorTelemetry;
  cameraName?: string;
  isLive?: boolean;
  onSnapshot?: () => void;
}

export function VideoPlayerOverlay({
  telemetry,
  cameraName = "Main Entrance CAM-01",
  isLive = true,
  onSnapshot,
}: VideoPlayerOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Overlay toggles
  const [showBBoxes, setShowBBoxes] = useState<boolean>(true);
  const [showSkeletons, setShowSkeletons] = useState<boolean>(true);
  const [showTrackingIDs, setShowTrackingIDs] = useState<boolean>(true);
  const [showZones, setShowZones] = useState<boolean>(true);
  const [showConfidence, setShowConfidence] = useState<boolean>(true);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [flashSnapshot, setFlashSnapshot] = useState<boolean>(false);

  // Draw overlay canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = (canvas.width = 1280);
    const height = (canvas.height = 720);

    // Clear frame
    ctx.clearRect(0, 0, width, height);

    // 1. Draw Simulated Surveillance Background (CCTV Grid)
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#080E1B");
    gradient.addColorStop(0.5, "#0D1629");
    gradient.addColorStop(1, "#070C17");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Subtle Perspective Floor Grid
    ctx.strokeStyle = "rgba(56, 189, 248, 0.04)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += 50) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // 2. Draw Zone Quadrants
    if (showZones) {
      ctx.strokeStyle = "rgba(0, 229, 255, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);

      // Vertical divide
      ctx.beginPath();
      ctx.moveTo(width / 2, 0);
      ctx.lineTo(width / 2, height);
      ctx.stroke();

      // Horizontal divide
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
      ctx.setLineDash([]); // reset

      // Zone Labels
      const zonesInfo = [
        { label: "ZONE A - MAIN ENTRANCE", x: 20, y: 35, data: telemetry.zones?.A },
        { label: "ZONE B - CENTRAL PLAZA", x: width / 2 + 20, y: 35, data: telemetry.zones?.B },
        { label: "ZONE C - ESCALATOR HUB", x: 20, y: height / 2 + 35, data: telemetry.zones?.C },
        { label: "ZONE D - EXIT LOBBY", x: width / 2 + 20, y: height / 2 + 35, data: telemetry.zones?.D },
      ];

      zonesInfo.forEach((z) => {
        const count = z.data?.people || 0;
        const status = z.data?.status || "SAFE";
        const isDng = status === "DANGER";
        const isWrn = status === "WARNING";

        ctx.font = "bold 12px monospace";
        ctx.fillStyle = isDng ? "#EF4444" : isWrn ? "#F59E0B" : "rgba(0, 229, 255, 0.8)";
        ctx.fillText(z.label, z.x, z.y);

        ctx.font = "11px monospace";
        ctx.fillStyle = "rgba(148, 163, 184, 0.9)";
        ctx.fillText(`Occupancy: ${count}/${z.data?.capacity || 25} (${z.data?.density || "NORMAL"})`, z.x, z.y + 16);
      });
    }

    // 3. Draw Detected Persons, Skeletons, BBoxes, and Fall Overlays
    const people = telemetry.detected_people || [];

    people.forEach((person) => {
      const [x1, y1, x2, y2] = person.bbox;
      const w = x2 - x1;
      const h = y2 - y1;
      const isFallen = person.is_fallen || person.status === "Fallen";
      const isPossibleFall = !isFallen && (Boolean(person.is_possible_fall) || person.status === "Possible Fall");

      // A. Skeleton Keypoints & Limbs
      if (showSkeletons) {
        ctx.strokeStyle = isFallen ? "#EF4444" : isPossibleFall ? "#F59E0B" : "rgba(16, 185, 129, 0.85)";
        ctx.lineWidth = isFallen ? 2.5 : 2;
        ctx.fillStyle = isFallen ? "#F87171" : isPossibleFall ? "#FCD34D" : "#34D399";

        const kpts = person.keypoints;
        
        // Helper functions to safely extract keypoint data
        const getKpX = (kp: any) => (typeof kp?.x === "number" ? kp.x : Array.isArray(kp) ? kp[0] : 0);
        const getKpY = (kp: any) => (typeof kp?.y === "number" ? kp.y : Array.isArray(kp) ? kp[1] : 0);
        const getKpConf = (kp: any) => (typeof kp?.confidence === "number" ? kp.confidence : Array.isArray(kp) && kp.length > 2 ? kp[2] : 1);

        if (kpts && kpts.length >= 17) {
          // Standard COCO 17-Keypoint Skeletal Connections
          const COCO_PAIRS = [
            [0, 1], [0, 2], [1, 3], [2, 4], // Head
            [5, 6], // Shoulders
            [5, 7], [7, 9], // Left arm
            [6, 8], [8, 10], // Right arm
            [5, 11], [6, 12], [11, 12], // Torso
            [11, 13], [13, 15], // Left leg
            [12, 14], [14, 16], // Right leg
          ];

          // Draw limb lines
          COCO_PAIRS.forEach(([p1, p2]) => {
            const kp1 = kpts[p1];
            const kp2 = kpts[p2];
            if (kp1 && kp2 && getKpConf(kp1) > 0.25 && getKpConf(kp2) > 0.25) {
              ctx.beginPath();
              ctx.moveTo(getKpX(kp1), getKpY(kp1));
              ctx.lineTo(getKpX(kp2), getKpY(kp2));
              ctx.stroke();
            }
          });

          // Draw joint points
          kpts.forEach((kp: any) => {
            if (getKpConf(kp) > 0.25) {
              ctx.beginPath();
              ctx.arc(getKpX(kp), getKpY(kp), isFallen ? 4 : 3, 0, 2 * Math.PI);
              ctx.fill();
            }
          });
        } else {
          // Proportional Fall / Standing Skeleton fallback
          const cx = (x1 + x2) / 2;
          const headY = y1 + h * 0.15;
          const chestY = y1 + h * 0.35;
          const hipY = y1 + h * 0.60;
          const footY = y2 - 5;

          // Spine
          ctx.beginPath();
          ctx.moveTo(cx, headY);
          ctx.lineTo(cx, hipY);
          ctx.stroke();

          // Arms
          ctx.beginPath();
          ctx.moveTo(cx - w * 0.3, chestY);
          ctx.lineTo(cx + w * 0.3, chestY);
          ctx.stroke();

          // Legs
          ctx.beginPath();
          ctx.moveTo(cx, hipY);
          ctx.lineTo(cx - w * 0.25, footY);
          ctx.moveTo(cx, hipY);
          ctx.lineTo(cx + w * 0.25, footY);
          ctx.stroke();

          // Joint dots
          [
            [cx, headY],
            [cx, chestY],
            [cx - w * 0.3, chestY],
            [cx + w * 0.3, chestY],
            [cx, hipY],
            [cx - w * 0.25, footY],
            [cx + w * 0.25, footY],
          ].forEach(([jx, jy]) => {
            ctx.beginPath();
            ctx.arc(jx, jy, 3, 0, 2 * Math.PI);
            ctx.fill();
          });
        }
      }

      // B. Bounding Box
      if (showBBoxes) {
        if (isFallen) {
          // Highlight Confirmed Fall with Pulsing Crimson Glow
          ctx.strokeStyle = "#EF4444";
          ctx.lineWidth = 3;
          ctx.strokeRect(x1, y1, w, h);

          ctx.fillStyle = "rgba(239, 68, 68, 0.20)";
          ctx.fillRect(x1, y1, w, h);

          // Corner brackets
          const cornerLen = 14;
          ctx.strokeStyle = "#FCA5A5";
          ctx.lineWidth = 4;

          // Top-Left
          ctx.beginPath();
          ctx.moveTo(x1, y1 + cornerLen);
          ctx.lineTo(x1, y1);
          ctx.lineTo(x1 + cornerLen, y1);
          ctx.stroke();

          // Top-Right
          ctx.beginPath();
          ctx.moveTo(x2 - cornerLen, y1);
          ctx.lineTo(x2, y1);
          ctx.lineTo(x2, y1 + cornerLen);
          ctx.stroke();

          // Bottom-Left
          ctx.beginPath();
          ctx.moveTo(x1, y2 - cornerLen);
          ctx.lineTo(x1, y2);
          ctx.lineTo(x1 + cornerLen, y2);
          ctx.stroke();

          // Bottom-Right
          ctx.beginPath();
          ctx.moveTo(x2 - cornerLen, y2);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x2, y2 - cornerLen);
          ctx.stroke();
        } else if (isPossibleFall) {
          // Warning Amber Bounding Box for Possible Fall
          ctx.strokeStyle = "#F59E0B";
          ctx.lineWidth = 2.5;
          ctx.setLineDash([4, 4]);
          ctx.strokeRect(x1, y1, w, h);
          ctx.setLineDash([]);

          ctx.fillStyle = "rgba(245, 158, 11, 0.12)";
          ctx.fillRect(x1, y1, w, h);
        } else {
          // Standard Person Bounding Box
          ctx.strokeStyle = "rgba(0, 229, 255, 0.6)";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x1, y1, w, h);

          ctx.fillStyle = "rgba(0, 229, 255, 0.05)";
          ctx.fillRect(x1, y1, w, h);
        }
      }

      // C. Tag Labels (ID, Status, Confidence)
      if (showTrackingIDs) {
        const tagText = isFallen
          ? `🚨 CONFIRMED FALL | ID: #${person.person_id} | ${person.zone}`
          : isPossibleFall
          ? `⚠️ POSSIBLE FALL | ID: #${person.person_id} | ${person.zone}`
          : `ID: #${person.person_id} | ${person.zone}`;

        ctx.font = "bold 11px monospace";
        const textWidth = ctx.measureText(tagText).width;

        const tagY = Math.max(16, y1 - 6);
        ctx.fillStyle = isFallen ? "#EF4444" : isPossibleFall ? "#D97706" : "rgba(15, 23, 42, 0.9)";
        ctx.fillRect(x1, tagY - 14, textWidth + 12, 18);

        ctx.strokeStyle = isFallen ? "#F87171" : isPossibleFall ? "#FDE68A" : "rgba(0, 229, 255, 0.5)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x1, tagY - 14, textWidth + 12, 18);

        ctx.fillStyle = isFallen || isPossibleFall ? "#FFFFFF" : "#38BDF8";
        ctx.fillText(tagText, x1 + 6, tagY - 1);

        // Confidence & Duration badge below
        if (showConfidence) {
          const confText = isFallen
            ? `Conf: ${Math.round((person.fall_confidence || 0.92) * 100)}% | ${person.fall_duration_frames || 15} frm (CRITICAL)`
            : isPossibleFall
            ? `Conf: ${Math.round((person.fall_confidence || 0.75) * 100)}% | ${person.fall_duration_frames || 6} frm (VERIFYING)`
            : `${Math.round(person.confidence * 100)}% | ${person.status}`;

          ctx.font = "10px monospace";
          ctx.fillStyle = isFallen ? "#FECACA" : isPossibleFall ? "#FEF08A" : "rgba(203, 213, 225, 0.8)";
          ctx.fillText(confText, x1, y2 + 14);
        }
      }
    });

    // 4. Critical Fall Banner Overlay at Top Center if Active Fall exists
    if (telemetry.fall_count > 0 && telemetry.falls?.length > 0) {
      const fall = telemetry.falls[0];
      const bannerW = 460;
      const bannerH = 48;
      const bx = (width - bannerW) / 2;
      const by = 20;

      ctx.fillStyle = "rgba(220, 38, 38, 0.95)";
      ctx.fillRect(bx, by, bannerW, bannerH);

      ctx.strokeStyle = "#FCA5A5";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, bannerW, bannerH);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 14px monospace";
      ctx.fillText(`🚨 FALL DETECTED - ID: #${fall.person_id} | ZONE: ${fall.zone}`, bx + 20, by + 22);

      ctx.font = "12px monospace";
      ctx.fillStyle = "#FEE2E2";
      ctx.fillText(
        `Duration: ${fall.duration_frames} frames | Conf: ${Math.round(fall.confidence * 100)}% | CAM-0${fall.camera_id || 1}`,
        bx + 20,
        by + 40
      );
    }
  }, [telemetry, showBBoxes, showSkeletons, showTrackingIDs, showZones, showConfidence]);

  const handleFullscreenToggle = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch((err) => console.warn(err));
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch((err) => console.warn(err));
      setIsFullscreen(false);
    }
  };

  const handleCaptureSnapshot = () => {
    setFlashSnapshot(true);
    setTimeout(() => setFlashSnapshot(false), 200);
    if (onSnapshot) onSnapshot();
  };

  return (
    <div
      ref={containerRef}
      className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800/90 shadow-2xl group"
    >
      {/* Flash Effect on Snapshot */}
      {flashSnapshot && (
        <div className="absolute inset-0 bg-white/60 z-50 transition-opacity pointer-events-none" />
      )}

      {/* Top Stream Status Header */}
      <div className="absolute top-0 left-0 right-0 p-4 bg-gradient-to-b from-slate-950/90 via-slate-950/40 to-transparent flex items-center justify-between z-20 pointer-events-none">
        <div className="flex items-center gap-3 pointer-events-auto">
          <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-900/90 border border-slate-700/80 backdrop-blur-md">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
            </span>
            <span className="text-xs font-mono font-bold text-slate-200">LIVE FEED</span>
          </div>

          <div className="px-2.5 py-1 rounded-md bg-slate-900/80 border border-slate-800 text-xs font-mono text-cyan-300">
            {cameraName}
          </div>

          <div className="hidden sm:block px-2 py-0.5 rounded bg-slate-900/60 text-[11px] font-mono text-slate-400">
            FPS: {telemetry.fps || 29.8} | 1080p
          </div>
        </div>

        {/* Threat Level Overlay Tag */}
        <div className="pointer-events-auto flex items-center gap-2">
          {telemetry.status === "DANGER" ? (
            <div className="px-3 py-1 rounded-md bg-red-500 text-white font-mono text-xs font-bold animate-pulse shadow-[0_0_15px_rgba(239,68,68,0.7)] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>DANGER ALERT</span>
            </div>
          ) : telemetry.status === "WARNING" ? (
            <div className="px-3 py-1 rounded-md bg-amber-500 text-black font-mono text-xs font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>WARNING</span>
            </div>
          ) : (
            <div className="px-3 py-1 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono text-xs font-medium">
              SAFE
            </div>
          )}
        </div>
      </div>

      {/* Main Canvas Viewport */}
      <div className="relative aspect-video w-full flex items-center justify-center bg-slate-950">
        <canvas
          ref={canvasRef}
          className="w-full h-full object-contain"
          style={{ imageRendering: "auto" }}
        />
      </div>

      {/* Bottom Control Bar */}
      <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-slate-950/95 via-slate-950/60 to-transparent flex items-center justify-between z-20">
        {/* Overlay Feature Toggles */}
        <div className="flex items-center gap-1.5 bg-slate-900/90 border border-slate-800/80 rounded-xl p-1.5 backdrop-blur-md">
          <button
            onClick={() => setShowBBoxes(!showBBoxes)}
            className={cn(
              "px-2.5 py-1 rounded-lg text-xs font-mono transition-colors flex items-center gap-1",
              showBBoxes ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40" : "text-slate-500 hover:text-slate-300"
            )}
            title="Toggle Bounding Boxes"
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Boxes</span>
          </button>

          <button
            onClick={() => setShowSkeletons(!showSkeletons)}
            className={cn(
              "px-2.5 py-1 rounded-lg text-xs font-mono transition-colors flex items-center gap-1",
              showSkeletons ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" : "text-slate-500 hover:text-slate-300"
            )}
            title="Toggle 17-Keypoint Pose Skeletons"
          >
            <Activity className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Pose</span>
          </button>

          <button
            onClick={() => setShowTrackingIDs(!showTrackingIDs)}
            className={cn(
              "px-2.5 py-1 rounded-lg text-xs font-mono transition-colors flex items-center gap-1",
              showTrackingIDs ? "bg-blue-500/20 text-blue-300 border border-blue-500/40" : "text-slate-500 hover:text-slate-300"
            )}
            title="Toggle ByteTrack Persistent IDs"
          >
            <span>ID</span>
          </button>

          <button
            onClick={() => setShowZones(!showZones)}
            className={cn(
              "px-2.5 py-1 rounded-lg text-xs font-mono transition-colors flex items-center gap-1",
              showZones ? "bg-purple-500/20 text-purple-300 border border-purple-500/40" : "text-slate-500 hover:text-slate-300"
            )}
            title="Toggle Configured Safety Zones"
          >
            <span className="hidden sm:inline">Zones</span>
          </button>
        </div>

        {/* Video Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleCaptureSnapshot}
            className="p-2 rounded-xl bg-slate-900/90 border border-slate-800 text-slate-300 hover:text-cyan-400 hover:border-cyan-500/40 transition-colors backdrop-blur-md"
            title="Capture Incident Snapshot"
          >
            <CameraIcon className="w-4 h-4" />
          </button>

          <button
            onClick={handleFullscreenToggle}
            className="p-2 rounded-xl bg-slate-900/90 border border-slate-800 text-slate-300 hover:text-cyan-400 hover:border-cyan-500/40 transition-colors backdrop-blur-md"
            title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
