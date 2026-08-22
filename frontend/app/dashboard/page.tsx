"use client";

import { useEffect, useState } from "react";
import { Users, UserCheck, Flame, AlertOctagon, Clock, Activity } from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { ThreatBadge } from "@/components/ThreatBadge";
import { MetricCard } from "@/components/MetricCard";
import { VideoPlayerOverlay } from "@/components/VideoPlayerOverlay";
import { ZoneGrid } from "@/components/ZoneGrid";
import { LiveEventsFeed } from "@/components/LiveEventsFeed";
import { PeopleTimelineChart } from "@/components/PeopleTimelineChart";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { useWebSocketMonitor } from "@/hooks/useWebSocketMonitor";
import { useAlertSound } from "@/hooks/useAlertSound";
import { fetchCameras, fetchAlerts, fetchPeopleTimeline } from "@/lib/api";
import { Camera, AlertItem, TimeSeriesPoint } from "@/types";
import { formatUptime } from "@/lib/utils";

export default function DashboardPage() {
  const {
    telemetry,
    isDemoMode,
    selectedCameraId,
    changeCamera,
    toggleDemoMode,
    triggerTestFall,
  } = useWebSocketMonitor(1);

  const { isMuted, setIsMuted, playCriticalFallAlarm } = useAlertSound();

  const [cameras, setCameras] = useState<Camera[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [timelineData, setTimelineData] = useState<TimeSeriesPoint[]>([]);

  // Sound alert on fall detection trigger
  useEffect(() => {
    if (telemetry.fall_count > 0) {
      playCriticalFallAlarm();
    }
  }, [telemetry.fall_count, playCriticalFallAlarm]);

  // Load initial camera, alerts, and timeline data
  useEffect(() => {
    async function loadData() {
      const [cams, alts, tline] = await Promise.all([
        fetchCameras(),
        fetchAlerts("ALL", "ALL"),
        fetchPeopleTimeline("today"),
      ]);
      setCameras(cams);
      setAlerts(alts);
      setTimelineData(tline);
    }
    loadData();
  }, []);

  const activeCamera = cameras.find((c) => c.id === selectedCameraId) || cameras[0];
  const activeFalls = telemetry.fall_count;
  const highDensityZoneCount = Object.values(telemetry.zones || {}).filter(
    (z) => z.density === "HIGH" || z.status === "DANGER"
  ).length;

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar isDemoMode={isDemoMode} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          title="SECURITY OPERATIONS CENTER"
          cameras={cameras}
          selectedCameraId={selectedCameraId}
          onCameraChange={changeCamera}
          isDemoMode={isDemoMode}
          onToggleDemoMode={toggleDemoMode}
          isMuted={isMuted}
          onToggleMute={() => setIsMuted(!isMuted)}
          alertCount={alerts.filter((a) => a.status === "ACTIVE").length}
          threatStatus={telemetry.status}
        />

        <main className="flex-1 p-6 space-y-6 max-w-[1720px] mx-auto w-full">
          {/* Demo Mode & Live Notice */}
          <DemoModeBanner
            isDemoMode={isDemoMode}
            notice={telemetry.notice}
            modelsConfigured={telemetry.models_configured}
            onTriggerFall={triggerTestFall}
            onToggleDemoMode={toggleDemoMode}
          />

          {/* System Threat State Banner */}
          <ThreatBadge status={telemetry.status} fallCount={activeFalls} />

          {/* Live KPI Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <MetricCard
              title="Total Occupants"
              value={telemetry.people_count}
              subtitle="Current in monitored frame"
              icon={Users}
              variant="cyan"
              trend={{ value: "+8% vs avg", isPositive: true }}
            />
            <MetricCard
              title="Active Tracks"
              value={telemetry.active_tracks}
              subtitle="Persistent ByteTrack IDs"
              icon={UserCheck}
              variant="emerald"
            />
            <MetricCard
              title="Confirmed Falls"
              value={activeFalls}
              subtitle="15-frame verified events"
              icon={Flame}
              variant={activeFalls > 0 ? "danger" : "default"}
              trend={activeFalls > 0 ? { value: "CRITICAL ALERT", isPositive: false } : undefined}
            />
            <MetricCard
              title="Critical Zones"
              value={highDensityZoneCount}
              subtitle="Density > 85% capacity"
              icon={AlertOctagon}
              variant={highDensityZoneCount > 0 ? "warning" : "default"}
            />
            <MetricCard
              title="System Uptime"
              value={formatUptime(telemetry.system_uptime_seconds || 12840)}
              subtitle="Continuous monitoring"
              icon={Clock}
              variant="default"
            />
          </div>

          {/* Main Monitoring & Events Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 8 cols: Live Video Overlay */}
            <div className="lg:col-span-8 space-y-6">
              <VideoPlayerOverlay
                telemetry={telemetry}
                cameraName={activeCamera?.name || "Main Entrance CAM-01"}
                isLive={true}
              />

              {/* Zone Occupancy Cards Grid */}
              <div>
                <h3 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider mb-3">
                  Configured Sector Safety Zones
                </h3>
                <ZoneGrid zones={telemetry.zones} />
              </div>
            </div>

            {/* Right 4 cols: Live Events Feed & Real-time Flow Chart */}
            <div className="lg:col-span-4 space-y-6">
              <LiveEventsFeed alerts={alerts} maxItems={6} />

              <PeopleTimelineChart
                data={timelineData}
                title="Live Crowd Influx"
                height={200}
              />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
