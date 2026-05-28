import { Platform } from 'react-native';

export const Typography = {
  // Font Families
  families: {
    // Serif for high-end craft / brand identity titles (like "Tree of Life")
    serif: Platform.select({
      ios: 'Georgia',
      android: 'serif',
      default: 'serif'
    }),
    // Clean, scalable sans-serif for numbers, descriptions, filters, and form fields
    sans: Platform.select({
      ios: 'System',
      android: 'sans-serif',
      default: 'sans-serif'
    })
  },

  // Font Sizes
  sizes: {
    logo: 32,
    h1: 28,      // Details screen titles
    h2: 22,      // Standard section headings
    h3: 18,      // Card titles & subheaders
    body: 14,    // Default body descriptions
    bodySm: 12,  // Supporting details / minor metadata
    button: 16,  // Form submit CTAs
    caption: 10  // Tiny badges & timelines
  },

  // Line Heights
  lineHeights: {
    h1: 34,
    h2: 28,
    h3: 24,
    body: 20,
    bodySm: 16
  },

  // Font Weights
  weights: {
    light: '300' as const,
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const
  }
};
