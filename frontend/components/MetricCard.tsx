"use client";

import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: string;
    isPositive?: boolean;
    isNeutral?: boolean;
  };
  variant?: "default" | "danger" | "warning" | "cyan" | "emerald";
}

export function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  variant = "default",
}: MetricCardProps) {
  const getStyles = () => {
    switch (variant) {
      case "danger":
        return {
          bg: "bg-red-950/20",
          border: "border-red-500/30",
          iconBg: "bg-red-500/10 text-red-400 border border-red-500/30",
          valueColor: "text-red-400",
          glow: "shadow-[0_0_20px_rgba(239,68,68,0.1)]",
        };
      case "warning":
        return {
          bg: "bg-amber-950/20",
          border: "border-amber-500/30",
          iconBg: "bg-amber-500/10 text-amber-400 border border-amber-500/30",
          valueColor: "text-amber-400",
          glow: "shadow-[0_0_20px_rgba(245,158,11,0.1)]",
        };
      case "emerald":
        return {
          bg: "bg-emerald-950/20",
          border: "border-emerald-500/30",
          iconBg: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30",
          valueColor: "text-emerald-400",
          glow: "shadow-[0_0_20px_rgba(16,185,129,0.1)]",
        };
      case "cyan":
      default:
        return {
          bg: "bg-surface-100/70",
          border: "border-slate-800/90",
          iconBg: "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20",
          valueColor: "text-slate-100",
          glow: "",
        };
    }
  };

  const style = getStyles();

  return (
    <div
      className={cn(
        "rounded-2xl p-5 backdrop-blur-md border transition-all duration-200 hover:border-slate-700/80",
        style.bg,
        style.border,
        style.glow
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-mono font-medium text-slate-400 uppercase tracking-wider">
          {title}
        </span>
        <div className={cn("p-2.5 rounded-xl", style.iconBg)}>
          <Icon className="w-5 h-5" />
        </div>
      </div>

      <div className="mt-3">
        <div className={cn("text-3xl font-extrabold font-mono tracking-tight", style.valueColor)}>
          {value}
        </div>

        <div className="mt-2 flex items-center justify-between text-xs">
          {subtitle && <span className="text-slate-400">{subtitle}</span>}
          {trend && (
            <span
              className={cn(
                "font-mono font-medium px-2 py-0.5 rounded-md",
                trend.isNeutral
                  ? "bg-slate-800 text-slate-400"
                  : trend.isPositive
                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                  : "bg-red-500/10 text-red-400 border border-red-500/20"
              )}
            >
              {trend.value}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
