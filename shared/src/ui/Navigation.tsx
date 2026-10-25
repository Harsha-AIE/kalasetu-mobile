import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../theme/colors';
import { Radius, Shadow } from '../theme/spacing';
import { font } from '../theme/typography';
import { Icon, IconName } from './icons/Icon';
import { KText } from './KText';

/* ---------------- IconButton (round 44/48px) ---------------- */

export interface IconButtonProps {
  icon: IconName;
  onPress?: () => void;
  /** Required for screen readers: "Back", "Cart, 1 item". */
  label: string;
  /** Small terracotta count dot (cart). */
  count?: number;
  size?: 44 | 48;
  /** `overlay` sits on photos (dark translucent). */
  variant?: 'paper' | 'overlay';
  style?: StyleProp<ViewStyle>;
}

export const IconButton: React.FC<IconButtonProps> = ({ icon, onPress, label, count, size = 44, variant = 'paper', style }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    hitSlop={4}
    style={({ pressed }) => [
      styles.iconBtn,
      { width: size, height: size },
      variant === 'overlay' && styles.iconBtnOverlay,
      pressed && { opacity: 0.8 },
      style,
    ]}
  >
    <Icon name={icon} size={20} color={variant === 'overlay' ? Colors.white : Colors.maroon} />
    {count ? (
      <View style={styles.countDot}>
        <Text style={styles.countText}>{count > 9 ? '9+' : count}</Text>
      </View>
    ) : null}
  </Pressable>
);

/* ---------------- AppBar ---------------- */

