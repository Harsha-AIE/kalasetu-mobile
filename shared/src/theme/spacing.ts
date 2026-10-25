import { Platform, ViewStyle } from 'react-native';

/** Kala Katha spacing scale: 4 / 8 / 12 / 16 / 24 / 32 / 48 / 72 (base.css --s1..--s8). */
export const Space = {
  s1: 4,
  s2: 8,
  s3: 12,
  s4: 16,
  s5: 24,
  s6: 32,
  s7: 48,
  s8: 72,
} as const;

/** Corner radii (base.css --r-sm / --r-md / --r-lg / --r-pill). */
export const Radius = {
  sm: 8,
  md: 14,
  lg: 22,
  pill: 999,
} as const;

export const Spacing = {
  ...Space,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,

  // Sizing helpers (legacy names)
  borderRadiusSm: Radius.sm,
  borderRadiusMd: Radius.md,
  borderRadiusLg: Radius.lg,
  borderRadiusRound: Radius.pill,

  // Layout sizing
  cardPadding: 16,
  containerPadding: 16,
  dividerHeight: 1,

  /** Minimum touch target. Artist app uses `touchArtist`. */
  touch: 48,
  touchArtist: 56,
};

/** Soft maroon shadow, the RN version of base.css --shadow. */
export const Shadow: { soft: ViewStyle; none: ViewStyle; lifted: ViewStyle } = {
  soft: Platform.select<ViewStyle>({
    android: { elevation: 3, shadowColor: '#5A1E12' },
    default: {
      shadowColor: '#5A1E12',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.1,
      shadowRadius: 14,
    },
  }) as ViewStyle,
  lifted: Platform.select<ViewStyle>({
    android: { elevation: 8, shadowColor: '#5A1E12' },
    default: {
      shadowColor: '#5A1E12',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.18,
      shadowRadius: 24,
    },
  }) as ViewStyle,
  none: { elevation: 0, shadowOpacity: 0 },
};
