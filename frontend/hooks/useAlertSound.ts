"use client";

import { useRef, useState, useCallback } from "react";

export function useAlertSound() {
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playChime = useCallback((frequency: number = 880, duration: number = 0.25, type: OscillatorType = "sine") => {
    if (isMuted || typeof window === "undefined") return;

    try {
      if (!audioCtxRef.current) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          audioCtxRef.current = new AudioContextClass();
        }
      }

      const ctx = audioCtxRef.current;
      if (!ctx) return;

      if (ctx.state === "suspended") {
        ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(frequency, ctx.currentTime);

      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (e) {
      console.warn("Audio Context playback error:", e);
    }
  }, [isMuted]);

  const playCriticalFallAlarm = useCallback(() => {
    if (isMuted) return;
    playChime(950, 0.18, "sawtooth");
    setTimeout(() => playChime(720, 0.28, "triangle"), 150);
  }, [isMuted, playChime]);

  const playWarningChime = useCallback(() => {
    if (isMuted) return;
    playChime(640, 0.20, "sine");
  }, [isMuted, playChime]);

  return {
    isMuted,
    setIsMuted,
    playCriticalFallAlarm,
    playWarningChime,
  };
}
