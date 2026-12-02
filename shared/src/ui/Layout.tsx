import React from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Colors } from '../theme/colors';
import { font } from '../theme/typography';
import { ImageLike, toImageSource } from '../utils/images';
import { Icon } from './icons/Icon';
import { KText } from './KText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/* ---------------- Screen (cream canvas + 16px gutters) ---------------- */

export interface ScreenProps {
  children: React.ReactNode;
  /** Wrap content in a ScrollView (default true). */
  scroll?: boolean;
  /** Fixed content under the scroll area, e.g. <StickyCTA>. */
  footer?: React.ReactNode;
  /** Fixed content above the scroll area, e.g. <AppBar>. */
  header?: React.ReactNode;
  padded?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}

/** Base breathing room at the end of every page. */
const SCREEN_BOTTOM_PAD = 32;

export const Screen: React.FC<ScreenProps> = ({
  children,
  scroll = true,
  footer,
  header,
  padded = true,
  refreshing,
  onRefresh,
  contentStyle,
  style,
}) => {
  // The system navigation bar / gesture area is not padded by the app shell
  // (the TabBar and StickyCTA pad themselves). Pages without either still need
  // to clear it, so every page adds the live bottom inset here. The inset
  // updates on rotation, fold, and navigation-mode changes.
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, style]}>
      {header ? <View style={padded ? styles.pad : null}>{header}</View> : null}
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[
            padded && styles.pad,
            styles.scrollContent,
            contentStyle,
            { paddingBottom: SCREEN_BOTTOM_PAD + insets.bottom },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={Colors.terracotta} /> : undefined}
        >
          {children}
        </ScrollView>
      ) : (
        <View
          style={[
            { flex: 1 },
            padded && styles.pad,
            contentStyle,
            insets.bottom > 0 && { paddingBottom: insets.bottom },
          ]}
        >
          {children}
        </View>
      )}
      {footer}
    </View>
  );
};

/* ---------------- SectionHeader ("Newly verified artists · See all") ---------------- */

export const SectionHeader: React.FC<{
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}> = ({ title, actionLabel, onAction, style }) => (
  <View style={[styles.section, style]}>
    <KText variant="h2" style={{ flexShrink: 1 }} accessibilityRole="header">{title}</KText>
    {actionLabel ? (
      <Pressable onPress={onAction} hitSlop={10} accessibilityRole="link">
        <Text style={styles.sectionAction}>{actionLabel}</Text>
      </Pressable>
    ) : null}
  </View>
);

/* ---------------- Chapter divider (italic serif + rule) ---------------- */

export const Chapter: React.FC<{ title: string; style?: StyleProp<ViewStyle> }> = ({ title, style }) => (
  <View style={[styles.chapter, style]}>
    <KText variant="chapter">{title}</KText>
    <View style={styles.chapterLine} />
  </View>
);

/* ---------------- Divider / Spacer ---------------- */

export const Divider: React.FC<{ style?: StyleProp<ViewStyle> }> = ({ style }) => <View style={[styles.divider, style]} />;
export const Spacer: React.FC<{ size?: number }> = ({ size = 16 }) => <View style={{ height: size, width: size }} />;

/* ---------------- Avatar (photo or initials) ---------------- */

export const Avatar: React.FC<{
  source?: ImageLike;
  name: string;
  size?: number;
  /** Forest ring for verified artists. */
  verified?: boolean;
  style?: StyleProp<ViewStyle>;
}> = ({ source, name, size = 56, verified, style }) => {
  const src = toImageSource(source);
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: 'hidden',
          backgroundColor: Colors.creamDeep,
          alignItems: 'center',
          justifyContent: 'center',
        },
        verified && { borderWidth: size >= 56 ? 3 : 2, borderColor: Colors.forest },
        style,
      ]}
      accessibilityLabel={name}
    >
      {src ? (
        <Image source={src} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
      ) : (
        <Text style={[styles.initials, { fontSize: size * 0.36 }]}>{initials}</Text>
      )}
    </View>
  );
};

/* ---------------- Stars ---------------- */

export const Stars: React.FC<{ value: number; size?: number; style?: StyleProp<ViewStyle> }> = ({ value, size = 15, style }) => (
  <View style={[{ flexDirection: 'row', gap: 1 }, style]} accessibilityLabel={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <Icon
        key={i}
        name="star"
        size={size}
        color={Colors.terracotta}
        filled={i <= Math.round(value)}
        style={i > Math.round(value) ? { opacity: 0.55 } : undefined}
      />
    ))}
  </View>
);

/* ---------------- KeyValue row (bill lines) ---------------- */

export const KeyValue: React.FC<{
  label: string;
  value: string;
  total?: boolean;
  negative?: boolean;
  style?: StyleProp<ViewStyle>;
}> = ({ label, value, total, negative, style }) => (
  <View style={[styles.kv, total && styles.kvTotal, style]}>
    <Text style={[styles.kvText, total && styles.kvTotalText]}>{label}</Text>
    <Text style={[styles.kvText, total && styles.kvTotalText, negative && { color: Colors.roseInk }]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.cream },
  pad: { paddingHorizontal: 16 },
  scrollContent: { paddingBottom: 32 },
  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  sectionAction: { ...font('sans', 600), fontSize: 13.5, color: Colors.terracottaDeep },
  chapter: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chapterLine: { flex: 1, height: 1, backgroundColor: Colors.line },
  divider: { height: 1, backgroundColor: Colors.line },
  initials: { ...font('serif', 600), color: Colors.maroon },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 7 },
  kvTotal: { borderTopWidth: 2, borderTopColor: Colors.maroon, marginTop: 6, paddingTop: 12 },
  kvText: { ...font('sans', 400), fontSize: 14.5, lineHeight: 20, color: Colors.ink },
  kvTotalText: { ...font('sans', 700), fontSize: 17, lineHeight: 22, color: Colors.maroon },
});
