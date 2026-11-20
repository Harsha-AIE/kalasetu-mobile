import React from 'react';
import { Image, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import type { ArtistCard, ArtworkCard } from '../../../../../../shared/src/api';
import { Avatar, Badge, GoldFill, Icon, KText } from '../../../../../../shared/src/ui';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';
import { toImageSource } from '../../../../../../shared/src/utils/images';
import { t } from '../../../i18n';
import { PriceDropTag } from './common';
import { formatINR, joinMeta, shippingText, sizeText } from './format';

/* ---------------- ArtworkRow (.wk: thumb left, facts right) ---------------- */

interface ArtworkRowProps {
  item: ArtworkCard;
  onPress: () => void;
  /** Show "One of a kind" when there is no price drop (Discover). */
  originalBadge?: boolean;
  /** Size line: "size · shipping". `shipping` shows only the shipping text. */
  meta?: 'size' | 'shipping' | 'none';
  /** Action row under the price (Saved). */
  children?: React.ReactNode;
  /** Card without its own border (inside the cart card). */
  bare?: boolean;
  /** Golden gradient card (Discover results) instead of the paper card. */
  gold?: boolean;
  imageWidth?: number;
  imageHeight?: number;
  style?: StyleProp<ViewStyle>;
}

export const ArtworkRow: React.FC<ArtworkRowProps> = ({
  item,
  onPress,
  originalBadge,
  meta = 'size',
  children,
  bare,
  gold,
  imageWidth = 100,
  imageHeight = 122,
  style,
}) => {
  const src = toImageSource(item.imageUrl);
  const price = formatINR(item.pricing.buyerPrice);
  const was = item.priceDropped && item.pricing.previousBuyerPrice ? formatINR(item.pricing.previousBuyerPrice) : null;
  const metaLine =
    meta === 'size'
      ? joinMeta(sizeText(item.widthIn, item.heightIn), shippingText(item.pricing))
      : meta === 'shipping'
        ? shippingText(item.pricing)
        : '';

  return (
    <View style={[styles.wk, gold && styles.wkGold, bare && styles.bare, style]}>
      {gold && !bare ? <GoldFill /> : null}
      <Pressable
        onPress={onPress}
        accessibilityRole="imagebutton"
        accessibilityLabel={t('home.openArtwork', { title: item.title, price })}
        style={[styles.im, { width: imageWidth, height: imageHeight }]}
      >
        {src ? <Image source={src} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
      </Pressable>
      <View style={styles.body}>
        {item.priceDropped ? (
          <PriceDropTag />
        ) : originalBadge ? (
          <Badge label={t('discover.oneOfAKind')} tone="auth" small />
        ) : null}
        <Pressable onPress={onPress} accessibilityRole="link" hitSlop={6}>
          <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
        </Pressable>
        <View style={styles.by}>
          <Text style={styles.byText} numberOfLines={1}>{item.artistName}</Text>
          {item.artistVerified ? (
            <>
              <Icon name="shield" size={14} color={Colors.forest} />
              <Text style={styles.byText}>{t('common.verified')}</Text>
            </>
          ) : null}
        </View>
        {metaLine ? <KText variant="caption">{metaLine}</KText> : null}
        <View style={styles.priceRow}>
          <Text style={styles.price}>{price}</Text>
          {was ? (
            <Text style={styles.was} accessibilityLabel={t('artwork.wasPrice', { amount: was })}>{was}</Text>
          ) : null}
        </View>
        {children ? <View style={styles.acts}>{children}</View> : null}
      </View>
    </View>
  );
};

/* ---------------- MiniArtwork (.mini: square thumb, title, price) ---------------- */

interface MiniArtworkProps {
  item: ArtworkCard;
  onPress: () => void;
  /** Fixed width for horizontal rows; omit in grids (flex). */
  width?: number;
  thumbHeight?: number;
  style?: StyleProp<ViewStyle>;
}

export const MiniArtwork: React.FC<MiniArtworkProps> = ({ item, onPress, width, thumbHeight = 150, style }) => {
  const src = toImageSource(item.imageUrl);
  const price = formatINR(item.pricing.buyerPrice);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('home.openArtwork', { title: item.title, price })}
      style={({ pressed }) => [width ? { width } : styles.flexItem, pressed && { opacity: 0.88 }, style]}
    >
      <View style={[styles.thumb, { height: thumbHeight }]}>
        {src ? <Image source={src} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
        {item.priceDropped ? <PriceDropTag style={styles.thumbTag} /> : null}
      </View>
      <Text style={styles.miniTitle} numberOfLines={1}>{item.title}</Text>
      <Text style={styles.miniPrice}>{price}</Text>
    </Pressable>
  );
};

/* ---------------- ArtistChip (.artist-chip: ringed avatar + name + art form) ---------------- */

export const ArtistChip: React.FC<{ artist: ArtistCard; onPress: () => void }> = ({ artist, onPress }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={t('home.openArtist', { name: artist.name, artForm: artist.artForm ?? '' })}
    style={({ pressed }) => [styles.chip, pressed && { opacity: 0.85 }]}
  >
    <Avatar source={artist.avatarUrl} name={artist.name} size={64} verified={artist.verified} />
    <Text style={styles.chipName} numberOfLines={2}>{artist.name}</Text>
    {artist.artForm ? <Badge label={artist.artForm} tone="verified" small /> : null}
  </Pressable>
);

const styles = StyleSheet.create({
  wk: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.lg,
    padding: 10,
  },
  bare: { borderWidth: 0, padding: 0, backgroundColor: 'transparent' },
  wkGold: { backgroundColor: 'transparent', borderColor: Colors.goldPanelEdge, overflow: 'hidden' },
  im: { borderRadius: 14, overflow: 'hidden', backgroundColor: Colors.creamDeep },
  body: { flex: 1, gap: 4, minWidth: 0 },
  title: { ...font('serif', 600), fontSize: 17, lineHeight: 21, color: Colors.maroon },
  by: { flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' },
  byText: { ...font('sans', 400), fontSize: 13.5, lineHeight: 18, color: Colors.muted },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' },
  price: { ...font('serif', 600), fontSize: 19, lineHeight: 24, color: Colors.maroon },
  was: { ...font('sans', 400), fontSize: 13.5, color: Colors.muted, textDecorationLine: 'line-through' },
  acts: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  flexItem: { flex: 1 },
  thumb: { borderRadius: Radius.md, overflow: 'hidden', backgroundColor: Colors.creamDeep },
  thumbTag: { position: 'absolute', left: 6, top: 6 },
  miniTitle: { ...font('serif', 600), fontSize: 15, lineHeight: 20, color: Colors.maroon, marginTop: 6 },
  miniPrice: { ...font('serif', 600), fontSize: 15, lineHeight: 20, color: Colors.maroon },
  chip: { width: 84, alignItems: 'center', gap: 6, minHeight: 48 },
  chipName: { ...font('sans', 600), fontSize: 12.5, lineHeight: 15, color: Colors.ink, textAlign: 'center' },
});
