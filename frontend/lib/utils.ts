import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export function formatUptime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${hrs}h ${mins}m ${secs}s`;
}

export function getThreatColor(status: string) {
  switch (status?.toUpperCase()) {
    case "DANGER":
    case "CRITICAL":
      return {
        bg: "bg-red-500/10",
        border: "border-red-500/30",
        text: "text-red-400",
        glow: "shadow-[0_0_15px_rgba(239,68,68,0.4)]",
        badge: "bg-red-500 text-white",
      };
    case "WARNING":
    case "HIGH":
      return {
        bg: "bg-amber-500/10",
        border: "border-amber-500/30",
        text: "text-amber-400",
        glow: "shadow-[0_0_15px_rgba(245,158,11,0.3)]",
        badge: "bg-amber-500 text-black",
      };
    case "SAFE":
    case "NORMAL":
    default:
      return {
        bg: "bg-emerald-500/10",
        border: "border-emerald-500/30",
        text: "text-emerald-400",
        glow: "shadow-[0_0_15px_rgba(16,185,129,0.2)]",
        badge: "bg-emerald-500 text-white",
      };
  }
}

/**
 * Safely extracts a clean human-readable error message from any error,
 * FastAPI JSON response, validation error array, Axios/fetch error, or unknown object.
 * Guaranteed to NEVER return "[object Object]".
 */
export function extractErrorMessage(
  error: unknown,
  fallbackMessage = "An unexpected error occurred"
): string {
  if (!error) return fallbackMessage;

  if (typeof error === "string") {
    const trimmed = error.trim();
    if (trimmed && trimmed !== "[object Object]") {
      return trimmed;
    }
    return fallbackMessage;
  }

  if (error instanceof Error) {
    if (error.message && typeof error.message === "string") {
      const trimmed = error.message.trim();
      if (trimmed && trimmed !== "[object Object]") {
        return trimmed;
      }
    }
  }

  if (typeof error === "object") {
    const obj = error as Record<string, any>;

    // Handle FastAPI detail field: e.g. { detail: "..." } or { detail: [{ loc: [...], msg: "..." }] }
    if (obj.detail) {
      if (typeof obj.detail === "string") {
        const trimmed = obj.detail.trim();
        if (trimmed && trimmed !== "[object Object]") return trimmed;
      }
      if (Array.isArray(obj.detail)) {
        const msgs = obj.detail
          .map((d: any) => {
            if (typeof d === "string") return d;
            if (d && typeof d === "object") {
              const field = Array.isArray(d.loc)
                ? d.loc.filter((l: any) => l !== "body").join(".")
                : "";
              return field ? `${field}: ${d.msg || JSON.stringify(d)}` : d.msg || JSON.stringify(d);
            }
            return String(d);
          })
          .filter(Boolean);
        if (msgs.length > 0) return msgs.join("; ");
      }
      if (typeof obj.detail === "object") {
        return obj.detail.message || obj.detail.msg || JSON.stringify(obj.detail);
      }
    }

    // Handle standard message or error fields
    if (obj.message && typeof obj.message === "string" && obj.message.trim() !== "[object Object]") {
      return obj.message.trim();
    }

    if (obj.error) {
      if (typeof obj.error === "string" && obj.error.trim() !== "[object Object]") {
        return obj.error.trim();
      }
      if (typeof obj.error === "object" && obj.error.message) {
        return String(obj.error.message);
      }
    }

    if (obj.errors && Array.isArray(obj.errors)) {
      const msgs = obj.errors
        .map((e: any) => (typeof e === "string" ? e : e.message || JSON.stringify(e)))
        .filter(Boolean);
      if (msgs.length > 0) return msgs.join("; ");
    }

    if (obj.statusText && typeof obj.statusText === "string") {
      return `Server Error: ${obj.statusText}`;
    }

    // Try JSON serialization safely
    try {
      const jsonStr = JSON.stringify(obj);
      if (jsonStr && jsonStr !== "{}" && jsonStr !== "[]") {
        return jsonStr;
      }
    } catch {
      // ignore
    }
  }

  try {
    const str = String(error);
    if (str && str !== "[object Object]") {
      return str;
    }
  } catch {
    // ignore
  }

  return fallbackMessage;
}

