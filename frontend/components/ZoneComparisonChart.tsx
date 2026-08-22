"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  Cell,
} from "recharts";

const defaultZoneComparison = [
  { zone: "Zone A (Entrance)", capacity: 30, current: 28, average: 22 },
  { zone: "Zone B (Plaza)", capacity: 25, current: 18, average: 15 },
  { zone: "Zone C (Escalator)", capacity: 20, current: 12, average: 11 },
  { zone: "Zone D (Exit)", capacity: 15, current: 7, average: 6 },
];

export function ZoneComparisonChart({ data = defaultZoneComparison }: { data?: any[] }) {
  return (
    <div className="rounded-2xl p-5 bg-surface-100/70 backdrop-blur-md border border-slate-800/80">
      <div className="flex items-center justify-between pb-3 border-b border-slate-800/80 mb-4">
        <h3 className="text-sm font-bold font-mono text-slate-100 uppercase tracking-wider">
          Zone Capacity vs Current Occupancy
        </h3>
        <span className="text-xs font-mono text-cyan-400">Sector Analysis</span>
      </div>

      <div style={{ width: "100%", height: 260 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
            <XAxis dataKey="zone" stroke="#64748B" fontSize={10} tickLine={false} />
            <YAxis stroke="#64748B" fontSize={11} tickLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0B1220",
                borderColor: "#334155",
                borderRadius: "12px",
                fontFamily: "monospace",
                fontSize: "12px",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "11px", fontFamily: "monospace", paddingTop: "8px" }} />
            <Bar dataKey="capacity" name="Max Safety Limit" fill="#334155" radius={[4, 4, 0, 0]} />
            <Bar dataKey="current" name="Live Occupants" fill="#00E5FF" radius={[4, 4, 0, 0]}>
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.current >= entry.capacity * 0.85 ? "#EF4444" : entry.current >= entry.capacity * 0.6 ? "#F59E0B" : "#00E5FF"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
