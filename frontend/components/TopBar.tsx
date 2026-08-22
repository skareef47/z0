"use client";

import { useState, useEffect } from "react";
import {
  Bell,
  Volume2,
  VolumeX,
  Radio,
  Clock,
  Sparkles,
  Camera as CameraIcon,
  ShieldCheck,
  User,
} from "lucide-react";
import { Camera } from "@/types";
import { cn } from "@/lib/utils";

interface TopBarProps {
  title: string;
  cameras?: Camera[];
  selectedCameraId?: number;
  onCameraChange?: (id: number) => void;
  isDemoMode?: boolean;
  onToggleDemoMode?: (enabled: boolean) => void;
  isMuted?: boolean;
  onToggleMute?: () => void;
  alertCount?: number;
  threatStatus?: string;
}

export function TopBar({
  title,
  cameras = [],
  selectedCameraId = 1,
  onCameraChange,
  isDemoMode = false,
  onToggleDemoMode,
  isMuted = false,
  onToggleMute,
  alertCount = 1,
  threatStatus = "SAFE",
}: TopBarProps) {
  const [timeStr, setTimeStr] = useState<string>("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString("en-US", { hour12: false }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="h-16 px-6 bg-surface-50/80 backdrop-blur-md border-b border-slate-800/80 flex items-center justify-between sticky top-0 z-30">
      {/* Left: Page Title & Threat Status Tag */}
      <div className="flex items-center gap-4">
        <h2 className="text-lg font-bold text-slate-100 font-mono tracking-tight">{title}</h2>
        <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800 text-xs">
          <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-slate-400 font-mono">SYSTEM:</span>
          <span className="text-emerald-400 font-semibold font-mono">ONLINE</span>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-3">
        {/* Camera Selector Dropdown */}
        {cameras.length > 0 && onCameraChange && (
          <div className="hidden md:flex items-center gap-2 bg-slate-900/90 border border-slate-800 rounded-lg px-2.5 py-1">
            <CameraIcon className="w-3.5 h-3.5 text-cyan-400" />
            <select
              value={selectedCameraId}
              onChange={(e) => onCameraChange(Number(e.target.value))}
              className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer pr-1 font-mono"
            >
              {cameras.map((c) => (
                <option key={c.id} value={c.id} className="bg-slate-900 text-slate-200">
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Demo Mode Toggle Switch */}
        {onToggleDemoMode && (
          <button
            onClick={() => onToggleDemoMode(!isDemoMode)}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono transition-colors border",
              isDemoMode
                ? "bg-amber-500/10 text-amber-400 border-amber-500/30 hover:bg-amber-500/20"
                : "bg-cyan-500/10 text-cyan-400 border-cyan-500/30 hover:bg-cyan-500/20"
            )}
            title="Switch between Live FastAPI WebSocket and Offline Demo Mode"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isDemoMode ? "DEMO MODE (ON)" : "LIVE AI MODE"}</span>
          </button>
        )}

        {/* Alarm Audio Mute Toggle */}
        {onToggleMute && (
          <button
            onClick={onToggleMute}
            className={cn(
              "p-2 rounded-lg border transition-colors",
              isMuted
                ? "bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300"
                : "bg-cyan-500/10 border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/20"
            )}
            title={isMuted ? "Unmute Alarm Sound" : "Mute Alarm Sound"}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        )}

        {/* Clock */}
        <div className="hidden lg:flex items-center gap-1.5 px-3 py-1 bg-slate-900 border border-slate-800 rounded-lg text-xs font-mono text-slate-300">
          <Clock className="w-3.5 h-3.5 text-cyan-400" />
          <span>{timeStr || "18:32:14"}</span>
        </div>

        {/* Notification Bell */}
        <div className="relative">
          <button className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-cyan-400 hover:border-cyan-500/30 transition-colors">
            <Bell className="w-4 h-4" />
            {alertCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                {alertCount}
              </span>
            )}
          </button>
        </div>

        {/* Operator Profile */}
        <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 p-0.5">
            <div className="w-full h-full bg-slate-950 rounded-[6px] flex items-center justify-center">
              <User className="w-4 h-4 text-cyan-400" />
            </div>
          </div>
          <div className="hidden xl:block text-left">
            <p className="text-xs font-medium text-slate-200">Operator 01</p>
            <p className="text-[10px] text-slate-400 font-mono">SOC LEAD</p>
          </div>
        </div>
      </div>
    </header>
  );
}
