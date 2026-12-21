import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "../../packages/ui-tokens/src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        surface: "var(--surface)",
        elev: "var(--elev)",
        line: "var(--line)",
        text: "var(--text)",
        muted: "var(--muted)",
        accent: {
          DEFAULT: "var(--accent)",
          hover: "var(--accent-hover)",
          soft: "var(--accent-soft)",
        },
        paper: "var(--paper)",
        ink: "var(--ink)",
        rule: "var(--rule)",
        "on-accent": "var(--on-accent)",
        glow: "var(--glow)",
        success: "var(--success)",
        warning: "var(--warning)",
        error: "var(--error)",
      },
      borderRadius: {
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        pill: "var(--radius-pill)",
      },
      fontFamily: {
        display: [
          "var(--font-display)",
          "Cormorant Garamond",
          "Georgia",
          "serif",
        ],
        body: ["var(--font-body)", "Inter", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "Space Mono", "JetBrains Mono", "monospace"],
      },
      boxShadow: {
        level0: "var(--shadow-level-0)",
        level1: "var(--shadow-level-1)",
        level2: "var(--shadow-level-2)",
        accent: "var(--shadow-accent)",
      },
      letterSpacing: {
        eyebrow: "0.22em",
        storymeta: "0.2em",
      },
    },
  },
  plugins: [],
};

export default config;
