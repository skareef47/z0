"use client";

import { useState } from "react";
import { Users, Search, Filter, ArrowUpDown, UserCheck, AlertTriangle, Eye } from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { useWebSocketMonitor } from "@/hooks/useWebSocketMonitor";
import { DetectedPerson } from "@/types";
import { cn, formatTime } from "@/lib/utils";

export default function PeopleTrackingPage() {
  const {
    telemetry,
    isDemoMode,
    selectedCameraId,
    changeCamera,
    toggleDemoMode,
    triggerTestFall,
  } = useWebSocketMonitor(1);

  const [searchId, setSearchId] = useState<string>("");
  const [selectedZone, setSelectedZone] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [activePersonModal, setActivePersonModal] = useState<DetectedPerson | null>(null);

  const people = telemetry.detected_people || [];

  const filteredPeople = people.filter((p) => {
    if (searchId && !p.person_id.toString().includes(searchId)) return false;
    if (selectedZone !== "ALL" && p.zone !== selectedZone) return false;
    if (selectedStatus !== "ALL" && p.status !== selectedStatus) return false;
    return true;
  });

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar isDemoMode={isDemoMode} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          title="MULTI-PERSON TRACKING INTELLIGENCE"
          selectedCameraId={selectedCameraId}
          onCameraChange={changeCamera}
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

          {/* Top Controls & Filter Bar */}
          <div className="rounded-2xl p-4 bg-surface-100/70 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              {/* Search by ID */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter by Person ID..."
                  value={searchId}
                  onChange={(e) => setSearchId(e.target.value)}
                  className="pl-9 pr-4 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 w-44"
                />
              </div>

              {/* Zone Filter */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-slate-400">Zone:</span>
                <select
                  value={selectedZone}
                  onChange={(e) => setSelectedZone(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-slate-200 focus:outline-none"
                >
                  <option value="ALL">All Zones</option>
                  <option value="A">Zone A</option>
                  <option value="B">Zone B</option>
                  <option value="C">Zone C</option>
                  <option value="D">Zone D</option>
                </select>
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-slate-400">Status:</span>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-slate-200 focus:outline-none"
                >
                  <option value="ALL">All States</option>
                  <option value="Walking">Walking</option>
                  <option value="Standing">Standing</option>
                  <option value="Possible Fall">Possible Fall</option>
                  <option value="Fallen">Fallen (Hazard)</option>
                </select>
              </div>
            </div>

            <div className="text-xs font-mono text-cyan-400 font-medium">
              Active Tracks: <span className="text-slate-100 font-bold">{filteredPeople.length}</span> / {people.length} Total
            </div>
          </div>

          {/* Tracking Table */}
          <div className="rounded-2xl bg-surface-100/70 border border-slate-800/80 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 uppercase tracking-wider">
                    <th className="py-3.5 px-4 font-semibold">Track ID</th>
                    <th className="py-3.5 px-4 font-semibold">Location Zone</th>
                    <th className="py-3.5 px-4 font-semibold">Posture / State</th>
                    <th className="py-3.5 px-4 font-semibold">Dwell Duration</th>
                    <th className="py-3.5 px-4 font-semibold">Detection Conf</th>
                    <th className="py-3.5 px-4 font-semibold">Bounding Box</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredPeople.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500 font-mono">
                        No active tracks matching current filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredPeople.map((person) => {
                      const isFallen = person.is_fallen || person.status === "Fallen";
                      const isPossibleFall = person.status === "Possible Fall";

                      return (
                        <tr
                          key={person.person_id}
                          className={cn(
                            "transition-colors hover:bg-slate-800/40",
                            isFallen
                              ? "bg-red-950/20 text-red-300 font-bold"
                              : isPossibleFall
                              ? "bg-amber-950/20 text-amber-300"
                              : "text-slate-300"
                          )}
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-cyan-400">ID #{person.person_id}</span>
                              {isFallen && (
                                <span className="h-2 w-2 rounded-full bg-red-500 animate-ping" />
                              )}
                              {isPossibleFall && (
                                <span className="h-2 w-2 rounded-full bg-amber-400" />
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-200">
                              Zone {person.zone}
                            </span>
                          </td>

                          <td className="py-3 px-4">
                            <span
                              className={cn(
                                "px-2 py-0.5 rounded-md font-semibold text-[11px] border inline-flex items-center gap-1",
                                isFallen
                                  ? "bg-red-500/20 text-red-400 border-red-500/40 animate-pulse"
                                  : isPossibleFall
                                  ? "bg-amber-500/20 text-amber-400 border-amber-500/40"
                                  : person.status === "Walking"
                                  ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/20"
                                  : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                              )}
                            >
                              {(isFallen || isPossibleFall) && <AlertTriangle className="w-3 h-3" />}
                              {person.status}
                            </span>
                          </td>

                          <td className="py-3 px-4 font-mono text-slate-400">
                            {formatTime(person.dwell_time_seconds)}
                          </td>

                          <td className="py-3 px-4 font-mono">
                            <div className="flex items-center gap-2">
                              <span className="text-slate-200">{Math.round(person.confidence * 100)}%</span>
                              <div className="w-12 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-cyan-400 rounded-full"
                                  style={{ width: `${person.confidence * 100}%` }}
                                />
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                            [{person.bbox.map((v) => Math.round(v)).join(", ")}]
                          </td>

                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => setActivePersonModal(person)}
                              className="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-cyan-400 hover:text-cyan-300 hover:border-cyan-500 transition-colors inline-flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Inspect</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Inspect Modal */}
          {activePersonModal && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="font-mono font-bold text-slate-100 text-sm">
                    Person Telemetry: ID #{activePersonModal.person_id}
                  </h3>
                  <button
                    onClick={() => setActivePersonModal(null)}
                    className="text-slate-400 hover:text-slate-200 font-mono text-sm"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-2 text-xs font-mono text-slate-300">
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">Zone Assignment:</span>
                    <span className="text-cyan-400 font-bold">Zone {activePersonModal.zone}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">Movement Status:</span>
                    <span className="text-emerald-400 font-bold">{activePersonModal.status}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">Fall State:</span>
                    <span className={activePersonModal.is_fallen ? "text-red-400 font-bold" : "text-slate-400"}>
                      {activePersonModal.is_fallen ? "CONFIRMED FALL" : "Normal Posture"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">Time in Scene:</span>
                    <span>{formatTime(activePersonModal.dwell_time_seconds)}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-400">Bounding Box:</span>
                    <span className="text-slate-400">[{activePersonModal.bbox.map((v) => Math.round(v)).join(", ")}]</span>
                  </div>
                </div>

                <button
                  onClick={() => setActivePersonModal(null)}
                  className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-xs font-bold transition-colors"
                >
                  Close Inspection
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
