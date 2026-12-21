export const spacing = {
  scale: [4, 8, 12, 16, 24, 32, 40, 56, 72, 96] as const,
  sectionGap: 72,
  sectionGapMobile: 40,
  cardPadding: 24,
  layout: {
    contentMaxWidth: 1240,
    pagePaddingDesktop: 40,
    pagePaddingMobile: 20,
    touchTarget: 44,
  },
  radius: {
    rule: 2,
    sm: 12,
    md: 18,
    lg: 18,
    pill: 999,
  },
  elevation: {
    level0: "none",
    level1: "0 24px 40px -12px rgba(0, 0, 0, 0.7)",
    level2: "0 40px 80px -20px rgba(0, 0, 0, 0.65)",
    accentGlow: "0 10px 30px -8px var(--accent)",
  },
} as const;
