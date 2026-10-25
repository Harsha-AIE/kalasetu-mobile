import React, { useState } from 'react';
import {
  Image,
  ImageStyle,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Colors } from '../theme/colors';
import { Radius } from '../theme/spacing';
import { font } from '../theme/typography';
import { ImageLike, toImageSource } from '../utils/images';
import { Badge } from './Chips';
import { Icon, IconName } from './icons/Icon';

/** Dark bottom fade for text over photos (transparent → ink 88%). */
export const PhotoFade: React.FC<{ from?: number; opacity?: number }> = ({ from = 0.3, opacity = 0.9 }) => (
  <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" width="100%" height="100%">
    <Defs>
      <LinearGradient id="kfade" x1="0" y1="0" x2="0" y2="1">
        <Stop offset={from} stopColor="#2B1710" stopOpacity={0} />
        <Stop offset={1} stopColor="#2B1710" stopOpacity={opacity} />
      </LinearGradient>
    </Defs>
    <Rect x="0" y="0" width="100%" height="100%" fill="url(#kfade)" />
  </Svg>
);

/* ---------------- ArchImage (temple-arch top) ---------------- */

export interface ArchImageProps {
  source: ImageLike;
  width: number;
  height: number;
  /** White/paper frame around the arch (C1 hero, story cards). */
  border?: boolean;
  /** Maroon frame (shelf nooks). */
  maroonBorder?: boolean;
  bottomRadius?: number;
  accessibilityLabel?: string;
  imageStyle?: StyleProp<ImageStyle>;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export const ArchImage: React.FC<ArchImageProps> = ({
  source,
  width,
  height,
  border,
  maroonBorder,
  bottomRadius = 14,
  accessibilityLabel,
  imageStyle,
  style,
  children,
}) => {
  const src = toImageSource(source);
  return (
    <View
      accessible={!!accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      style={[
        {
          width,
          height,
          borderTopLeftRadius: width / 2,
          borderTopRightRadius: width / 2,
          borderBottomLeftRadius: bottomRadius,
          borderBottomRightRadius: bottomRadius,
          overflow: 'hidden',
          backgroundColor: Colors.creamDeep,
        },
        border && { borderWidth: 3, borderColor: Colors.paper },
        maroonBorder && { borderWidth: 2.5, borderColor: Colors.maroon },
        style,
      ]}
    >
      {src ? <Image source={src} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }, imageStyle]} resizeMode="cover" /> : null}
      {children}
    </View>
  );
};

/* ---------------- PhotoSlot (upload tile) ---------------- */

export interface PhotoSlotProps {
  /** Role label, e.g. "Front", "Detail", "Signature / back", "Making-of". */
  label: string;
  hint?: string;
  /** Filled photo. Empty shows the dashed add tile. */
  source?: ImageLike;
  icon?: IconName;
  onPress?: () => void;
  onRemove?: () => void;
  /** Problem with the photo (too small, wrong format). */
  error?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

export const PhotoSlot: React.FC<PhotoSlotProps> = ({ label, hint, source, icon = 'camera', onPress, onRemove, error, height = 104, style }) => {
  const src = toImageSource(source);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={src ? `${label} photo, change` : `Add ${label} photo`}
      style={[
        styles.slot,
        { minHeight: height },
        src ? styles.slotFilled : null,
        error ? { borderColor: Colors.roseInk, backgroundColor: Colors.errorBg } : null,
        style,
      ]}
    >
      {src ? (
        <>
          <Image source={src} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <Badge label={label} tone="verified" small style={styles.slotTag} />
          {onRemove ? (
            <Pressable onPress={onRemove} style={styles.slotX} accessibilityRole="button" accessibilityLabel={`Remove ${label} photo`} hitSlop={8}>
              <Icon name="x" size={16} color={Colors.white} />
            </Pressable>
          ) : null}
        </>
      ) : (
        <>
          <Icon name={icon} size={24} color={error ? Colors.roseInk : Colors.maroon} />
          <Text style={[styles.slotLabel, error ? { color: Colors.roseInk } : null]}>{label}</Text>
          {error || hint ? <Text style={[styles.slotHint, error ? { color: Colors.roseInk } : null]}>{error ?? hint}</Text> : null}
        </>
      )}
    </Pressable>
  );
};

/* ---------------- ImageSlider (artist home) ---------------- */

export interface SliderItem {
  key: string;
  source: ImageLike;
  title: string;
  /** Line under the title on the transparent overlay (price, art form). */
  description?: string;
  /** Small pill top-left (status). */
  tag?: string;
}

export interface ImageSliderProps {
  items: SliderItem[];
  height?: number;
  onPressItem?: (item: SliderItem) => void;
  style?: StyleProp<ViewStyle>;
}

/** Paged photo slider with a transparent description overlay and page dots. */
export const ImageSlider: React.FC<ImageSliderProps> = ({ items, height = 220, onPressItem, style }) => {
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    const p = Math.round(e.nativeEvent.contentOffset.x / width);
    if (p !== page) setPage(p);
  };

  return (
    <View style={style} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={[styles.sliderFrame, { height }]}>
        {width > 0 ? (
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16}>
            {items.map((it) => {
              const src = toImageSource(it.source);
              return (
                <Pressable
                  key={it.key}
                  onPress={onPressItem ? () => onPressItem(it) : undefined}
                  accessibilityRole={onPressItem ? 'button' : 'image'}
                  accessibilityLabel={[it.title, it.description].filter(Boolean).join(', ')}
                  style={{ width, height }}
                >
                  {src ? <Image source={src} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
                  <PhotoFade from={0.45} opacity={0.85} />
                  {it.tag ? <Badge label={it.tag} tone="auth" small style={styles.sliderTag} /> : null}
                  <View style={styles.sliderText}>
                    <Text style={styles.sliderTitle} numberOfLines={1}>{it.title}</Text>
                    {it.description ? <Text style={styles.sliderDesc} numberOfLines={2}>{it.description}</Text> : null}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>
      {items.length > 1 ? (
        <View style={styles.sliderDots}>
          {items.map((it, i) => (
            <View key={it.key} style={[styles.sliderDot, i === page && styles.sliderDotOn]} />
          ))}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  slot: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.inputBorder,
    borderRadius: Radius.md,
    backgroundColor: Colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    padding: 6,
    overflow: 'hidden',
  },
  slotFilled: { borderWidth: 0, borderStyle: 'solid' },
  slotLabel: { ...font('sans', 600), fontSize: 13.5, lineHeight: 16, color: Colors.maroon, textAlign: 'center' },
  slotHint: { ...font('sans', 400), fontSize: 12, lineHeight: 15, color: Colors.muted, textAlign: 'center' },
  slotTag: { position: 'absolute', left: 6, bottom: 6 },
  slotX: {
    position: 'absolute',
    right: 6,
    top: 6,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(43,23,16,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sliderFrame: { borderRadius: Radius.lg, overflow: 'hidden', backgroundColor: Colors.creamDeep },
  sliderTag: { position: 'absolute', left: 12, top: 12 },
  sliderText: { position: 'absolute', left: 16, right: 16, bottom: 14 },
  sliderTitle: { ...font('serif', 600), fontSize: 21, lineHeight: 26, color: Colors.white },
  sliderDesc: { ...font('sans', 500), fontSize: 14, lineHeight: 19, color: Colors.onMaroon },
  sliderDots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 },
  sliderDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.line },
  sliderDotOn: { width: 20, backgroundColor: Colors.terracotta },
});
