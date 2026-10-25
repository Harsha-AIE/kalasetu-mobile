import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { Colors } from '../theme/colors';
import { Radius, Shadow } from '../theme/spacing';
import { font } from '../theme/typography';
import { Icon, IconName } from './icons/Icon';

export type ButtonVariant =
  | 'primary'   // terracotta, white text
  | 'trust'     // forest, white text (pay, verify, release)
  | 'secondary' // maroon outline
  | 'ghost'     // no fill, terracotta-deep text
  | 'cream'     // cream fill, maroon text (on maroon cards)
  | 'danger'    // rose outline
  // legacy names
  | 'outline'
  | 'text';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'big';

export interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  /** sm 44px · md 48px · lg 56px · big 64px (artist primary actions). */
  size?: ButtonSize;
  /** Second line under the title (`.btn-2 .hi`). */
  subtitle?: string;
  icon?: IconName;
  iconRight?: IconName;
  /** Full width. */
  block?: boolean;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

const LEGACY: Partial<Record<ButtonVariant, ButtonVariant>> = { outline: 'secondary', text: 'ghost' };

const FILL: Record<string, { bg: string; fg: string; border: string; pressed: string }> = {
  primary: { bg: Colors.terracotta, fg: Colors.white, border: 'transparent', pressed: Colors.terracottaDeep },
  trust: { bg: Colors.forest, fg: Colors.white, border: 'transparent', pressed: Colors.forestDeep },
  secondary: { bg: 'transparent', fg: Colors.maroon, border: Colors.maroon, pressed: Colors.creamDeep },
  ghost: { bg: 'transparent', fg: Colors.terracottaDeep, border: 'transparent', pressed: Colors.creamDeep },
  cream: { bg: Colors.cream, fg: Colors.maroon, border: 'transparent', pressed: Colors.marigold },
  danger: { bg: 'transparent', fg: Colors.roseInk, border: Colors.roseInk, pressed: Colors.roseTint },
};

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  subtitle,
  icon,
  iconRight,
  block,
  loading = false,
  disabled = false,
  style,
  textStyle,
  accessibilityLabel,
}) => {
  const v = LEGACY[variant] ?? variant;
  const tone = FILL[v];
  const isOff = disabled || loading;
  const fg = disabled ? Colors.disabledText : tone.fg;
  const iconSize = size === 'sm' ? 16 : 18;

  return (
    <Pressable
      onPress={onPress}
      disabled={isOff}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isOff, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        styles[size],
        subtitle ? styles.twoLine : null,
        { backgroundColor: tone.bg, borderColor: tone.border },
        pressed && !isOff && { backgroundColor: tone.pressed, transform: [{ scale: 0.98 }] },
        pressed && !isOff && v === 'primary' ? Shadow.soft : null,
        disabled && styles.disabled,
        block && styles.block,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={iconSize} color={fg} /> : null}
          <View style={subtitle ? styles.stack : null}>
            <Text style={[styles.label, styles[`${size}Text` as const], { color: fg }, textStyle]} numberOfLines={2}>
              {title}
            </Text>
            {subtitle ? <Text style={[styles.subtitle, { color: fg }]}>{subtitle}</Text> : null}
          </View>
          {iconRight ? <Icon name={iconRight} size={iconSize} color={fg} /> : null}
        </View>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  block: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  stack: { alignItems: 'center' },
  sm: { minHeight: 44, paddingHorizontal: 16 },
  md: { minHeight: 48, paddingHorizontal: 22 },
  lg: { minHeight: 56, paddingHorizontal: 22, borderRadius: Radius.lg },
  big: { minHeight: 64, paddingHorizontal: 22, borderRadius: Radius.lg },
  twoLine: { minHeight: 60, paddingVertical: 8 },
  label: { ...font('sans', 600), textAlign: 'center' },
  smText: { fontSize: 14.5, lineHeight: 19 },
  mdText: { fontSize: 16, lineHeight: 21 },
  lgText: { fontSize: 17, lineHeight: 22 },
  bigText: { fontSize: 18, lineHeight: 23 },
  subtitle: { ...font('sans', 500), fontSize: 13, lineHeight: 16, opacity: 0.92, textAlign: 'center' },
  disabled: { backgroundColor: Colors.disabledBg, borderColor: 'transparent' },
});
