import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#1a2744",
          deep: "#0f1419",
          light: "#243656",
          800: "#162038",
          900: "#0d1520",
        },
        gold: {
          DEFAULT: "#c9a227",
          light: "#e0c36a",
          dark: "#9a7b1c",
          50: "#fbf6e8",
          100: "#f4e8c4",
          200: "#ead48f",
          300: "#e0c36a",
          400: "#c9a227",
          500: "#b8922e",
          600: "#9a7b1c",
          700: "#7a6116",
          800: "#5c4917",
          900: "#2e240b",
        },
        cream: {
          DEFAULT: "#f4efe4",
          light: "#faf7f1",
          dark: "#e4d9c6",
        },
        ink: {
          DEFAULT: "#1a2744",
          muted: "#4a5568",
          faint: "#6b7280",
        },
        paper: {
          DEFAULT: "#f4efe4",
          raised: "#faf7f1",
          rule: "#d9cdb8",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "Iowan Old Style", "Palatino Linotype", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      spacing: {
        18: "4.5rem",
        22: "5.5rem",
      },
      borderRadius: {
        file: "0.75rem",
      },
      boxShadow: {
        file: "0 1px 0 rgba(26, 39, 68, 0.06), 0 8px 24px rgba(15, 20, 25, 0.08)",
        stamp: "inset 0 0 0 1px rgba(201, 162, 39, 0.45)",
      },
      maxWidth: {
        case: "42rem",
        marketing: "72rem",
      },
    },
  },
  plugins: [],
};
export default config;
