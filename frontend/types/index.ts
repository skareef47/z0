export type ThreatLevel = "SAFE" | "WARNING" | "DANGER";
export type DensityLevel = "NORMAL" | "MEDIUM" | "HIGH" | "CRITICAL";
export type PersonStatus = "Standing" | "Walking" | "Running" | "Fallen" | "Active" | "Possible Fall";
export type AlertSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
export type AlertStatus = "ACTIVE" | "ACKNOWLEDGED" | "RESOLVED";

export interface Keypoint {
  name?: string;
  x: number;
  y: number;
  confidence: number;
}

export interface DetectedPerson {
  person_id: number;
  bbox: [number, number, number, number]; // [x1, y1, x2, y2]
  confidence: number;
  zone: string;
  status: PersonStatus;
  is_fallen: boolean;
  is_possible_fall?: boolean;
  fall_confidence?: number;
  fall_duration_frames?: number;
  keypoints?: Keypoint[];
  dwell_time_seconds: number;
  entry_time?: string;
}

export interface ZoneStatusData {
  people: number;
  density: DensityLevel;
  status: ThreatLevel;
  percentage: number;
  capacity: number;
}

export interface FallAlertItem {
  person_id: number;
  zone: string;
  confidence: number;
  duration_frames: number;
  camera_id?: number;
}

export interface MonitorTelemetry {
  type?: string;
  mode?: "DEMO" | "LIVE" | "LIVE_AI";
  timestamp: string;
  camera_id: number;
  people_count: number;
  active_tracks: number;
  fall_count: number;
  density: DensityLevel;
  status: ThreatLevel;
  zones: {
    [key: string]: ZoneStatusData;
  };
  falls: FallAlertItem[];
  detections?: DetectedPerson[];
  detected_people?: DetectedPerson[];
  models_configured?: boolean;
  notice?: string;
  fps?: number;
  frame_number?: number;
  system_uptime_seconds?: number;
}

export interface Camera {
  id: number;
  name: string;
  url: string;
  location: string;
  status: "active" | "offline" | "error";
  fps: number;
  resolution: string;
  zone_assignment: string;
  is_active: boolean;
  created_at: string;
}

export interface AlertItem {
  id: number;
  alert_type: string;
  severity: AlertSeverity;
  camera_id?: number;
  zone_id?: string;
  person_id?: number;
  title: string;
  message: string;
  status: AlertStatus;
  timestamp: string;
  resolved_at?: string;
  resolved_by?: string;
}

export interface AnalyticsOverviewData {
  total_people_today: number;
  peak_crowd_count: number;
  average_crowd_count: number;
  total_falls_detected: number;
  average_density: string;
  most_crowded_zone: string;
  most_frequent_alert_zone: string;
  system_uptime_hours: number;
  active_cameras: number;
  total_alerts: number;
}

export interface TimeSeriesPoint {
  time: string;
  people_count: number;
  density_index: number;
  falls: number;
  zone_a?: number;
  zone_b?: number;
  zone_c?: number;
  zone_d?: number;
}

export interface ReportItem {
  id: number;
  title: string;
  report_type: string;
  date_range?: string;
  generated_at: string;
  metrics_summary?: any;
  file_path?: string;
}
