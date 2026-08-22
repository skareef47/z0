"use client";

import { useState, useEffect } from "react";
import {
  BarChart3,
  TrendingUp,
  Users,
  Flame,
  AlertTriangle,
  Calendar,
  Layers,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { MetricCard } from "@/components/MetricCard";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { useWebSocketMonitor } from "@/hooks/useWebSocketMonitor";
import { fetchAnalyticsOverview, fetchPeopleTimeline } from "@/lib/api";
import { AnalyticsOverviewData, TimeSeriesPoint } from "@/types";
import { cn } from "@/lib/utils";

const alertDistributionData = [
  { name: "Fall Incidents", value: 3, color: "#EF4444" },
  { name: "High Density Alerts", value: 8, color: "#F59E0B" },
  { name: "Crowd Surges", value: 5, color: "#38BDF8" },
  { name: "System Warnings", value: 2, color: "#10B981" },
];

const fallHazardByHourData = [
  { hour: "08:00", falls: 0, density: 40 },
  { hour: "10:00", falls: 0, density: 65 },
  { hour: "12:00", falls: 1, density: 85 },
  { hour: "14:00", falls: 0, density: 55 },
  { hour: "16:00", falls: 1, density: 78 },
  { hour: "18:00", falls: 1, density: 90 },
  { hour: "20:00", falls: 0, density: 45 },
];

export default function AnalyticsPage() {
  const { isDemoMode, toggleDemoMode, triggerTestFall, telemetry } = useWebSocketMonitor(1);

  const [dateRange, setDateRange] = useState<string>("today");
  const [overview, setOverview] = useState<AnalyticsOverviewData | null>(null);
  const [timelineData, setTimelineData] = useState<TimeSeriesPoint[]>([]);

  useEffect(() => {
    async function load() {
      const [ov, tl] = await Promise.all([
        fetchAnalyticsOverview(),
        fetchPeopleTimeline(dateRange),
      ]);
      setOverview(ov);
      setTimelineData(tl);
    }
    load();
  }, [dateRange]);

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar isDemoMode={isDemoMode} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          title="ANALYTICS & CROWD INTELLIGENCE"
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

          {/* Date Filter & Control Header */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold font-mono text-slate-100">
                Historical Surveillance Analytics
              </h3>
              <p className="text-xs text-slate-400 font-mono">
                Longitudinal density trends, safety violation frequencies & fall hazard analysis
              </p>
            </div>

            <div className="flex items-center gap-2 p-1.5 rounded-xl bg-surface-100/80 border border-slate-800">
              {["today", "7d", "30d"].map((rangeKey) => (
                <button
                  key={rangeKey}
                  onClick={() => setDateRange(rangeKey)}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-mono font-medium transition-colors uppercase",
                    dateRange === rangeKey
                      ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                      : "text-slate-400 hover:text-slate-200"
                  )}
                >
                  {rangeKey === "today" ? "Today (24h)" : rangeKey === "7d" ? "Last 7 Days" : "Last 30 Days"}
                </button>
              ))}
            </div>
          </div>

          {/* Analytics KPI Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <MetricCard
              title="Total Monitored People"
              value={overview?.total_people_today || 3482}
              subtitle="Cumulative unique visits"
              icon={Users}
              variant="cyan"
            />
            <MetricCard
              title="Peak Crowd Concurrency"
              value={overview?.peak_crowd_count || 87}
              subtitle="Highest concurrent count"
              icon={TrendingUp}
              variant="warning"
            />
            <MetricCard
              title="Total Confirmed Falls"
              value={overview?.total_falls_detected || 3}
              subtitle="Temporal heuristic confirmed"
              icon={Flame}
              variant="danger"
            />
            <MetricCard
              title="Average Crowd Density"
              value={overview?.average_density || "MODERATE"}
              subtitle="52% sector utilization"
              icon={Layers}
              variant="emerald"
            />
          </div>

          {/* Core Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 8 Cols: 24-Hour Crowd Influx Timeline */}
            <div className="lg:col-span-8 rounded-2xl p-5 bg-surface-100/70 border border-slate-800/80">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
                <div>
                  <h4 className="text-sm font-bold font-mono text-slate-100 uppercase">
                    Hourly People Count & Influx Rate
                  </h4>
                  <p className="text-xs text-slate-400 font-mono">
                    Time series trend across all 4 camera sectors
                  </p>
                </div>
                <span className="text-xs font-mono text-cyan-400">Recharts Timeline</span>
              </div>

              <div style={{ width: "100%", height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timelineData}>
                    <defs>
                      <linearGradient id="areaCyan" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#00E5FF" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#00E5FF" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                    <XAxis dataKey="time" stroke="#64748B" fontSize={11} />
                    <YAxis stroke="#64748B" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0B1220",
                        borderColor: "#334155",
                        borderRadius: "12px",
                        fontFamily: "monospace",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px", fontFamily: "monospace" }} />
                    <Area
                      type="monotone"
                      dataKey="people_count"
                      name="People Count"
                      stroke="#00E5FF"
                      strokeWidth={2.5}
                      fill="url(#areaCyan)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 4 Cols: Alert Distribution Pie Chart */}
            <div className="lg:col-span-4 rounded-2xl p-5 bg-surface-100/70 border border-slate-800/80">
              <div className="pb-3 border-b border-slate-800 mb-4">
                <h4 className="text-sm font-bold font-mono text-slate-100 uppercase">
                  Alert Classification
                </h4>
                <p className="text-xs text-slate-400 font-mono">
                  Distribution of detected anomalies
                </p>
              </div>

              <div style={{ width: "100%", height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={alertDistributionData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={80}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {alertDistributionData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0B1220",
                        borderColor: "#334155",
                        borderRadius: "12px",
                        fontFamily: "monospace",
                        fontSize: "12px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-2 gap-2 mt-2 text-[11px] font-mono">
                {alertDistributionData.map((item) => (
                  <div key={item.name} className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-slate-300 truncate">{item.name}:</span>
                    <span className="font-bold text-slate-100 ml-auto">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom 12 Cols: Fall Incidents vs Density Hourly Bar Chart */}
            <div className="lg:col-span-12 rounded-2xl p-5 bg-surface-100/70 border border-slate-800/80">
              <div className="pb-3 border-b border-slate-800 mb-4">
                <h4 className="text-sm font-bold font-mono text-slate-100 uppercase">
                  Fall Incidents vs Density Surge Correlation
                </h4>
                <p className="text-xs text-slate-400 font-mono">
                  Correlating rapid crowd surges with human balance/fall risk events
                </p>
              </div>

              <div style={{ width: "100%", height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fallHazardByHourData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                    <XAxis dataKey="hour" stroke="#64748B" fontSize={11} />
                    <YAxis stroke="#64748B" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0B1220",
                        borderColor: "#334155",
                        borderRadius: "12px",
                        fontFamily: "monospace",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px", fontFamily: "monospace" }} />
                    <Bar dataKey="density" name="Crowd Density Index (%)" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="falls" name="Confirmed Falls" fill="#EF4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
