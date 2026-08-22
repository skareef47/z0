import { Camera, AlertItem, AnalyticsOverviewData, TimeSeriesPoint, ReportItem } from "@/types";
import { initialMockCameras, initialMockAlerts, initialMockAnalyticsOverview } from "./mockData";
import { extractErrorMessage } from "./utils";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export async function fetchCameras(): Promise<Camera[]> {
  try {
    const res = await fetch(`${API_BASE}/cameras`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch cameras");
    return await res.json();
  } catch (error) {
    console.warn("Using fallback cameras data:", error);
    return initialMockCameras;
  }
}

export async function fetchAlerts(severity?: string, status?: string): Promise<AlertItem[]> {
  try {
    const params = new URLSearchParams();
    if (severity && severity !== "ALL") params.append("severity", severity);
    if (status && status !== "ALL") params.append("status", status);

    const res = await fetch(`${API_BASE}/alerts?${params.toString()}`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch alerts");
    return await res.json();
  } catch (error) {
    console.warn("Using fallback alerts data:", error);
    let filtered = [...initialMockAlerts];
    if (severity && severity !== "ALL") {
      filtered = filtered.filter(a => a.severity.toUpperCase() === severity.toUpperCase());
    }
    if (status && status !== "ALL") {
      filtered = filtered.filter(a => a.status.toUpperCase() === status.toUpperCase());
    }
    return filtered;
  }
}

export async function acknowledgeAlert(alertId: number): Promise<AlertItem> {
  try {
    const res = await fetch(`${API_BASE}/alerts/${alertId}/acknowledge`, { method: "POST" });
    if (!res.ok) throw new Error("Failed to acknowledge alert");
    return await res.json();
  } catch (error) {
    console.warn("Mock acknowledging alert:", alertId);
    return {
      ...initialMockAlerts[0],
      id: alertId,
      status: "ACKNOWLEDGED",
      resolved_by: "Lead Operator"
    };
  }
}

export async function resolveAlert(alertId: number): Promise<AlertItem> {
  try {
    const res = await fetch(`${API_BASE}/alerts/${alertId}/resolve`, { method: "POST" });
    if (!res.ok) throw new Error("Failed to resolve alert");
    return await res.json();
  } catch (error) {
    console.warn("Mock resolving alert:", alertId);
    return {
      ...initialMockAlerts[0],
      id: alertId,
      status: "RESOLVED",
      resolved_at: new Date().toISOString(),
      resolved_by: "Lead Operator"
    };
  }
}

export async function fetchAnalyticsOverview(): Promise<AnalyticsOverviewData> {
  try {
    const res = await fetch(`${API_BASE}/analytics/overview`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch analytics");
    return await res.json();
  } catch (error) {
    console.warn("Using fallback analytics overview:", error);
    return initialMockAnalyticsOverview;
  }
}

export async function fetchPeopleTimeline(range: string = "today"): Promise<TimeSeriesPoint[]> {
  try {
    const res = await fetch(`${API_BASE}/analytics/people?range=${range}`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch people timeline");
    return await res.json();
  } catch (error) {
    // Generate fallback timeline
    const hours = [
      "00:00", "02:00", "04:00", "06:00", "08:00", "10:00",
      "12:00", "14:00", "16:00", "18:00", "20:00", "22:00"
    ];
    return hours.map((h, i) => {
      const p = Math.floor(20 + 45 * Math.sin((i / 12) * Math.PI) + (i % 3) * 5);
      return {
        time: h,
        people_count: Math.max(8, p),
        density_index: Number((p / 70).toFixed(2)),
        falls: i === 6 || i === 9 ? 1 : 0,
        zone_a: Math.floor(p * 0.38),
        zone_b: Math.floor(p * 0.28),
        zone_c: Math.floor(p * 0.20),
        zone_d: Math.floor(p * 0.14),
      };
    });
  }
}

export async function generateReport(title: string, reportType: string, dateRange: string): Promise<any> {
  try {
    const res = await fetch(`${API_BASE}/reports/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, report_type: reportType, date_range: dateRange }),
    });
    if (!res.ok) throw new Error("Failed to generate report");
    return await res.json();
  } catch (error) {
    console.warn("Using fallback generated report:", error);
    return {
      id: Math.floor(Math.random() * 1000),
      title: title || "CrowdSafe Operational Safety Report",
      report_type: reportType.toUpperCase(),
      generated_at: new Date().toISOString(),
      metrics: {
        executive_summary: {
          total_people_monitored: 3482,
          peak_crowd_concurrency: 87,
          confirmed_fall_events: 3,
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
        ]
      }
    };
  }
}

// --- VIDEO UPLOAD & REAL AI ANALYSIS API ---

export async function uploadVideoFile(
  file: File,
  onProgress?: (percentage: number) => void
): Promise<any> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE}/videos/upload`);

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const percent = Math.round((event.loaded / event.total) * 100);
          onProgress(percent);
        }
      };
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const json = JSON.parse(xhr.responseText);
          resolve(json);
        } catch (e) {
          reject(new Error("Invalid JSON response from server"));
        }
      } else {
        try {
          const errJson = JSON.parse(xhr.responseText);
          const detailMsg = extractErrorMessage(errJson, `Upload failed with status ${xhr.status}`);
          reject(new Error(detailMsg));
        } catch {
          reject(new Error(`Upload failed with status ${xhr.status}`));
        }
      }
    };

    xhr.onerror = () => reject(new Error("Network error during video upload. Please verify backend connectivity."));

    const formData = new FormData();
    formData.append("file", file);
    xhr.send(formData);
  });
}

