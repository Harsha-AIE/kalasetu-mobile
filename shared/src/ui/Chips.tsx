import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Colors, StatusColors, StatusTone } from '../theme/colors';
import { Radius } from '../theme/spacing';
import { font } from '../theme/typography';
import { Icon, IconName } from './icons/Icon';

/* ---------------- Chip (filter / choice pill, 44px target) ---------------- */

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  iconRight?: IconName;
  /** Selected filter with a trailing x. */
  removable?: boolean;
  /** Transparent text-style chip (e.g. "Sort: Newest"). */
  plain?: boolean;
  /** Greyed out and non-interactive. */
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const Chip: React.FC<ChipProps> = ({ label, selected, onPress, icon, iconRight, removable, plain, disabled, style }) => {
  const fg = plain ? Colors.terracottaDeep : selected ? Colors.white : Colors.maroon;
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      style={({ pressed }) => [
        chip.base,
        selected && chip.on,
        plain && chip.plain,
        removable && { paddingRight: 10 },
        disabled && { opacity: 0.35 },
        pressed && { opacity: 0.85 },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={16} color={fg} /> : null}
      <Text style={[chip.text, { color: fg }]}>{label}</Text>
      {iconRight ? <Icon name={iconRight} size={16} color={fg} /> : null}
      {removable ? <Icon name="x" size={16} color={fg} /> : null}
    </Pressable>
  );
};

const chip = StyleSheet.create({
  base: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    borderColor: Colors.line,
    backgroundColor: Colors.paper,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  on: { backgroundColor: Colors.maroon, borderColor: Colors.maroon },
  plain: { backgroundColor: 'transparent', borderColor: 'transparent' },
  text: { ...font('sans', 600), fontSize: 14.5 },
});

/* ---------------- Badge (status pill) ---------------- */

type LegacyBadgeType = 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'muted';
const LEGACY_TONE: Record<LegacyBadgeType, StatusTone> = {
  success: 'verified',
  warning: 'pending',
  danger: 'rejected',
  info: 'transit',
  primary: 'placed',
  muted: 'placed',
};

export interface BadgeProps {
  /** Badge text. `text` is the legacy name for the same thing. */
  label?: string;
  text?: string;
  /** verified · pending · rejected · transit · placed · held · released · auth */
  tone?: StatusTone;
  /** Legacy tone names. */
  type?: LegacyBadgeType;
  icon?: IconName;
  outline?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const Badge: React.FC<BadgeProps> = ({ label, text, tone, type, icon, outline, small, style }) => {
  const t = StatusColors[tone ?? (type ? LEGACY_TONE[type] : 'placed')];
  return (
    <View
      style={[
        badge.base,
        small && badge.small,
        { backgroundColor: outline ? 'transparent' : t.bg },
        outline && { borderWidth: 1, borderColor: t.fg },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={14} color={t.fg} /> : null}
      <Text style={[badge.text, small && badge.smallText, { color: t.fg }]}>{label ?? text}</Text>
    </View>
  );
};

const badge = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: Radius.pill,
    alignSelf: 'flex-start',
  },
  small: { paddingVertical: 3, paddingHorizontal: 8, gap: 4 },
  text: { ...font('sans', 600), fontSize: 13, lineHeight: 15 },
  smallText: { fontSize: 11.5, lineHeight: 14 },
});

/* ---------------- MoneyChip (Kala Raksha: where the rupees are) ---------------- */

export type MoneyState = 'held' | 'released' | 'paid' | 'requested' | 'frozen' | 'soon';

const MONEY: Record<MoneyState, { bg: string; fg: string; ring?: string; icon: IconName }> = {
  held: { bg: Colors.maroon, fg: Colors.white, icon: 'lock' },
  released: { bg: Colors.forest, fg: Colors.white, icon: 'check' },
  paid: { bg: Colors.forestTint, fg: Colors.forestDeep, ring: Colors.forest, icon: 'bank' },
  requested: { bg: Colors.amberTint, fg: Colors.amberInk, ring: Colors.amberLine, icon: 'send' },
  frozen: { bg: Colors.roseTint, fg: Colors.roseInk, ring: Colors.roseInk, icon: 'alert' },
  soon: { bg: Colors.creamDeep, fg: Colors.muted, icon: 'clock' },
};

export interface MoneyChipProps {
  state: MoneyState;
  /** Chip text, e.g. "Held ₹15,000" or "Still held". */
  label: string;
  icon?: IconName;
  size?: 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
}

export const MoneyChip: React.FC<MoneyChipProps> = ({ state, label, icon, size = 'md', style }) => {
  const m = MONEY[state];
  return (
    <View
      accessibilityLabel={label}
      style={[
        money.base,
        size === 'lg' && money.lg,
        { backgroundColor: m.bg },
        m.ring ? { borderWidth: 1.5, borderColor: m.ring } : null,
        style,
      ]}
    >
      <Icon name={icon ?? m.icon} size={14} color={m.fg} strokeWidth={2.4} />
      <Text style={[money.text, size === 'lg' && money.lgText, { color: m.fg }]}>{label}</Text>
    </View>
  );
};

const money = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingLeft: 8,
    paddingRight: 11,
    borderRadius: Radius.pill,
    alignSelf: 'flex-start',
  },
  lg: { paddingVertical: 8, paddingLeft: 10, paddingRight: 13 },
  text: { ...font('sans', 700), fontSize: 12.5, lineHeight: 15 },
  lgText: { fontSize: 14, lineHeight: 17 },
});
