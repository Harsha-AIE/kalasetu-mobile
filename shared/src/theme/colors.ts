/**
 * Kala Katha palette. Values mirror design-concepts/v2/kala-katha/base.css (:root).
 * Screens should use the Kala Katha names. The older names further down are kept
 * as aliases so screens written against the previous palette still compile.
 */
export const Palette = {
  cream: '#F6EFE4',          // canvas
  creamDeep: '#EDE0CB',      // sunken panels, chapter bands
  paper: '#FFFBF4',          // cards
  maroon: '#5A1E12',         // identity, headings
  maroonSoft: '#7A2E1C',     // hover on maroon, gradients
  terracotta: '#B5482A',     // primary action
  terracottaDeep: '#8F3418', // action text on cream, pressed
  terracottaTint: '#FFF6F0', // selected radio / alert card fill
  marigold: '#FDBF0F',       // highlight fill only, dark text
  forest: '#1F6B4A',         // TRUST: protected, verified, authentic
  forestDeep: '#154D35',
  forestTint: '#DDEBE1',
  ink: '#2B1710',            // body text
  muted: '#6A5446',          // secondary text
  line: '#E0CFB6',
  inputBorder: '#A88F6F',
  amberTint: '#FFF0C7',
  amberInk: '#6E4300',
  amberLine: '#C99A2E',
  // Golden section panel (home feed blocks): pale cream → warm gold gradient.
  goldPanelTop: '#FBF2DC',
  goldPanelMid: '#F6E3B8',
  goldPanelBottom: '#EBCB86',
  goldPanelEdge: '#C39A3F',
  goldPanelHairline: 'rgba(122,84,20,0.22)',
  roseTint: '#F9DDD5',
  roseInk: '#8A2412',
  skyTint: '#E3ECF2',
  skyInk: '#254B63',
  focus: '#1B5FB3',
  disabledBg: '#E7DCCB',
  disabledText: '#6F5B4C',
  errorBg: '#FFF7F5',
  radioBorder: '#8B735F',
  onMaroon: '#F6E5CD',       // secondary text on maroon surfaces
  overlay: 'rgba(43,23,16,0.88)',
  white: '#FFFFFF',
} as const;

export type PaletteKey = keyof typeof Palette;

export const Colors = {
  ...Palette,

  // ---- Legacy aliases (previous palette names, now pointing at Kala Katha values) ----
  primary: Palette.terracotta,
  primaryDark: Palette.terracottaDeep,
  primaryLight: Palette.terracottaTint,
  secondary: Palette.maroon,
  secondaryMuted: Palette.maroonSoft,
  background: Palette.cream,
  surface: Palette.paper,
  border: Palette.line,
  cardShadow: Palette.maroon,
  success: Palette.forest,
  successLight: Palette.forestTint,
  warning: Palette.amberInk,
  warningLight: Palette.amberTint,
  danger: Palette.roseInk,
  dangerLight: Palette.roseTint,
  info: Palette.skyInk,
  infoLight: Palette.skyTint,
  textPrimary: Palette.ink,
  textSecondary: Palette.muted,
  textMuted: Palette.radioBorder,
  inputBg: Palette.white,
  goldStar: Palette.terracotta,
};

export type ColorKey = keyof typeof Colors;

/** Status pairs (background + text) from base.css badge classes. */
export const StatusColors = {
  verified: { bg: Palette.forestTint, fg: Palette.forestDeep },
  pending: { bg: Palette.amberTint, fg: Palette.amberInk },
  rejected: { bg: Palette.roseTint, fg: Palette.roseInk },
  transit: { bg: Palette.skyTint, fg: Palette.skyInk },
  placed: { bg: Palette.creamDeep, fg: Palette.maroon },
  held: { bg: Palette.maroon, fg: Palette.white },
  released: { bg: Palette.forest, fg: Palette.white },
  auth: { bg: Palette.marigold, fg: Palette.maroon },
} as const;

export type StatusTone = keyof typeof StatusColors;
