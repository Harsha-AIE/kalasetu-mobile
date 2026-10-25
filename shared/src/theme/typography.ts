import { TextStyle } from 'react-native';

/**
 * Kala Katha type: Fraunces (serif, titles, prices) + Mukta (sans, body, UI).
 * Android needs one fontFamily per weight, so always go through `font()`
 * instead of combining a family with `fontWeight`.
 */
export type FontFamilyKind = 'serif' | 'sans';
export type FontWeight = 400 | 500 | 600 | 700;

export const FontFiles = {
  serif: {
    400: 'Fraunces_400Regular',
    500: 'Fraunces_600SemiBold', // Fraunces 500 is not loaded; nearest is 600
    600: 'Fraunces_600SemiBold',
    700: 'Fraunces_700Bold',
  },
  serifItalic: {
    400: 'Fraunces_400Regular_Italic',
    500: 'Fraunces_600SemiBold_Italic',
    600: 'Fraunces_600SemiBold_Italic',
    700: 'Fraunces_600SemiBold_Italic',
  },
  sans: {
    400: 'Mukta_400Regular',
    500: 'Mukta_500Medium',
    600: 'Mukta_600SemiBold',
    700: 'Mukta_700Bold',
  },
} as const;

/** Returns the style for a family + weight, e.g. `font('serif', 600)`. */
export const font = (family: FontFamilyKind, weight: FontWeight = 400, italic = false): TextStyle => {
  if (family === 'serif') {
    return { fontFamily: italic ? FontFiles.serifItalic[weight] : FontFiles.serif[weight] };
  }
  // Mukta has no italic; fall back to synthesised italic.
  return italic
    ? { fontFamily: FontFiles.sans[weight], fontStyle: 'italic' }
    : { fontFamily: FontFiles.sans[weight] };
};

export const Typography = {
  families: {
    serif: FontFiles.serif[600],
    serifRegular: FontFiles.serif[400],
    serifItalic: FontFiles.serifItalic[400],
    sans: FontFiles.sans[400],
    sansMedium: FontFiles.sans[500],
    sansSemibold: FontFiles.sans[600],
    sansBold: FontFiles.sans[700],
  },

  // Font sizes (legacy names kept, values tuned to the Kala Katha mobile screens)
  sizes: {
    logo: 32,
    display: 28, // .ttl-xl
    h1: 24,
    h2: 19,      // .h2s, app bar title
    h3: 16,      // .h3s
    bodyLg: 16,
    body: 15,
    bodySm: 13.5, // .sm-t
    button: 16,
    label: 14.5,
    caption: 12.5,
    micro: 11.5,
  },

  lineHeights: {
    display: 31,
    h1: 28,
    h2: 24,
    h3: 21,
    bodyLg: 24,
    body: 22,
    bodySm: 19,
    caption: 17,
  },

  // Legacy weights. Prefer font(family, weight) for new code.
  weights: {
    light: '300' as const,
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
};
