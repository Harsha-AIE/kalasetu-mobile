import React from 'react';
import { Image, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import type { ArtistPassport, Review } from '../../../../../../shared/src/api';
import { Badge, Icon, KText, PhotoFade, Stars } from '../../../../../../shared/src/ui';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';
import { toImageSource } from '../../../../../../shared/src/utils/images';
import { t } from '../../../i18n';
import { OverlayButton } from '../../details/components/HeroGallery';
import { joinMeta } from '../../explore/components/format';

/* ---------------- Hero: portrait, fade, name, village ---------------- */

export const ArtistHero: React.FC<{ artist: ArtistPassport; onBack: () => void }> = ({ artist, onBack }) => {
  const src = toImageSource(artist.avatarUrl ?? artist.coverUrl);
  const place = joinMeta(artist.village, artist.district, artist.state).replace(/ · /g, ', ');
  return (
    <View style={styles.hero}>
      {src ? (
        <Image
          source={src}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          accessible
          accessibilityLabel={artist.name}
        />
      ) : null}
      <PhotoFade from={0.38} opacity={0.92} />
      <View style={styles.back}>
        <OverlayButton icon="chev-l" label={t('artist.back')} onPress={onBack} />
      </View>
      <View style={styles.heroText}>
        {artist.verified ? <Badge icon="shield" tone="verified" label={t('artist.passportVerified')} /> : null}
        <Text style={styles.name} accessibilityRole="header">{artist.name}</Text>
        {place ? (
          <View style={styles.place}>
            <Icon name="pin" size={16} color={Colors.white} />
            <Text style={styles.placeText}>{place}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
};

/* ---------------- Stat row (.stat-row) ---------------- */

export const StatRow: React.FC<{ items: { value: string; label: string; star?: boolean }[]; style?: StyleProp<ViewStyle> }> = ({ items, style }) => (
  <View style={[styles.stats, style]}>
    {items.map((s) => (
      <View key={s.label} style={styles.stat} accessible accessibilityLabel={`${s.value} ${s.label}`}>
        <View style={styles.statTop}>
          <Text style={styles.statValue}>{s.value}</Text>
          {s.star ? <Icon name="star" size={16} color={Colors.terracotta} filled /> : null}
        </View>
        <Text style={styles.statLabel}>{s.label}</Text>
      </View>
    ))}
  </View>
);

/* ---------------- Passport facts (passport card without the head) ---------------- */

export const PassportFacts: React.FC<{ rows: [string, string][]; style?: StyleProp<ViewStyle> }> = ({ rows, style }) => (
  <View style={[styles.passport, style]}>
    <View style={styles.ring} pointerEvents="none" />
    {rows.map(([k, v]) => (
      <View key={k} style={styles.dl}>
        <Text style={styles.dt}>{k}</Text>
        <Text style={styles.dd}>{v}</Text>
      </View>
    ))}
  </View>
);

/* ---------------- Review card ("In homes") ---------------- */

export const ReviewCard: React.FC<{ review: Review; style?: StyleProp<ViewStyle> }> = ({ review, style }) => {
  const home = toImageSource(review.homePhotoUrl);
  return (
    <View style={[styles.review, style]}>
      <Stars value={review.rating} />
      {review.comment ? <Text style={styles.comment}>"{review.comment}"</Text> : null}
      {home ? <Image source={home} style={styles.home} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
      <KText variant="caption">
        {t('artist.reviewBy', { name: review.buyerFirstName, city: review.buyerCity, artwork: review.artworkTitle })}
      </KText>
    </View>
  );
};

const styles = StyleSheet.create({
  hero: { marginHorizontal: -16, height: 300, backgroundColor: Colors.maroon, overflow: 'hidden' },
  back: { position: 'absolute', left: 14, top: 10 },
  heroText: { position: 'absolute', left: 16, right: 16, bottom: 14, gap: 6 },
  name: { ...font('serif', 600), fontSize: 30, lineHeight: 35, color: Colors.white },
  place: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  placeText: { ...font('sans', 500), fontSize: 14, lineHeight: 19, color: Colors.white, flex: 1 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: {
    flex: 1,
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statValue: { ...font('serif', 600), fontSize: 20, lineHeight: 25, color: Colors.maroon },
  statLabel: { ...font('sans', 400), fontSize: 12.5, lineHeight: 16, color: Colors.muted },
  passport: {
    backgroundColor: Colors.paper,
    borderWidth: 1.5,
    borderColor: Colors.maroon,
    borderRadius: Radius.md,
    padding: 14,
    gap: 4,
    overflow: 'hidden',
  },
  ring: {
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
  dl: { flexDirection: 'row', gap: 12 },
  dt: { ...font('sans', 400), fontSize: 13.5, lineHeight: 19, color: Colors.muted, width: 78 },
  dd: { ...font('sans', 600), fontSize: 13.5, lineHeight: 19, color: Colors.ink, flex: 1 },
  review: { backgroundColor: Colors.paper, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.lg, padding: 14, gap: 6 },
  comment: { ...font('sans', 400), fontSize: 15, lineHeight: 22, color: Colors.ink },
  home: { height: 140, borderRadius: Radius.md },
});
