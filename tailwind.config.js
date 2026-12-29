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
        // Sovereign Ledger semantic tokens mapped to CSS variables
        bg: "rgb(var(--bg-rgb) / <alpha-value>)",
        surface: {
          DEFAULT: "rgb(var(--surface-rgb) / <alpha-value>)",
          card: "rgb(var(--card-rgb) / <alpha-value>)",
          border: "rgb(var(--border-rgb) / <alpha-value>)",
        },
        card: "rgb(var(--card-rgb) / <alpha-value>)",
        "card-elevated": "rgb(var(--card-elevated-rgb) / <alpha-value>)",
        border: "rgb(var(--border-rgb) / <alpha-value>)",
        "border-strong": "rgb(var(--border-strong-rgb) / <alpha-value>)",
        ink: "rgb(var(--text-rgb) / <alpha-value>)",
        muted: "rgb(var(--muted-rgb) / <alpha-value>)",
        accent: "rgb(var(--accent-rgb) / <alpha-value>)",
        "on-accent": "rgb(var(--on-accent-rgb) / <alpha-value>)",
        up: "rgb(var(--up-rgb) / <alpha-value>)",
        down: "rgb(var(--down-rgb) / <alpha-value>)",
        warn: "rgb(var(--warn-rgb) / <alpha-value>)",
        info: "rgb(var(--info-rgb) / <alpha-value>)",

        // Semantic brand aliases
        brand: {
          DEFAULT: "rgb(var(--accent-rgb) / <alpha-value>)",
          light: "rgb(var(--info-rgb) / <alpha-value>)",
          dark: "rgb(var(--accent-rgb) / <alpha-value>)",
        },
        income: {
          DEFAULT: "rgb(var(--up-rgb) / <alpha-value>)",
          light: "rgb(var(--up-rgb) / <alpha-value>)",
          dark: "rgb(var(--up-rgb) / <alpha-value>)",
        },
        expense: {
          DEFAULT: "rgb(var(--down-rgb) / <alpha-value>)",
          light: "rgb(var(--down-rgb) / <alpha-value>)",
          dark: "rgb(var(--down-rgb) / <alpha-value>)",
        },
      },
      borderRadius: {
        card: "var(--radius)",
        "card-sm": "var(--radius-sm)",
        "card-lg": "var(--radius-lg)",
      },
      boxShadow: {
        card: "var(--shadow-card)",
        modal: "var(--shadow-modal)",
      },
      opacity: {
        12: "0.12",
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
