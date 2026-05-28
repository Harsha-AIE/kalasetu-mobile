import React from 'react';
import { View, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { Colors } from '../../../../shared/src/theme/colors';
import { Spacing } from '../../../../shared/src/theme/spacing';
import { Typography } from '../../../../shared/src/theme/typography';

interface BadgeProps {
  text: string;
  type?: 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'muted';
  outline?: boolean;
  style?: ViewStyle;
}

export const Badge: React.FC<BadgeProps> = ({
  text,
  type = 'primary',
  outline = false,
  style
}) => {
  const containerStyles = [
    styles.container,
    outline ? styles[`outline_${type}` as const] : styles[type],
    style
  ] as ViewStyle[];

  const textStyles = [
    styles.text,
    outline ? styles[`textOutline_${type}` as const] : styles[`text_${type}` as const]
  ] as TextStyle[];

  return (
    <View style={containerStyles}>
      <Text style={textStyles}>{text.toUpperCase()}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    borderRadius: Spacing.borderRadiusSm,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    fontWeight: Typography.weights.bold,
    letterSpacing: 0.5,
  },

  // solid types
  primary: {
    backgroundColor: Colors.primaryLight,
  },
  success: {
    backgroundColor: Colors.successLight,
  },
  warning: {
    backgroundColor: Colors.warningLight,
  },
  danger: {
    backgroundColor: Colors.dangerLight,
  },
  info: {
    backgroundColor: Colors.infoLight,
  },
  muted: {
    backgroundColor: Colors.border,
  },

  // outline types
  outline_primary: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  outline_success: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Colors.success,
  },
  outline_warning: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Colors.warning,
  },
  outline_danger: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Colors.danger,
  },
  outline_info: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Colors.info,
  },
  outline_muted: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Colors.textMuted,
  },

  // text colors (solid)
  text_primary: { color: Colors.primary },
  text_success: { color: Colors.success },
  text_warning: { color: Colors.primary }, // Matches orange warning
  text_danger: { color: Colors.danger },
  text_info: { color: Colors.info },
  text_muted: { color: Colors.textSecondary },

  // text colors (outline)
  textOutline_primary: { color: Colors.primary },
  textOutline_success: { color: Colors.success },
  textOutline_warning: { color: Colors.warning },
  textOutline_danger: { color: Colors.danger },
  textOutline_info: { color: Colors.info },
  textOutline_muted: { color: Colors.textSecondary }
});
