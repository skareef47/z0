"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { TimeSeriesPoint } from "@/types";

interface PeopleTimelineChartProps {
  data: TimeSeriesPoint[];
  title?: string;
  height?: number;
}

export function PeopleTimelineChart({
  data,
  title = "Real-Time Crowd Flow & People Counting Timeline",
  height = 260,
}: PeopleTimelineChartProps) {
  return (
    <div className="rounded-2xl p-5 bg-surface-100/70 backdrop-blur-md border border-slate-800/80">
      <div className="flex items-center justify-between pb-3 border-b border-slate-800/80 mb-4">
        <h3 className="text-sm font-bold font-mono text-slate-100 uppercase tracking-wider">
          {title}
        </h3>
        <span className="text-xs font-mono text-cyan-400">Live 24h Sensor Series</span>
      </div>

      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="cyanGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#00E5FF" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#00E5FF" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="purpleGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#818CF8" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#818CF8" stopOpacity={0.0} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
            <XAxis dataKey="time" stroke="#64748B" fontSize={11} tickLine={false} />
            <YAxis stroke="#64748B" fontSize={11} tickLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0B1220",
                borderColor: "#334155",
                borderRadius: "12px",
                boxShadow: "0 10px 25px rgba(0,0,0,0.5)",
                fontFamily: "monospace",
                fontSize: "12px",
              }}
              labelStyle={{ color: "#38BDF8", fontWeight: "bold" }}
            />
            <Legend
              wrapperStyle={{ fontSize: "11px", fontFamily: "monospace", paddingTop: "8px" }}
            />
            <Area
              type="monotone"
              dataKey="people_count"
              name="Total People"
              stroke="#00E5FF"
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#cyanGradient)"
            />
            <Area
              type="monotone"
              dataKey="zone_a"
              name="Zone A (Entrance)"
              stroke="#818CF8"
              strokeWidth={1.5}
              fillOpacity={1}
              fill="url(#purpleGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
