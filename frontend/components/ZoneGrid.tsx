"use client";

import { ZoneCard } from "./ZoneCard";
import { ZoneStatusData } from "@/types";

interface ZoneGridProps {
  zones?: {
    [key: string]: ZoneStatusData;
  };
}

const zoneNames: Record<string, string> = {
  A: "Main Entrance",
  B: "Central Plaza",
  C: "Escalator Corridor",
  D: "Exit Lobby",
};

export function ZoneGrid({ zones }: ZoneGridProps) {
  const keys = ["A", "B", "C", "D"];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {keys.map((key) => (
        <ZoneCard
          key={key}
          zoneKey={key}
          name={zoneNames[key] || `Sector ${key}`}
          data={zones?.[key]}
        />
      ))}
    </div>
  );
}
