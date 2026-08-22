export function downloadCSV(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function formatReportToCSV(report: any): string {
  const lines: string[] = [];
  lines.push("CROWDSAFE AI - OPERATIONAL SAFETY AUDIT REPORT");
  lines.push(`Title,${report.title || "Safety Report"}`);
  lines.push(`Type,${report.report_type || "Daily"}`);
  lines.push(`Generated At,${report.generated_at || new Date().toISOString()}`);
  lines.push("");

  const summary = report.metrics?.executive_summary || {};
  lines.push("EXECUTIVE SUMMARY");
  lines.push("Metric,Value");
  for (const [k, v] of Object.entries(summary)) {
    lines.push(`${k.replace(/_/g, " ").toUpperCase()},${v}`);
  }
  lines.push("");

  const zones = report.metrics?.zone_breakdown || [];
  lines.push("ZONE BREAKDOWN");
  lines.push("Zone,Total Traffic,Peak Occupancy,Danger Incidents,Status");
  for (const z of zones) {
    lines.push(`"${z.zone}",${z.total_traffic},${z.peak_occupancy},${z.danger_incidents},${z.status}`);
  }

  return lines.join("\n");
}
