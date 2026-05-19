import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        paniko: {
          DEFAULT: "#8003B0",
          light: "#9B3FD4",
          dark: "#5C0280",
          bg: "#FFFFFF",
          surface: "#FFFFFF",
          surface2: "#F5F5F7",
          border: "#E5E5EA",
          text: "#1D1D1F",
          muted: "#86868B",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      boxShadow: {
        'premium': '0 4px 24px rgba(0, 0, 0, 0.08), 0 0 40px rgba(128, 3, 176, 0.04)',
        'card': '0 2px 12px rgba(0, 0, 0, 0.06), 0 0 20px rgba(128, 3, 176, 0.02)',
        'glow': '0 0 20px rgba(128, 3, 176, 0.15)',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-in': 'slideIn 0.2s ease-out',
        'pulse-glow': 'pulseGlow 2s infinite',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { opacity: '0', transform: 'translateY(10px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        slideIn: { '0%': { opacity: '0', transform: 'translateX(-10px)' }, '100%': { opacity: '1', transform: 'translateX(0)' } },
        pulseGlow: { '0%, 100%': { boxShadow: '0 0 20px rgba(128, 3, 176, 0.2)' }, '50%': { boxShadow: '0 0 40px rgba(128, 3, 176, 0.4)' } },
      },
    },
  },
  plugins: [],
};

export default config;
