"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { MonitorTelemetry } from "@/types";
import { generateSyntheticTelemetry } from "@/lib/mockData";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000/ws/monitor";
const FORCE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK_DATA === "true";

export function useWebSocketMonitor(initialCameraId: number = 1) {
  const [telemetry, setTelemetry] = useState<MonitorTelemetry>(() => generateSyntheticTelemetry(0, false));
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(FORCE_MOCK);
  const [selectedCameraId, setSelectedCameraId] = useState<number>(initialCameraId);
  const [connectionStatus, setConnectionStatus] = useState<"connected" | "connecting" | "demo_mode">("connecting");

  const socketRef = useRef<WebSocket | null>(null);
  const mockIntervalRef = useRef<any>(null);
  const tickRef = useRef<number>(0);
  const isDemoRef = useRef<boolean>(isDemoMode);

  // Keep ref in sync
  isDemoRef.current = isDemoMode;

  // Setup client-side simulation timer
  const startSimulation = useCallback(() => {
    if (mockIntervalRef.current) clearInterval(mockIntervalRef.current);
    setIsDemoMode(true);
    setConnectionStatus("demo_mode");

    mockIntervalRef.current = setInterval(() => {
      tickRef.current += 1;
      // Trigger a periodic fall scenario every ~45 ticks for 15 seconds
      const cycle = tickRef.current % 45;
      const isFall = cycle >= 18 && cycle <= 32;
      const data = generateSyntheticTelemetry(tickRef.current, isFall);
      data.camera_id = selectedCameraId;
      setTelemetry(data);
    }, 600);
  }, [selectedCameraId]);

  // Connect to live FastAPI WebSocket
  const connectWebSocket = useCallback(() => {
    if (FORCE_MOCK || isDemoRef.current) {
      startSimulation();
      return;
    }

    try {
      setConnectionStatus("connecting");
      const ws = new WebSocket(WS_URL);
      socketRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        setIsDemoMode(false);
        setConnectionStatus("connected");
        if (mockIntervalRef.current) {
          clearInterval(mockIntervalRef.current);
          mockIntervalRef.current = null;
        }
        ws.send(JSON.stringify({ command: "set_camera", camera_id: selectedCameraId }));
      };

      ws.onmessage = (event) => {
        try {
          const data: MonitorTelemetry = JSON.parse(event.data);
          if (data.status) {
            if (!data.detected_people && data.detections) {
              data.detected_people = data.detections;
            }
            if (data.mode === "DEMO") {
              setIsDemoMode(true);
            } else if (data.mode === "LIVE" || data.mode === "LIVE_AI") {
              setIsDemoMode(false);
            }
            setTelemetry(data);
          }
        } catch (e) {
          console.error("Error parsing WS telemetry:", e);
        }
      };

      ws.onerror = (err) => {
        console.warn("WebSocket connection error. Switching to Demo Simulator:", err);
        ws.close();
      };

      ws.onclose = () => {
        setIsConnected(false);
        // Fall back to demo mode if server is not reachable
        if (!isDemoRef.current) {
          startSimulation();
        }
      };
    } catch (err) {
      console.warn("WebSocket init failed. Starting demo simulation.", err);
      startSimulation();
    }
  }, [startSimulation, selectedCameraId]);

  useEffect(() => {
    connectWebSocket();

    return () => {
      if (socketRef.current) {
        socketRef.current.close();
      }
      if (mockIntervalRef.current) {
        clearInterval(mockIntervalRef.current);
      }
    };
  }, [connectWebSocket]);

  const changeCamera = (camId: number) => {
    setSelectedCameraId(camId);
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ command: "set_camera", camera_id: camId }));
    }
  };

  const toggleDemoMode = (enableDemo: boolean) => {
    setIsDemoMode(enableDemo);
    if (enableDemo) {
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({ command: "set_mode", mode: "demo" }));
      } else {
        startSimulation();
      }
    } else {
      if (mockIntervalRef.current) {
        clearInterval(mockIntervalRef.current);
        mockIntervalRef.current = null;
      }
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({ command: "set_mode", mode: "live" }));
      } else {
        connectWebSocket();
      }
    }
  };

  const triggerTestFall = () => {
    const data = generateSyntheticTelemetry(tickRef.current + 1, true);
    data.camera_id = selectedCameraId;
    setTelemetry(data);
  };

  return {
    telemetry,
    isConnected,
    isDemoMode,
    connectionStatus,
    selectedCameraId,
    changeCamera,
    toggleDemoMode,
    triggerTestFall,
  };
}
