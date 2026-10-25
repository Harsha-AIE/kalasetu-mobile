import React, { useState } from 'react';
import {
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import type { ArtworkPhoto, PhotoRole } from '../../../../../../shared/src/api';
import { Badge, Icon, IconName } from '../../../../../../shared/src/ui';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { toImageSource } from '../../../../../../shared/src/utils/images';
import { t } from '../../../i18n';

const ROLE_LABEL: Record<PhotoRole, () => string> = {
  front: () => t('artwork.photoFront'),
  detail: () => t('artwork.photoDetail'),
  signature: () => t('artwork.photoSignature'),
  making_of: () => t('artwork.photoMaking'),
};

/** Round 48px button over a photo; `filled` shows the saved heart. */
export const OverlayButton: React.FC<{
  icon: IconName;
  label: string;
  onPress: () => void;
  filled?: boolean;
  selected?: boolean;
}> = ({ icon, label, onPress, filled, selected }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={selected === undefined ? undefined : { selected }}
    hitSlop={4}
    style={({ pressed }) => [styles.btn, pressed && { opacity: 0.85 }]}
  >
    <Icon name={icon} size={22} color={filled ? Colors.terracotta : Colors.maroon} filled={filled} />
  </Pressable>
);

interface HeroGalleryProps {
  photos: ArtworkPhoto[];
  title: string;
  saved: boolean;
  onBack: () => void;
  onShare: () => void;
  onToggleSave: () => void;
  height?: number;
}

/** C4 hero: swipeable artwork photos, back / share / save, authenticity badge. */
export const HeroGallery: React.FC<HeroGalleryProps> = ({ photos, title, saved, onBack, onShare, onToggleSave, height = 300 }) => {
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.round(e.nativeEvent.contentOffset.x / width);
    if (p !== page) setPage(p);
  };

  return (
    <View style={[styles.hero, { height }]}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16}>
        {photos.map((p, i) => {
          const src = toImageSource(p.url);
          return (
            <View
              key={`${p.url}-${i}`}
              style={{ width, height }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${title}. ${t('artwork.photoOf', { current: i + 1, total: photos.length, role: ROLE_LABEL[p.role]() })}`}
            >
              {src ? <Image source={src} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
            </View>
          );
        })}
      </ScrollView>

      <View style={[styles.top, styles.left]}>
        <OverlayButton icon="chev-l" label={t('artwork.back')} onPress={onBack} />
      </View>
      <View style={[styles.top, styles.right]}>
        <OverlayButton icon="share" label={t('artwork.share')} onPress={onShare} />
        <OverlayButton
          icon="heart"
          filled={saved}
          selected={saved}
          label={saved ? t('artwork.unsave') : t('artwork.save')}
          onPress={onToggleSave}
        />
      </View>

      <Badge label={t('artwork.authentic')} tone="auth" style={styles.badge} />
      {photos.length > 1 ? (
        <View style={styles.dots} pointerEvents="none">
          {photos.map((p, i) => (
            <View key={`${p.url}-dot-${i}`} style={[styles.dot, i === page && styles.dotOn]} />
          ))}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  hero: { marginHorizontal: -16, backgroundColor: Colors.creamDeep, overflow: 'hidden' },
  top: { position: 'absolute', top: 10, flexDirection: 'row', gap: 8 },
  left: { left: 14 },
  right: { right: 12 },
  btn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  badge: { position: 'absolute', left: 14, bottom: 12 },
  dots: { position: 'absolute', right: 14, bottom: 18, flexDirection: 'row', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,251,244,0.6)' },
  dotOn: { width: 18, backgroundColor: Colors.white },
});
