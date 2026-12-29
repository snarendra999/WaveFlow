/**
 * Central design tokens for Weave.
 * Deep indigo warp background, turmeric-gold weft highlight, cyan-to-purple login accent.
 * High-contrast light mode default with optional dark mode.
 */
export const themeTokens = {
  colors: {
    indigoDeep: '#1A1B4B',
    indigoMid: '#27296D',
    turmericGold: '#F59E0B',
    turmericGoldDark: '#D97706',
    turmericSoft: '#FEF3C7',
    cyanAccent: '#06B6D4',
    purpleAccent: '#7C3AED',
    loginGradient: 'linear-gradient(135deg, #06B6D4 0%, #7C3AED 100%)',
    light: {
      bg: '#F8FAFC',
      surface: '#FFFFFF',
      surfaceMuted: '#F1F5F9',
      text: '#0F172A',
      textMuted: '#475569',
      border: '#CBD5E1',
      success: '#15803D',
      successBg: '#DCFCE7',
      danger: '#B91C1C',
      dangerBg: '#FEE2E2',
      warning: '#B45309',
      warningBg: '#FEF3C7',
    },
    dark: {
      bg: '#0B0D24',
      surface: '#14173D',
      surfaceMuted: '#1E2252',
      text: '#F8FAFC',
      textMuted: '#CBD5E1',
      border: '#334155',
      success: '#4ADE80',
      successBg: '#14532D',
      danger: '#F87171',
      dangerBg: '#7F1D1D',
      warning: '#FBBF24',
      warningBg: '#78350F',
    },
  },
  touchTargetMinPx: 48,
  fonts: {
    sans: "'Plus Jakarta Sans', 'Noto Sans Telugu', system-ui, -apple-system, sans-serif",
    telugu: "'Noto Sans Telugu', 'Plus Jakarta Sans', system-ui, sans-serif",
  },
} as const;

export type ThemeMode = 'light' | 'dark';
