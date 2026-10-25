import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Review } from '../../../../../../shared/src/api';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';
import { Icon, PhotoFade } from '../../../../../../shared/src/ui';
import { toImageSource } from '../../../../../../shared/src/utils/images';
import { t } from '../../../i18n';

export interface HomePhotosProps {
  /** Other buyers' Ghar Mein Kala photos. */
  others: Review[];
  /** Meera's own home photos. */
  mine: Review[];
  /** Hint on the add tile ("Add a photo after Sat 17 Oct"). */
  addHint: string;
  /** Opens C12 when a delivered order can still be reviewed. */
  onAdd?: () => void;
}

const Tile: React.FC<{ review: Review; caption: string }> = ({ review, caption }) => {
  const src = toImageSource(review.homePhotoUrl ?? review.artworkImageUrl);
  return (
    <View style={styles.tile} accessible accessibilityRole="image" accessibilityLabel={t('shelf.homeA11y', { title: review.artworkTitle, who: caption })}>
      {src ? <Image source={src} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
      <View style={styles.cap}>
        <PhotoFade from={0} opacity={0.9} />
        <Text style={styles.capText} numberOfLines={2}>{`${caption}\n${review.artworkTitle}`}</Text>
      </View>
    </View>
  );
};

/** Ghar Mein Kala: originals in real homes, two to a row, with Meera's own tile last. */
export const HomePhotos: React.FC<HomePhotosProps> = ({ others, mine, addHint, onAdd }) => (
  <View style={styles.grid}>
    {others.map((r) => (
      <Tile key={r.id} review={r} caption={`${r.buyerFirstName}, ${r.buyerCity}`} />
    ))}
    {mine.map((r) => (
      <Tile key={r.id} review={r} caption={t('shelf.yourWallCaption')} />
    ))}
    <Pressable
      onPress={onAdd}
      disabled={!onAdd}
      accessibilityRole="button"
      accessibilityState={{ disabled: !onAdd }}
      accessibilityLabel={`${t('shelf.yourWall')}. ${addHint}`}
      style={({ pressed }) => [styles.tile, styles.mine, pressed && { backgroundColor: Colors.creamDeep }]}
    >
      <Icon name="camera" size={22} color={Colors.terracottaDeep} />
      <Text style={styles.mineTitle}>{t('shelf.yourWall')}</Text>
      <Text style={styles.mineHint}>{addHint}</Text>
    </Pressable>
  </View>
);

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%', height: 130, borderRadius: Radius.md, overflow: 'hidden', backgroundColor: Colors.creamDeep },
  cap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 20, paddingBottom: 6, paddingHorizontal: 8 },
  capText: { ...font('sans', 600), fontSize: 12, lineHeight: 15, color: Colors.white },
  mine: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.terracotta,
    backgroundColor: Colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    gap: 4,
    flexGrow: 0,
  },
  mineTitle: { ...font('sans', 600), fontSize: 13, color: Colors.terracottaDeep, textAlign: 'center' },
  mineHint: { ...font('sans', 500), fontSize: 12.5, lineHeight: 16, color: Colors.muted, textAlign: 'center' },
});
