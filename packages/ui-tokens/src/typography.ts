export const typography = {
  fonts: {
    display: '"Cormorant Garamond", Georgia, serif',
    body: '"Inter", system-ui, -apple-system, sans-serif',
    mono: '"JetBrains Mono", "Space Mono", monospace',
  },
  weights: {
    regular: "400",
    medium: "500",
    semibold: "600",
    bold: "700",
  },
  roles: {
    hero: {
      fontFamily: '"Cormorant Garamond", Georgia, serif',
      fontWeight: "500",
      fontSize: "clamp(32px, 4.6vw, 56px)",
      lineHeight: "0.98",
      letterSpacing: "-0.01em",
    },
    heading: {
      fontFamily: '"Cormorant Garamond", Georgia, serif',
      fontWeight: "500",
      fontSize: "40px",
      lineHeight: "1.02",
    },
    cardTitle: {
      fontFamily: '"Cormorant Garamond", Georgia, serif',
      fontWeight: "600",
      fontSize: "28px",
      lineHeight: "1.1",
    },
    body: {
      fontFamily: '"Inter", system-ui, sans-serif',
      fontWeight: "400",
      fontSize: "15px",
      lineHeight: "1.5",
    },
    label: {
      fontFamily: '"Inter", system-ui, sans-serif',
      fontWeight: "600",
      fontSize: "13px",
      lineHeight: "1.4",
    },
    storyMeta: {
      fontFamily: '"Inter", system-ui, sans-serif',
      fontWeight: "400",
      fontSize: "11px",
      letterSpacing: "0.2em",
      textTransform: "uppercase",
    },
  },
} as const;
