"use client";

import { useState } from "react";
import {
  FileText,
  Download,
  Printer,
  Sparkles,
  CheckCircle2,
  Calendar,
  Layers,
  ShieldCheck,
  Camera as CameraIcon,
  Flame,
} from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { useWebSocketMonitor } from "@/hooks/useWebSocketMonitor";
import { generateReport } from "@/lib/api";
import { downloadCSV, formatReportToCSV } from "@/lib/exportUtils";
import { cn } from "@/lib/utils";

export default function ReportsPage() {
  const { isDemoMode, toggleDemoMode, triggerTestFall, telemetry } = useWebSocketMonitor(1);

  const [reportType, setReportType] = useState<string>("daily");
  const [dateRange, setDateRange] = useState<string>("Last 24 Hours");
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [activeReport, setActiveReport] = useState<any>({
    title: "Daily Operational Safety Audit Report",
    report_type: "DAILY",
    generated_at: new Date().toISOString(),
    metrics: {
      executive_summary: {
        total_people_monitored: 3482,
        peak_crowd_concurrency: 87,
        average_crowd_density: "MODERATE (52%)",
        confirmed_fall_events: 3,
        total_alerts_dispatched: 12,
        critical_safety_incidents: 3,
        system_uptime_percentage: "99.85%",
        monitored_zones: 4,
        active_cameras: 4,
      },
      zone_breakdown: [
        { zone: "Zone A - Main Entrance", total_traffic: 1420, peak_occupancy: 36, danger_incidents: 2, status: "Compliant" },
        { zone: "Zone B - Central Plaza", total_traffic: 1150, peak_occupancy: 26, danger_incidents: 1, status: "Compliant" },
        { zone: "Zone C - Escalators", total_traffic: 680, peak_occupancy: 19, danger_incidents: 0, status: "Optimal" },
        { zone: "Zone D - Exit Lobby", total_traffic: 232, peak_occupancy: 14, danger_incidents: 0, status: "Optimal" },
      ],
      camera_performance: [
        { camera_id: 1, name: "Main Entrance CAM-01", uptime: "99.9%", fps: 30.0, status: "Online" },
        { camera_id: 2, name: "North Concourse CAM-02", uptime: "99.8%", fps: 29.8, status: "Online" },
        { camera_id: 3, name: "Escalator CAM-03", uptime: "99.9%", fps: 30.0, status: "Online" },
        { camera_id: 4, name: "Exit Lobby CAM-04", uptime: "99.5%", fps: 29.5, status: "Online" },
      ],
      recent_critical_incidents: [
        { id: "INC-01", type: "FALL_DETECTED", location: "Zone A", time: "18:32:14", person_id: 17, status: "Resolved" },
        { id: "INC-02", type: "HIGH_CROWD_DENSITY", location: "Zone B", time: "16:45:10", person_id: null, status: "Resolved" },
        { id: "INC-03", type: "FALL_DETECTED", location: "Zone C", time: "11:20:05", person_id: 8, status: "Resolved" },
      ]
    }
  });

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const res = await generateReport(
        `${reportType.toUpperCase()} Security & Safety Audit`,
        reportType,
        dateRange
      );
      setActiveReport(res);
    } catch (e) {
      console.warn("Report generate error:", e);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportCSV = () => {
    const csvData = formatReportToCSV(activeReport);
    downloadCSV(`crowdsafe_report_${reportType}_${Date.now()}.csv`, csvData);
  };

  const handlePrint = () => {
    window.print();
  };

  const summary = activeReport.metrics?.executive_summary || {};
  const zones = activeReport.metrics?.zone_breakdown || [];
  const cameras = activeReport.metrics?.camera_performance || [];
  const incidents = activeReport.metrics?.recent_critical_incidents || [];

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar isDemoMode={isDemoMode} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          title="OPERATIONAL SAFETY & COMPLIANCE REPORTS"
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

          {/* Report Configuration & Generator Bar */}
          <div className="rounded-2xl p-5 bg-surface-100/70 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-slate-400">Report Scope:</span>
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-slate-200 focus:outline-none"
                >
                  <option value="daily">Daily Safety Summary</option>
                  <option value="weekly">Weekly Operational Audit</option>
                  <option value="monthly">Monthly Hazard Analysis</option>
                  <option value="incident">Critical Incidents Log</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-slate-400">Date Range:</span>
                <select
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-slate-200 focus:outline-none"
                >
                  <option value="Last 24 Hours">Last 24 Hours</option>
                  <option value="Last 7 Days">Last 7 Days</option>
                  <option value="Last 30 Days">Last 30 Days</option>
                </select>
              </div>

              <button
                onClick={handleGenerate}
                disabled={isGenerating}
                className="px-4 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 text-xs font-mono font-bold transition-colors flex items-center gap-1.5 shadow-[0_0_15px_rgba(0,229,255,0.2)] disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isGenerating ? "Compiling Report..." : "Generate Report"}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleExportCSV}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-cyan-400" />
                <span>Export CSV</span>
              </button>

              <button
                onClick={handlePrint}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono flex items-center gap-1.5 transition-colors"
              >
                <Printer className="w-3.5 h-3.5 text-cyan-400" />
                <span>Print / PDF</span>
              </button>
            </div>
          </div>

          {/* Printable Report Document Card */}
          <div className="rounded-2xl p-8 bg-surface-100/90 border border-slate-800 space-y-8 print:p-0 print:border-none">
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-800 pb-6 gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold font-mono text-slate-100">
                    CROWDSAFE AI - OPERATIONAL AUDIT
                  </h2>
                  <span className="px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 text-xs font-mono">
                    {activeReport.report_type}
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-mono mt-1">
                  Automated Security, Crowd Density & Human Fall Detection Report
                </p>
              </div>

              <div className="text-left sm:text-right font-mono text-xs text-slate-400">
                <p>Generated: <span className="text-slate-200">{new Date(activeReport.generated_at).toLocaleString()}</span></p>
                <p>Scope: <span className="text-cyan-400">{activeReport.date_range || "Last 24 Hours"}</span></p>
              </div>
            </div>

            {/* Executive Summary Grid */}
            <div>
              <h3 className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider mb-4 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-cyan-400" />
                <span>Executive Safety Metrics</span>
              </h3>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
                  <span className="text-[11px] font-mono text-slate-500 block">TOTAL PEOPLE MONITORED</span>
                  <span className="text-xl font-bold font-mono text-slate-100">{summary.total_people_monitored}</span>
                </div>
                <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
                  <span className="text-[11px] font-mono text-slate-500 block">PEAK CONCURRENCY</span>
                  <span className="text-xl font-bold font-mono text-amber-400">{summary.peak_crowd_concurrency} people</span>
                </div>
                <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
                  <span className="text-[11px] font-mono text-slate-500 block">CONFIRMED FALL EVENTS</span>
                  <span className="text-xl font-bold font-mono text-red-400">{summary.confirmed_fall_events}</span>
                </div>
                <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
                  <span className="text-[11px] font-mono text-slate-500 block">SYSTEM UPTIME</span>
                  <span className="text-xl font-bold font-mono text-emerald-400">{summary.system_uptime_percentage}</span>
                </div>
              </div>
            </div>

            {/* Zone Statistics Breakdown Table */}
            <div>
              <h3 className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-400" />
                <span>Zone Occupancy & Safety Threshold Compliance</span>
              </h3>

              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-xs font-mono divide-y divide-slate-800">
                  <thead className="bg-slate-900/90 text-slate-400 uppercase">
                    <tr>
                      <th className="py-3 px-4">Zone / Sector</th>
                      <th className="py-3 px-4">Total Traffic</th>
                      <th className="py-3 px-4">Peak Occupancy</th>
                      <th className="py-3 px-4">Danger Incidents</th>
                      <th className="py-3 px-4">Compliance Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 bg-slate-950/40">
                    {zones.map((z: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-800/30">
                        <td className="py-3 px-4 font-bold text-slate-200">{z.zone}</td>
                        <td className="py-3 px-4 text-slate-300">{z.total_traffic}</td>
                        <td className="py-3 px-4 text-slate-300">{z.peak_occupancy} occupants</td>
                        <td className="py-3 px-4 text-red-400 font-bold">{z.danger_incidents}</td>
                        <td className="py-3 px-4 text-emerald-400 font-semibold">{z.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Critical Incident Logs */}
            <div>
              <h3 className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-2">
                <Flame className="w-4 h-4 text-red-400" />
                <span>Critical Incidents Log</span>
              </h3>

              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-xs font-mono divide-y divide-slate-800">
                  <thead className="bg-slate-900/90 text-slate-400 uppercase">
                    <tr>
                      <th className="py-3 px-4">Incident ID</th>
                      <th className="py-3 px-4">Classification</th>
                      <th className="py-3 px-4">Location</th>
                      <th className="py-3 px-4">Time</th>
                      <th className="py-3 px-4">Person ID</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 bg-slate-950/40">
                    {incidents.map((inc: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-800/30">
                        <td className="py-3 px-4 font-bold text-cyan-400">{inc.id}</td>
                        <td className="py-3 px-4 text-red-400 font-semibold">{inc.type}</td>
                        <td className="py-3 px-4 text-slate-300">{inc.location}</td>
                        <td className="py-3 px-4 text-slate-400">{inc.time}</td>
                        <td className="py-3 px-4 text-slate-300">{inc.person_id ? `#${inc.person_id}` : "N/A"}</td>
                        <td className="py-3 px-4 text-emerald-400 font-semibold">{inc.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
