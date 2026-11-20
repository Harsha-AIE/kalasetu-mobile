import React from 'react';
import { Image, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Colors } from '../theme/colors';
import { Radius, Shadow } from '../theme/spacing';
import { font } from '../theme/typography';
import { ImageLike, toImageSource } from '../utils/images';
import { Icon, IconName } from './icons/Icon';
import { KText } from './KText';
import { GoldFill } from './GoldFill';

/* ---------------- Card ---------------- */

export type CardTone = 'paper' | 'maroon' | 'alert' | 'amber' | 'trust' | 'sunken' | 'gold';

const CARD_TONES: Record<CardTone, ViewStyle> = {
  paper: { backgroundColor: Colors.paper, borderColor: Colors.line },
  maroon: { backgroundColor: Colors.maroon, borderColor: Colors.maroon },
  alert: { backgroundColor: Colors.terracottaTint, borderColor: Colors.terracotta, borderWidth: 2 },
  amber: { backgroundColor: Colors.amberTint, borderColor: Colors.amberLine },
  trust: { backgroundColor: Colors.forestTint, borderColor: Colors.forest, borderWidth: 1.5 },
  sunken: { backgroundColor: Colors.creamDeep, borderColor: Colors.creamDeep },
  gold: { backgroundColor: 'transparent', borderColor: Colors.goldPanelEdge },
};

export interface CardProps {
  children?: React.ReactNode;
  tone?: CardTone;
  /** Drop the soft shadow (`box-shadow:none` in the design). */
  flat?: boolean;
  /** Inner padding, default 14. Use 0 for edge-to-edge images. */
  padding?: number;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export const Card: React.FC<CardProps> = ({ children, tone = 'paper', flat, padding = 14, onPress, accessibilityLabel, style }) => {
  const s = [styles.card, CARD_TONES[tone], { padding }, !flat && tone === 'paper' ? Shadow.soft : null, style];
  const body = tone === 'gold' ? (
    <>
      <GoldFill />
      {children}
    </>
  ) : (
    children
  );
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [...s, pressed && { opacity: 0.92 }]}
      >
        {body}
      </Pressable>
    );
  }
  return <View style={s}>{body}</View>;
};

/* ---------------- TrustStrip (forest-tint reassurance line) ---------------- */

export interface TrustStripProps {
  /** Bold lead, e.g. "₹15,000 held safely." */
  title?: string;
  text?: string;
  icon?: IconName;
  large?: boolean;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const TrustStrip: React.FC<TrustStripProps> = ({ title, text, icon = 'shield', large, children, style }) => (
  <View style={[styles.trust, style]}>
    <Icon name={icon} size={large ? 26 : 20} color={Colors.forestDeep} />
    <View style={{ flex: 1 }}>
      {children ?? (
        <Text style={styles.trustText}>
          {title ? <Text style={styles.trustBold}>{title} </Text> : null}
          {text}
        </Text>
      )}
    </View>
  </View>
);

/* ---------------- Metric (number tile) ---------------- */

export interface MetricProps {
  value: string;
  label: string;
  icon?: IconName;
  /** Forest border for good news, terracotta for attention. */
  tone?: 'default' | 'good' | 'alert';
  style?: StyleProp<ViewStyle>;
}

export const Metric: React.FC<MetricProps> = ({ value, label, icon, tone = 'default', style }) => (
  <View
    style={[
      styles.metric,
      tone === 'good' && { borderColor: Colors.forest },
      tone === 'alert' && { borderColor: Colors.terracotta, backgroundColor: Colors.terracottaTint },
      style,
    ]}
  >
    {icon ? <Icon name={icon} size={18} color={tone === 'good' ? Colors.forest : Colors.terracottaDeep} /> : null}
    <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    <KText variant="caption">{label}</KText>
  </View>
);

/* ---------------- ProgressBar ---------------- */

export interface ProgressBarProps {
  /** 0..1 */
  value: number;
  color?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ value, color = Colors.forest, height = 10, style }) => {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View
      style={[styles.prog, { height, borderRadius: height }, style]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
    >
      <View style={{ width: `${pct}%`, height: '100%', backgroundColor: color, borderRadius: height }} />
    </View>
  );
};

/* ---------------- EmptyState ---------------- */

export interface EmptyStateProps {
  title: string;
  body?: string;
  icon?: IconName;
  /** Buttons stacked under the text. */
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, body, icon = 'frame-arch', children, style }) => (
  <View style={[styles.empty, style]}>
    <Icon name={icon} size={icon === 'frame-arch' ? 84 : 48} color={Colors.terracotta} strokeWidth={icon === 'frame-arch' ? 2.5 : 2} />
    <KText variant="h2" center>{title}</KText>
    {body ? <KText variant="caption" center>{body}</KText> : null}
    {children ? <View style={styles.emptyActions}>{children}</View> : null}
  </View>
);

