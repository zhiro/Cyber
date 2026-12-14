// Palette in the style of the kolt UI (dark, slate borders, blue accent).
export const COLOR = {
  BACKGROUND: '#141414',
  SURFACE: '#1d1d1b',
  BORDER: '#3d454d',
  BORDER_HOVER: '#535c67',
  DARKSLATEGRAY: '#3d454d',
  BLUEGRAY: '#8b9bb0',
  LIGHTGRAY: '#d6dbe1',
  SILVERGRAY: '#9aa3ad',
  GRAY: '#262a2f',
  ACCENT: '#4a96e5',
  ACCENT_HOVER: '#6baaf0',
  ACCENT_BG: 'rgba(74, 150, 229, 0.16)',
  ACCENT_BG_HOVER: 'rgba(74, 150, 229, 0.26)',
  BOOTSTRAPGREEN: '#198754',
  WARNING: '#f0a33a',
  WARNING_BG: 'rgba(240, 163, 58, 0.14)',
  HIGHLIGHT: 'rgba(240, 200, 60, 0.35)',
} as const;

// Per entity type accent, used by TypeChip.
export const TYPE_COLOR: Record<string, string> = {
  ip: '#4fb3e8',
  domain: '#5cc48a',
  email: '#e27fb4',
  handle: '#a78bfa',
  wallet: '#e8b04f',
  alias: '#f08a5d',
};
