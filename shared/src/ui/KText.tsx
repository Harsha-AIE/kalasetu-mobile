import React from 'react';
import { StyleSheet, Text, TextProps, TextStyle } from 'react-native';
import { Colors, ColorKey } from '../theme/colors';
import { font } from '../theme/typography';

export type KTextVariant =
  | 'display'   // 28 serif 600 maroon (.ttl-xl)
  | 'h1'        // 24 serif 600 maroon
  | 'h2'        // 19 serif 600 maroon (.h2s, app bar title)
  | 'h3'        // 16 serif 600 maroon (.h3s)
  | 'body'      // 15 sans ink
  | 'bodyLg'    // 16 sans ink
  | 'bodySm'    // 14 sans ink
  | 'caption'   // 13.5 sans muted (.sm-t)
  | 'label'     // 14.5 sans 600 maroon (field label)
  | 'micro'     // 12 sans 600 muted (tab labels, tiny meta)
  | 'price'     // 19 serif 600 maroon
  | 'priceLg'   // 32 serif 600 maroon (artwork detail)
  | 'eyebrow'   // 12 sans 600 uppercase marigold, tracked
  | 'chapter'   // 15 serif italic terracotta-deep
  | 'quote';    // 18 serif italic maroon

const VARIANTS: Record<KTextVariant, TextStyle> = {
  display: { ...font('serif', 600), fontSize: 28, lineHeight: 31, color: Colors.maroon },
  h1: { ...font('serif', 600), fontSize: 24, lineHeight: 28, color: Colors.maroon },
  h2: { ...font('serif', 600), fontSize: 19, lineHeight: 24, color: Colors.maroon },
  h3: { ...font('serif', 600), fontSize: 16, lineHeight: 21, color: Colors.maroon },
  body: { ...font('sans', 400), fontSize: 15, lineHeight: 22, color: Colors.ink },
  bodyLg: { ...font('sans', 400), fontSize: 16, lineHeight: 24, color: Colors.ink },
  bodySm: { ...font('sans', 400), fontSize: 14, lineHeight: 20, color: Colors.ink },
  caption: { ...font('sans', 400), fontSize: 13.5, lineHeight: 19, color: Colors.muted },
  label: { ...font('sans', 600), fontSize: 14.5, lineHeight: 20, color: Colors.maroon },
  micro: { ...font('sans', 600), fontSize: 12, lineHeight: 15, color: Colors.muted },
  price: { ...font('serif', 600), fontSize: 19, lineHeight: 24, color: Colors.maroon },
  priceLg: { ...font('serif', 600), fontSize: 32, lineHeight: 38, color: Colors.maroon },
  eyebrow: {
    ...font('sans', 600),
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: Colors.marigold,
  },
  chapter: { ...font('serif', 400, true), fontSize: 15, lineHeight: 20, color: Colors.terracottaDeep },
  quote: { ...font('serif', 400, true), fontSize: 18, lineHeight: 24, color: Colors.maroon },
};

export interface KTextProps extends TextProps {
  variant?: KTextVariant;
  /** A palette key (`'forestDeep'`) or any colour string. */
  color?: ColorKey | string;
  /** Override the weight while keeping the variant's family. */
  weight?: 400 | 500 | 600 | 700;
  center?: boolean;
  right?: boolean;
  strike?: boolean;
  children?: React.ReactNode;
}

const resolveColor = (c?: string) =>
  c ? ((Colors as Record<string, string>)[c] ?? c) : undefined;

export const KText: React.FC<KTextProps> = ({
  variant = 'body',
  color,
  weight,
  center,
  right,
  strike,
  style,
  children,
  ...rest
}) => {
  const base = VARIANTS[variant];
  const isSerif = typeof base.fontFamily === 'string' && base.fontFamily.startsWith('Fraunces');
  const isItalic = typeof base.fontFamily === 'string' && base.fontFamily.endsWith('Italic');
  return (
    <Text
      {...rest}
      style={[
        base,
        weight ? font(isSerif ? 'serif' : 'sans', weight, isItalic) : null,
        color ? { color: resolveColor(color) } : null,
        center && styles.center,
        right && styles.right,
        strike && styles.strike,
        style,
      ]}
    >
      {children}
    </Text>
  );
};

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  right: { textAlign: 'right' },
  strike: { textDecorationLine: 'line-through' },
});
