export const typography = {
  fonts: {
    display: '"Inter Tight", "Inter", system-ui, sans-serif',
    body: '"Inter", system-ui, -apple-system, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, monospace',
  },
  weights: {
    regular: "400",
    medium: "500",
    semibold: "600",
  },
  roles: {
    hero: {
      fontFamily: '"Inter Tight", "Inter", system-ui, sans-serif',
      fontWeight: "500",
      fontSize: "clamp(40px, 4.6vw, 60px)",
      lineHeight: "1.02",
      letterSpacing: "-0.05em",
    },
    heading: {
      fontFamily: '"Inter Tight", "Inter", system-ui, sans-serif',
      fontWeight: "500",
      fontSize: "40px",
      lineHeight: "1.1",
      letterSpacing: "-0.025em",
    },
    cardTitle: {
      fontFamily: '"Inter Tight", "Inter", system-ui, sans-serif',
      fontWeight: "600",
      fontSize: "24px",
      lineHeight: "1.2",
      letterSpacing: "0",
    },
    body: {
      fontFamily: '"Inter", system-ui, sans-serif',
      fontWeight: "400",
      fontSize: "16px",
      lineHeight: "28px",
    },
    label: {
      fontFamily: '"Inter", system-ui, sans-serif',
      fontWeight: "500",
      fontSize: "13px",
      lineHeight: "1.4",
    },
    storyMeta: {
      fontFamily: '"JetBrains Mono", ui-monospace, monospace',
      fontWeight: "400",
      fontSize: "12px",
      lineHeight: "1.4",
      letterSpacing: "0",
      textTransform: "none",
    },
  },
} as const;
