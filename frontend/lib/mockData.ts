import { MonitorTelemetry, AlertItem, Camera, AnalyticsOverviewData } from "@/types";

export const initialMockCameras: Camera[] = [
  {
    id: 1,
    name: "Main Entrance CAM-01",
    url: "camera_main_entrance.mp4",
    location: "Terminal 1 - Main Entrance Concourse",
    status: "active",
    fps: 30,
    resolution: "1920x1080",
    zone_assignment: "Zone A, Zone B",
    is_active: true,
    created_at: new Date().toISOString()
  },
  {
    id: 2,
    name: "North Concourse CAM-02",
    url: "camera_north_concourse.mp4",
    location: "North Concourse Hub",
    status: "active",
    fps: 30,
    resolution: "1920x1080",
    zone_assignment: "Zone B, Zone C",
    is_active: true,
    created_at: new Date().toISOString()
  },
  {
    id: 3,
    name: "Escalator Hall CAM-03",
    url: "camera_escalator.mp4",
    location: "Level 2 Escalators & Stairs",
    status: "active",
    fps: 30,
    resolution: "1920x1080",
    zone_assignment: "Zone C",
    is_active: true,
    created_at: new Date().toISOString()
  },
  {
    id: 4,
    name: "Exit Lobby CAM-04",
    url: "camera_exit_lobby.mp4",
    location: "South Ground Floor Exit",
    status: "active",
    fps: 29,
    resolution: "1920x1080",
    zone_assignment: "Zone D",
    is_active: true,
    created_at: new Date().toISOString()
  },
];

export const initialMockAlerts: AlertItem[] = [
  {
    id: 101,
    alert_type: "FALL_DETECTED",
    severity: "CRITICAL",
    camera_id: 1,
    zone_id: "A",
    person_id: 7,
    title: "CRITICAL: Human Fall Detected (ID #7)",
    message: "Person ID #7 fell in Zone A (Main Entrance). 15 consecutive frames confirmed posture horizontal at 91% confidence.",
    status: "ACTIVE",
    timestamp: new Date(Date.now() - 1000 * 45).toISOString()
  },
  {
    id: 102,
    alert_type: "HIGH_CROWD_DENSITY",
    severity: "HIGH",
    camera_id: 1,
    zone_id: "B",
    title: "DANGER: Severe Crowd Congestion in Zone B",
    message: "Zone B occupancy exceeded 85% safety threshold (28/30 people). High collision risk near central walkway.",
    status: "ACKNOWLEDGED",
    timestamp: new Date(Date.now() - 1000 * 60 * 12).toISOString()
  },
  {
    id: 103,
    alert_type: "CROWD_SURGE",
    severity: "MEDIUM",
    camera_id: 2,
    zone_id: "C",
    title: "WARNING: Rapid Inflow Rate in Zone C",
    message: "Velocity influx rate spiked above normal baseline in Escalator Corridor.",
    status: "RESOLVED",
    timestamp: new Date(Date.now() - 1000 * 60 * 55).toISOString(),
    resolved_at: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
    resolved_by: "Supervisor Jane"
  },
  {
    id: 104,
    alert_type: "SYSTEM_WARNING",
    severity: "LOW",
    camera_id: 4,
    title: "NOTICE: Network Frame Rate Stabilized",
    message: "Camera 04 RTSP latency restored to 18ms nominal.",
    status: "RESOLVED",
    timestamp: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
    resolved_at: new Date(Date.now() - 1000 * 60 * 175).toISOString(),
    resolved_by: "System Automation"
  }
];

export const initialMockAnalyticsOverview: AnalyticsOverviewData = {
  total_people_today: 3482,
  peak_crowd_count: 87,
  average_crowd_count: 42.4,
  total_falls_detected: 3,
  average_density: "MODERATE (52%)",
  most_crowded_zone: "Zone A (Main Entrance)",
  most_frequent_alert_zone: "Zone B (Central Plaza)",
  system_uptime_hours: 72.4,
  active_cameras: 4,
  total_alerts: 12
};

export function generateSyntheticTelemetry(tick: number, fallActive: boolean = false): MonitorTelemetry {
  const zoneA = 24 + (tick % 5);
  const zoneB = 18 + (tick % 4);
  const zoneC = 12 + (tick % 3);
  const zoneD = 7 + (tick % 2);

  const totalPeople = zoneA + zoneB + zoneC + zoneD;
  const isDanger = fallActive || zoneA >= 26;

  const peopleList = [];
  for (let i = 1; i <= 36; i++) {
    const isThisFallen = fallActive && i === 7;
    const baseZone = i <= 14 ? "A" : i <= 24 ? "B" : i <= 30 ? "C" : "D";
    const xBase = baseZone === "A" || baseZone === "C" ? 0.25 : 0.75;
    const yBase = baseZone === "A" || baseZone === "B" ? 0.25 : 0.75;

    const angle = (tick * 0.05) + (i * 0.4);
    const radius = 0.12 + ((i % 5) * 0.02);
    const px = Math.min(0.92, Math.max(0.08, xBase + Math.cos(angle) * radius));
    const py = Math.min(0.92, Math.max(0.08, yBase + Math.sin(angle) * radius));

    const cx = px * 1280;
    const cy = py * 720;
    const w = isThisFallen ? 140 : 80;
    const h = isThisFallen ? 65 : 160;

    peopleList.push({
      person_id: i,
      bbox: [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2] as [number, number, number, number],
      confidence: 0.88 + ((i % 10) * 0.01),
      zone: baseZone,
      status: isThisFallen ? ("Fallen" as const) : (i % 3 === 0 ? ("Standing" as const) : ("Walking" as const)),
      is_fallen: isThisFallen,
      fall_confidence: isThisFallen ? 0.94 : 0.0,
      fall_duration_frames: isThisFallen ? 15 + ((tick % 10) * 2) : 0,
      dwell_time_seconds: 45 + (i * 12),
      entry_time: "18:14:20"
    });
  }

  return {
    timestamp: new Date().toISOString(),
    camera_id: 1,
    people_count: totalPeople,
    active_tracks: 36,
    fall_count: fallActive ? 1 : 0,
    density: isDanger ? "HIGH" : "NORMAL",
    status: isDanger ? "DANGER" : "SAFE",
    zones: {
      A: {
        people: zoneA,
        density: zoneA >= 25 ? "HIGH" : "MEDIUM",
        status: zoneA >= 25 ? "DANGER" : "WARNING",
        percentage: Math.round((zoneA / 30) * 100),
        capacity: 30
      },
      B: {
        people: zoneB,
        density: zoneB >= 20 ? "MEDIUM" : "NORMAL",
        status: zoneB >= 20 ? "WARNING" : "SAFE",
        percentage: Math.round((zoneB / 25) * 100),
        capacity: 25
      },
      C: {
        people: zoneC,
        density: "NORMAL",
        status: "SAFE",
        percentage: Math.round((zoneC / 20) * 100),
        capacity: 20
      },
      D: {
        people: zoneD,
        density: "NORMAL",
        status: "SAFE",
        percentage: Math.round((zoneD / 15) * 100),
        capacity: 15
      }
    },
    falls: fallActive ? [
      {
        person_id: 7,
        zone: "A",
        confidence: 0.94,
        duration_frames: 15,
        camera_id: 1
      }
    ] : [],
    detected_people: peopleList,
    fps: 29.8,
    frame_number: 1400 + tick,
    system_uptime_seconds: 12840 + tick
  };
}
