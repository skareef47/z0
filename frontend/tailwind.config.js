/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./hooks/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: "#070B14",
        surface: {
          50: "#0F172A",
          100: "#131C31",
          200: "#1E293B",
          300: "#334155",
        },
        cyber: {
          cyan: "#00E5FF",
          blue: "#38BDF8",
          neon: "#00F0FF",
        },
        threat: {
          safe: "#10B981",     // Emerald Green
          warning: "#F59E0B",  // Amber Orange
          danger: "#EF4444",   // Crimson Red
        }
      },
      animation: {
        "pulse-fast": "pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "glow": "glow 2s ease-in-out infinite alternate",
        "radar": "radar 4s linear infinite",
      },
      keyframes: {
        glow: {
          "0%": { boxShadow: "0 0 10px rgba(239, 68, 68, 0.4)" },
          "100%": { boxShadow: "0 0 30px rgba(239, 68, 68, 0.9)" },
        },
        radar: {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        }
      }
    },
  },
  plugins: [],
};
