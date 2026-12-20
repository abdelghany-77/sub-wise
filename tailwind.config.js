/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    screens: {
      xs: "480px",
      sm: "640px",
      md: "768px",
      lg: "1024px",
      xl: "1280px",
      "2xl": "1536px",
    },
    extend: {
      colors: {
        // Midnight Pro semantic tokens mapped to CSS variables
        bg: "rgb(var(--bg-rgb) / <alpha-value>)",
        card: "rgb(var(--card-rgb) / <alpha-value>)",
        border: "rgb(var(--border-rgb) / <alpha-value>)",
        ink: "rgb(var(--text-rgb) / <alpha-value>)",
        muted: "rgb(var(--muted-rgb) / <alpha-value>)",
        accent: "rgb(var(--accent-rgb) / <alpha-value>)",
        "on-accent": "rgb(var(--on-accent-rgb) / <alpha-value>)",
        up: "rgb(var(--up-rgb) / <alpha-value>)",
        down: "rgb(var(--down-rgb) / <alpha-value>)",

        // Aligned palette scales for existing utility classes
        blue: {
          50: "#EFF6FF",
          100: "#DBEAFE",
          200: "#BFDBFE",
          300: "#93C5FD",
          400: "#60A5FA",
          500: "#60A5FA",
          600: "#3B82F6",
          700: "#2563EB",
          800: "#1D4ED8",
          900: "#1E3A8A",
          950: "#172554",
        },
        emerald: {
          50: "#ECFDF5",
          100: "#D1FAE5",
          200: "#A7F3D0",
          300: "#6EE7B7",
          400: "#34D399",
          500: "#10B981",
          600: "#059669",
          700: "#047857",
          800: "#065F46",
          900: "#064E3B",
          950: "#022C22",
        },
        rose: {
          50: "#FFF1F2",
          100: "#FFE4E6",
          200: "#FECDD3",
          300: "#FDA4AF",
          400: "#FB7185",
          500: "#F43F5E",
          600: "#E11D48",
          700: "#BE123C",
          800: "#9F1239",
          900: "#881337",
          950: "#4C0519",
        },
        brand: {
          DEFAULT: "rgb(var(--accent-rgb) / <alpha-value>)",
          light: "#93C5FD",
          dark: "#3B82F6",
        },
        income: {
          DEFAULT: "rgb(var(--up-rgb) / <alpha-value>)",
          light: "#6EE7B7",
          dark: "#059669",
        },
        expense: {
          DEFAULT: "rgb(var(--down-rgb) / <alpha-value>)",
          light: "#FDA4AF",
          dark: "#E11D48",
        },
        surface: {
          50: "rgb(var(--bg-rgb) / <alpha-value>)",
          100: "rgb(var(--card-rgb) / <alpha-value>)",
          200: "rgb(var(--card-rgb) / <alpha-value>)",
          card: "rgb(var(--card-rgb) / <alpha-value>)",
          border: "rgb(var(--border-rgb) / <alpha-value>)",
        },
      },
      borderRadius: {
        card: "var(--radius)",
        "card-sm": "var(--radius-sm)",
        "card-lg": "var(--radius-lg)",
      },
      boxShadow: {
        glass: "none",
        glow: "none",
        "glow-income": "none",
        "glow-expense": "none",
      },
      fontFamily: {
        sans: ["Inter", "IBM Plex Sans Arabic", "system-ui", "-apple-system", "sans-serif"],
        mono: ["Inter", "IBM Plex Sans Arabic", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      animation: {
        "fade-in": "fadeIn 0.2s ease-out",
        "slide-up": "slideUp 0.25s ease-out",
        "pulse-soft": "pulseSoft 2s ease-in-out infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { transform: "translateY(12px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        pulseSoft: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.7" },
        },
      },
    },
  },
  plugins: [],
};
