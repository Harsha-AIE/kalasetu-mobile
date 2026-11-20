import React from 'react';
import { Image, Pressable, ScrollView, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import type { ArtistCard, ArtworkCard, Category, TodayStory } from '../../../../../../shared/src/api';
import { ArchImage, Badge, Button, Icon, KText, PhotoFade } from '../../../../../../shared/src/ui';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius, Shadow } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';
import { toImageSource } from '../../../../../../shared/src/utils/images';
import { t } from '../../../i18n';
import { ArtistChip } from './ArtworkCards';
import { firstName, formatINR, joinMeta } from './format';

/**
 * Horizontal row that bleeds to the screen edge (gutter stays on the first card).
 * Pass `bleed={false}` inside a padded section panel so the row stays in its box.
 */
export const HRow: React.FC<{ children: React.ReactNode; gap?: number; bleed?: boolean }> = ({
  children,
  gap = 12,
  bleed = true,
}) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    style={bleed ? styles.hrow : undefined}
    contentContainerStyle={{ gap, paddingHorizontal: bleed ? 16 : 0 }}
  >
    {children}
  </ScrollView>
);

/* ---------------- Today's story (.story) ---------------- */

export const StoryCard: React.FC<{ story: TodayStory; onRead: () => void; style?: StyleProp<ViewStyle> }> = ({ story, onRead, style }) => {
  const a = story.artist;
  const place = joinMeta(a.village?.replace(/ village$/i, ''), a.state);
  return (
    <View style={[styles.story, style]}>
      <View style={styles.storyRing} pointerEvents="none" />
      <ArchImage
        source={story.imageUrl ?? a.avatarUrl}
        width={128}
        height={206}
        bottomRadius={12}
        border
        accessibilityLabel={a.name}
      />
      <View style={styles.storyText}>
        <KText variant="eyebrow">{t('home.storyEyebrow', { minutes: story.readMinutes })}</KText>
        <Text style={styles.storyTitle} accessibilityRole="header">{story.headline}</Text>
        {place ? (
          <View style={styles.where}>
            <Icon name="pin" size={16} color={Colors.onMaroon} />
            <Text style={styles.whereText} numberOfLines={2}>{place}</Text>
          </View>
        ) : null}
        <Button
          title={t('home.readStory')}
          accessibilityLabel={t('home.readStoryLabel', { name: firstName(a.name) })}
          variant="cream"
          size="sm"
          iconRight="chev-r"
          onPress={onRead}
        />
      </View>
    </View>
  );
};

/* ---------------- Explore circles (client drawing) ---------------- */

export const ArtFormCircles: React.FC<{
  forms: Category[];
  onPick: (form: Category | null) => void;
  bleed?: boolean;
}> = ({ forms, onPick, bleed }) => (
  <HRow gap={10} bleed={bleed}>
    <Circle label={t('home.exploreAll')} onPress={() => onPick(null)} accessibilityLabel={t('home.exploreAll')}>
      <Icon name="grid" size={24} color={Colors.maroon} />
    </Circle>
    {forms.map((f) => {
      const src = toImageSource(f.imageUrl);
      return (
        <Circle
          key={f.id}
          label={f.name}
          onPress={() => onPick(f)}
          accessibilityLabel={t('home.exploreLabel', { name: f.name, count: f.workCount })}
        >
          {src ? (
            <Image source={src} style={StyleSheet.absoluteFill} resizeMode="cover" />
          ) : (
            <Text style={styles.circleInitial}>{f.name.slice(0, 1)}</Text>
          )}
        </Circle>
      );
    })}
  </HRow>
);

const Circle: React.FC<{ label: string; onPress: () => void; accessibilityLabel: string; children: React.ReactNode }> = ({
  label,
  onPress,
  accessibilityLabel,
  children,
}) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    style={({ pressed }) => [styles.circleWrap, pressed && { opacity: 0.8 }]}
  >
    <View style={styles.circle}>{children}</View>
    <Text style={styles.circleLabel} numberOfLines={1}>{label}</Text>
  </Pressable>
);

/* ---------------- Newly verified artists ---------------- */

export const ArtistRow: React.FC<{ artists: ArtistCard[]; onOpen: (a: ArtistCard) => void; bleed?: boolean }> = ({
  artists,
  onOpen,
  bleed,
}) => (
  <HRow gap={6} bleed={bleed}>
    {artists.map((a) => (
      <ArtistChip key={a.id} artist={a} onPress={() => onOpen(a)} />
    ))}
  </HRow>
);

/* ---------------- Sponsored slot (decision #13) ---------------- */

export const SponsoredCard: React.FC<{ item: ArtworkCard; onPress: () => void; full?: boolean }> = ({ item, onPress, full }) => {
  const src = toImageSource(item.imageUrl);
  const price = formatINR(item.pricing.buyerPrice);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${t('home.sponsored')}. ${t('home.openArtwork', { title: item.title, price })}`}
      style={({ pressed }) => [styles.spon, full ? { alignSelf: 'stretch' } : { width: 300 }, pressed && { opacity: 0.9 }]}
    >
      <View style={styles.sponImg}>
        {src ? <Image source={src} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
        <PhotoFade from={0.4} opacity={0.85} />
        <Badge label={t('home.sponsored')} tone="placed" small style={styles.sponTag} />
        <View style={styles.sponText}>
          <Text style={styles.sponTitle} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.sponBy} numberOfLines={1}>{joinMeta(item.artistName, item.artForm)}</Text>
        </View>
        <Text style={styles.sponPrice}>{price}</Text>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  hrow: { marginHorizontal: -16 },
  story: {
    backgroundColor: Colors.maroon,
    borderRadius: Radius.lg,
    flexDirection: 'row',
    gap: 14,
    padding: 12,
    overflow: 'hidden',
    ...Shadow.soft,
  },
  storyRing: {
    position: 'absolute',
    right: -34,
    top: -34,
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(253,191,15,0.32)',
  },
  storyText: { flex: 1, gap: 8, justifyContent: 'center' },
  storyTitle: { ...font('serif', 600), fontSize: 21, lineHeight: 25, color: Colors.white },
  where: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  whereText: { ...font('sans', 400), fontSize: 13.5, lineHeight: 18, color: Colors.onMaroon, flex: 1 },
  circleWrap: { width: 76, alignItems: 'center', gap: 6, minHeight: 48 },
  circle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: Colors.creamDeep,
    borderWidth: 2,
    borderColor: Colors.maroon,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleInitial: { ...font('serif', 600, true), fontSize: 26, color: Colors.terracottaDeep },
  circleLabel: { ...font('sans', 600), fontSize: 12.5, lineHeight: 15, color: Colors.ink, textAlign: 'center' },
  spon: { borderRadius: Radius.lg, overflow: 'hidden', backgroundColor: Colors.creamDeep },
  sponImg: { height: 168, justifyContent: 'flex-end' },
  sponTag: { position: 'absolute', left: 10, top: 10 },
  sponText: { paddingHorizontal: 14, paddingBottom: 12, paddingRight: 96 },
  sponTitle: { ...font('serif', 600), fontSize: 19, lineHeight: 24, color: Colors.white },
  sponBy: { ...font('sans', 500), fontSize: 13.5, lineHeight: 18, color: Colors.onMaroon },
  sponPrice: { ...font('serif', 600), fontSize: 19, color: Colors.marigold, position: 'absolute', right: 14, bottom: 14 },
});