function validateNumericVideoId(videoId: any): number {
  if (videoId === undefined || videoId === null || videoId === "") {
    throw new Error("Video ID is not available yet. Please wait for upload processing to finish.");
  }
  const num = Number(videoId);
  if (!Number.isInteger(num) || isNaN(num) || num <= 0) {
    throw new Error("Video ID is not available yet. Please wait for upload processing to finish.");
  }
  return num;
}

export async function startVideoAnalysis(videoId: number): Promise<any> {
  const validId = validateNumericVideoId(videoId);
  const res = await fetch(`${API_BASE}/videos/${validId}/process`, { method: "POST" });
  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    const msg = extractErrorMessage(errJson, `Failed to start video processing (HTTP ${res.status})`);
    throw new Error(msg);
  }
  return await res.json();
}

export async function pauseVideoAnalysis(videoId: number): Promise<any> {
  const validId = validateNumericVideoId(videoId);
  const res = await fetch(`${API_BASE}/videos/${validId}/pause`, { method: "POST" });
  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    const msg = extractErrorMessage(errJson, `Failed to pause video processing (HTTP ${res.status})`);
    throw new Error(msg);
  }
  return await res.json();
}

export async function stopVideoAnalysis(videoId: number): Promise<any> {
  const validId = validateNumericVideoId(videoId);
  const res = await fetch(`${API_BASE}/videos/${validId}/stop`, { method: "POST" });
  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    const msg = extractErrorMessage(errJson, `Failed to stop video processing (HTTP ${res.status})`);
    throw new Error(msg);
  }
  return await res.json();
}

export async function fetchVideoStatus(videoId: number): Promise<any> {
  const validId = validateNumericVideoId(videoId);
  const res = await fetch(`${API_BASE}/videos/${validId}/status`, { cache: "no-store" });
  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    const msg = extractErrorMessage(errJson, `Failed to fetch video status (HTTP ${res.status})`);
    throw new Error(msg);
  }
  return await res.json();
}

export async function fetchVideos(): Promise<any[]> {
  try {
    const res = await fetch(`${API_BASE}/videos`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch videos");
    return await res.json();
  } catch (error) {
    console.warn("Using fallback video list:", error);
    return [];
  }
}

export async function fetchVideoDetails(videoId: number): Promise<any> {
  const validId = validateNumericVideoId(videoId);
  const res = await fetch(`${API_BASE}/videos/${validId}`, { cache: "no-store" });
  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    const msg = extractErrorMessage(errJson, `Failed to fetch video details (HTTP ${res.status})`);
    throw new Error(msg);
  }
  return await res.json();
}

export async function deleteVideoRecord(videoId: number): Promise<any> {
  const validId = validateNumericVideoId(videoId);
  const res = await fetch(`${API_BASE}/videos/${validId}`, { method: "DELETE" });
  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    const msg = extractErrorMessage(errJson, `Failed to delete video (HTTP ${res.status})`);
    throw new Error(msg);
  }
  return await res.json();
}

export function getVideoStreamUrl(videoId: number, target: "original" | "processed" = "original"): string {
  try {
    const validId = validateNumericVideoId(videoId);
    return `${API_BASE}/videos/${validId}/stream?target=${target}`;
  } catch {
    return "";
  }
}

export function getProcessedVideoDownloadUrl(videoId: number): string {
  try {
    const validId = validateNumericVideoId(videoId);
    return `${API_BASE}/videos/${validId}/download/video`;
  } catch {
    return "";
  }
}

export function getReportJsonDownloadUrl(videoId: number): string {
  try {
    const validId = validateNumericVideoId(videoId);
    return `${API_BASE}/videos/${validId}/download/report/json`;
  } catch {
    return "";
  }
}

export function getReportMdDownloadUrl(videoId: number): string {
  try {
    const validId = validateNumericVideoId(videoId);
    return `${API_BASE}/videos/${validId}/download/report/md`;
  } catch {
    return "";
  }
}