export interface AppBarProps {
  title?: string;
  /** Small muted line above the title ("Namaste, Meera"). */
  subtitle?: string;
  /** Large serif title (home screens). Default is the centred 19px title. */
  large?: boolean;
  onBack?: () => void;
  backLabel?: string;
  /** Custom left content (avatar). Ignored when `onBack` is set. */
  left?: React.ReactNode;
  /** Right-side actions (IconButtons). */
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const AppBar: React.FC<AppBarProps> = ({ title, subtitle, large, onBack, backLabel = 'Back', left, right, style }) => {
  if (large) {
    return (
      <View style={[styles.appbar, { minHeight: 68 }, style]}>
        <View style={styles.appbarLeftLarge}>
          {onBack ? <IconButton icon="chev-l" label={backLabel} onPress={onBack} /> : left}
          <View style={{ flexShrink: 1 }}>
            {subtitle ? <KText variant="caption">{subtitle}</KText> : null}
            {title ? <KText variant="h1" numberOfLines={1}>{title}</KText> : null}
          </View>
        </View>
        <View style={styles.appbarRight}>{right}</View>
      </View>
    );
  }
  return (
    <View style={[styles.appbar, style]}>
      <View style={styles.side}>{onBack ? <IconButton icon="chev-l" label={backLabel} onPress={onBack} /> : left}</View>
      <View style={styles.center}>
        {subtitle ? <KText variant="caption" center numberOfLines={1}>{subtitle}</KText> : null}
        {title ? <KText variant="h2" center numberOfLines={1} accessibilityRole="header">{title}</KText> : null}
      </View>
      <View style={[styles.side, styles.appbarRight]}>{right}</View>
    </View>
  );
};

/* ---------------- TabBar (rendered once in App.tsx) ---------------- */

export interface TabItem<K extends string = string> {
  key: K;
  label: string;
  icon: IconName;
}

export interface TabBarProps<K extends string = string> {
  items: TabItem<K>[];
  activeKey?: K | null;
  onSelect: (key: K) => void;
  /** Artist app uses taller 56px targets. */
  variant?: 'consumer' | 'artist';
}

export function TabBar<K extends string>({ items, activeKey, onSelect, variant = 'consumer' }: TabBarProps<K>) {
  const insets = useSafeAreaInsets();
  const artist = variant === 'artist';
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.tabbar, { paddingBottom: Math.max(insets.bottom, artist ? 14 : 10) }]}
    >
      {items.map((it) => {
        const on = it.key === activeKey;
        const color = on ? Colors.terracottaDeep : Colors.muted;
        return (
          <Pressable
            key={it.key}
            onPress={() => onSelect(it.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={it.label}
            style={[styles.tab, { minHeight: artist ? 56 : 48 }]}
          >
            <Icon name={it.icon} size={artist ? 22 : 20} color={color} strokeWidth={on ? 2.4 : 2} />
            <Text style={[styles.tabLabel, { color }]} numberOfLines={1}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- StickyCTA (bottom action bar) ---------------- */

export interface StickyCTAProps {
  children: React.ReactNode;
  /** Set false when a TabBar already sits below (it pads the safe area). */
  safeArea?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Place after the ScrollView, inside a flex:1 screen container. */
export const StickyCTA: React.FC<StickyCTAProps> = ({ children, safeArea = true, style }) => {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.sticky, { paddingBottom: safeArea ? Math.max(insets.bottom, 16) + 4 : 16 }, style]}>
      {children}
    </View>
  );
};

/* ---------------- Segmented (pill tabs) ---------------- */

export interface SegmentOption<K extends string = string> {
  key: K;
  label: string;
}

export interface SegmentedProps<K extends string = string> {
  options: SegmentOption<K>[];
  value: K;
  onChange: (key: K) => void;
  /** 48px segments (artist app). */
  tall?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Segmented<K extends string>({ options, value, onChange, tall, style }: SegmentedProps<K>) {
  return (
    <View style={[styles.seg, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.segItem, { minHeight: tall ? 48 : 44 }, on && styles.segOn]}
          >
            <Text style={[styles.segText, on && { color: Colors.maroon }]} numberOfLines={2}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- StepLine (numbered wizard steps) + StepDots ---------------- */

export interface StepLineProps {
  steps: string[];
  /** Zero-based index of the current step. */
  current: number;
  style?: StyleProp<ViewStyle>;
}

export const StepLine: React.FC<StepLineProps> = ({ steps, current, style }) => (
  <View style={[styles.stepLine, style]}>
    {steps.map((label, i) => {
      const done = i < current;
      const now = i === current;
      return (
        <React.Fragment key={label + i}>
          {i > 0 ? <View style={[styles.stepLn, (done || now) && { backgroundColor: Colors.forest }]} /> : null}
          <View style={styles.stepItem}>
            <View style={[styles.stepDot, done && styles.stepDotDone, now && styles.stepDotNow]}>
              {done ? (
                <Icon name="check" size={16} color={Colors.white} strokeWidth={2.6} />
              ) : (
                <Text style={[styles.stepNum, now && { color: Colors.maroon }]}>{i + 1}</Text>
              )}
            </View>
            <Text style={[styles.stepLabel, (done || now) && { color: Colors.maroon }]} numberOfLines={2}>{label}</Text>
          </View>
        </React.Fragment>
      );
    })}
  </View>
);

export const StepDots: React.FC<{ total: number; current: number; style?: StyleProp<ViewStyle> }> = ({ total, current, style }) => (
  <View style={[styles.dots, style]} accessibilityLabel={`Step ${current + 1} of ${total}`}>
    {Array.from({ length: total }).map((_, i) => (
      <View key={i} style={[styles.dot, i <= current && { backgroundColor: Colors.terracotta }]} />
    ))}
  </View>
);

const styles = StyleSheet.create({
  iconBtn: {
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  iconBtnOverlay: { backgroundColor: 'rgba(43,23,16,0.55)', borderColor: 'transparent' },
  countDot: {
    position: 'absolute',
    right: -2,
    top: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.terracotta,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  countText: { ...font('sans', 700), fontSize: 11, color: Colors.white, lineHeight: 14 },
  appbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, gap: 8 },
  appbarLeftLarge: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 },
  appbarRight: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'flex-end' },
  side: { minWidth: 44, flexDirection: 'row' },
  center: { flex: 1, alignItems: 'center' },
  tabbar: {
    flexDirection: 'row',
    backgroundColor: Colors.paper,
    borderTopWidth: 1,
    borderTopColor: Colors.line,
    paddingTop: 6,
    paddingHorizontal: 8,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabLabel: { ...font('sans', 600), fontSize: 12, lineHeight: 15 },
  sticky: {
    backgroundColor: Colors.paper,
    borderTopWidth: 1,
    borderTopColor: Colors.line,
    paddingTop: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  seg: { flexDirection: 'row', backgroundColor: Colors.creamDeep, borderRadius: Radius.pill, padding: 4, gap: 2 },
  segItem: { flex: 1, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segOn: { backgroundColor: Colors.paper, ...Shadow.soft },
  segText: { ...font('sans', 600), fontSize: 14, lineHeight: 16, color: Colors.muted, textAlign: 'center' },
  stepLine: { flexDirection: 'row', alignItems: 'flex-start' },
  stepItem: { width: 64, alignItems: 'center', gap: 4 },
  stepLn: { flex: 1, height: 2, backgroundColor: Colors.line, marginTop: 15 },
  stepDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.creamDeep,
    borderWidth: 2,
    borderColor: Colors.line,
  },
  stepDotDone: { backgroundColor: Colors.forest, borderColor: Colors.forest },
  stepDotNow: { backgroundColor: Colors.marigold, borderColor: Colors.maroon },
  stepNum: { ...font('serif', 700), fontSize: 14, color: Colors.muted },
  stepLabel: { ...font('sans', 600), fontSize: 12, lineHeight: 14, color: Colors.muted, textAlign: 'center' },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { flex: 1, height: 6, borderRadius: 6, backgroundColor: Colors.line },
});