/* ---------------- RowLink (settings / menu row) ---------------- */

export interface RowLinkProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  onPress?: () => void;
  /** Replaces the chevron (badge, value). */
  right?: React.ReactNode;
  /** Hide the bottom divider (last row in a card). */
  last?: boolean;
  danger?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const RowLink: React.FC<RowLinkProps> = ({ title, subtitle, icon, onPress, right, last, danger, style }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    style={({ pressed }) => [styles.row, last && { borderBottomWidth: 0 }, pressed && { backgroundColor: Colors.creamDeep }, style]}
  >
    {icon ? <Icon name={icon} size={20} color={danger ? Colors.roseInk : Colors.terracottaDeep} /> : null}
    <View style={{ flex: 1 }}>
      <Text style={[styles.rowTitle, danger && { color: Colors.roseInk }]}>{title}</Text>
      {subtitle ? <KText variant="caption" style={{ fontSize: 13 }}>{subtitle}</KText> : null}
    </View>
    {right ?? <Icon name="chev-r" size={20} color={Colors.muted} />}
  </Pressable>
);

/* ---------------- Stamp + Passport ---------------- */

export const Stamp: React.FC<{ text?: string; size?: number; style?: StyleProp<ViewStyle> }> = ({
  text = 'Kala\nSetu\nVerified',
  size = 64,
  style,
}) => (
  <View
    style={[
      styles.stamp,
      { width: size, height: size, borderRadius: size / 2 },
      style,
    ]}
  >
    <View style={[styles.stampInner, { borderRadius: size / 2 }]}>
      <Text style={styles.stampText}>{text}</Text>
    </View>
  </View>
);

export interface PassportProps {
  name: string;
  /** Small line above the name. */
  eyebrow?: string;
  avatar?: ImageLike;
  /** Label / value rows: [['From', 'Ranti village…'], ['Lineage', '…']]. */
  rows: [string, string][];
  stampText?: string;
  /** Footer (e.g. a ghost "Read his Kala Katha" button). */
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const Passport: React.FC<PassportProps> = ({ name, eyebrow = 'Made by', avatar, rows, stampText, children, style }) => {
  const src = toImageSource(avatar);
  return (
    <View style={[styles.passport, style]}>
      <View style={styles.passportRing} pointerEvents="none" />
      <View style={styles.passportHead}>
        {src ? <Image source={src} style={styles.passportAvatar} /> : null}
        <View style={{ flex: 1 }}>
          <KText variant="caption">{eyebrow}</KText>
          <KText variant="h2">{name}</KText>
        </View>
        <Stamp text={stampText} />
      </View>
      <View style={{ gap: 4 }}>
        {rows.map(([k, v]) => (
          <View key={k} style={styles.dlRow}>
            <Text style={styles.dt}>{k}</Text>
            <Text style={styles.dd}>{v}</Text>
          </View>
        ))}
      </View>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, borderWidth: 1, overflow: 'hidden' },
  trust: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    backgroundColor: Colors.forestTint,
    borderRadius: Radius.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  trustText: { ...font('sans', 500), fontSize: 14, lineHeight: 20, color: Colors.forestDeep },
  trustBold: { ...font('sans', 700) },
  metric: {
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 2,
    flex: 1,
  },
  metricValue: { ...font('serif', 600), fontSize: 26, lineHeight: 32, color: Colors.maroon },
  prog: { backgroundColor: Colors.creamDeep, overflow: 'hidden' },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 18, paddingHorizontal: 8 },
  emptyActions: { alignSelf: 'stretch', gap: 8, marginTop: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.line,
  },
  rowTitle: { ...font('sans', 600), fontSize: 15.5, lineHeight: 21, color: Colors.ink },
  stamp: {
    borderWidth: 1.5,
    borderColor: Colors.forest,
    padding: 2,
    transform: [{ rotate: '-8deg' }],
  },
  stampInner: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: Colors.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampText: {
    ...font('serif', 700),
    fontSize: 9,
    lineHeight: 11,
    color: Colors.forest,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  passport: {
    backgroundColor: Colors.paper,
    borderWidth: 1.5,
    borderColor: Colors.maroon,
    borderRadius: Radius.md,
    padding: 14,
    gap: 10,
    overflow: 'hidden',
  },
  passportRing: {
    position: 'absolute',
    right: -30,
    top: -30,
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(90,30,18,0.25)',
  },
  passportHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  passportAvatar: { width: 56, height: 56, borderRadius: 28 },
  dlRow: { flexDirection: 'row', gap: 12 },
  dt: { ...font('sans', 400), fontSize: 13.5, lineHeight: 19, color: Colors.muted, width: 78 },
  dd: { ...font('sans', 600), fontSize: 13.5, lineHeight: 19, color: Colors.ink, flex: 1 },
});
