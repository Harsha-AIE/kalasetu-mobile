import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator, ViewStyle, TextStyle } from 'react-native';
import { Colors } from '../../../../shared/src/theme/colors';
import { Spacing } from '../../../../shared/src/theme/spacing';
import { Typography } from '../../../../shared/src/theme/typography';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'text';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  style,
  textStyle
}) => {
  const isDark = variant === 'secondary';
  const isOutline = variant === 'outline';
  const isText = variant === 'text';

  const buttonStyles = [
    styles.base,
    styles[size],
    variant === 'primary' && styles.primary,
    isDark && styles.secondary,
    isOutline && styles.outline,
    isText && styles.text,
    disabled && styles.disabled,
    style
  ] as ViewStyle[];

  const textStyles = [
    styles.textBase,
    styles[`text_${size}` as const],
    variant === 'primary' && styles.textPrimary,
    isDark && styles.textSecondary,
    isOutline && styles.textOutline,
    isText && styles.textText,
    disabled && styles.textDisabled,
    textStyle
  ] as TextStyle[];

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      style={buttonStyles}
    >
      {loading ? (
        <ActivityIndicator color={isOutline || isText ? Colors.primary : Colors.white} size="small" />
      ) : (
        <Text style={textStyles}>{title}</Text>
      )}
  </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: Spacing.borderRadiusMd,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  // Sizes
  sm: {
    paddingVertical: Spacing.xs * 1.5,
    paddingHorizontal: Spacing.md,
  },
  md: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },
  lg: {
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xxl,
  },

  // Variants
  primary: {
    backgroundColor: Colors.primary,
  },
  secondary: {
    backgroundColor: Colors.secondary,
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  text: {
    backgroundColor: 'transparent',
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
  },
  disabled: {
    backgroundColor: Colors.border,
    borderColor: Colors.border,
  },

  // Typography
  textBase: {
    fontFamily: Typography.families.sans,
    fontWeight: Typography.weights.semibold,
    textAlign: 'center',
  },
  text_sm: {
    fontSize: Typography.sizes.bodySm,
  },
  text_md: {
    fontSize: Typography.sizes.body,
  },
  text_lg: {
    fontSize: Typography.sizes.button,
  },
  
  textPrimary: {
    color: Colors.white,
  },
  textSecondary: {
    color: Colors.white,
  },
  textOutline: {
    color: Colors.primary,
  },
  textText: {
    color: Colors.primary,
  },
  textDisabled: {
    color: Colors.textMuted,
  }
});
