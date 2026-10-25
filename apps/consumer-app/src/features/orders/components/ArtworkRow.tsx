import React from 'react';
import { Image, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { KText } from '../../../../../../shared/src/ui';
import { toImageSource } from '../../../../../../shared/src/utils/images';

export interface ArtworkRowProps {
  imageUrl?: string | null;
  title: string;
  subtitle?: string;
  size?: number;
  /** Badge or chip under the text. */
  children?: React.ReactNode;
  /** Right column (expected date). */
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Thumbnail + title + muted line, the header row on C10, C11 and C12. */
export const ArtworkRow: React.FC<ArtworkRowProps> = ({ imageUrl, title, subtitle, size = 56, children, right, style }) => {
  const src = toImageSource(imageUrl);
  return (
    <View style={[styles.row, style]}>
      <View style={[styles.thumb, { width: size, height: size }]}>
        {src ? <Image source={src} style={styles.img} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
      </View>
      <View style={styles.grow}>
        <KText variant="h3" numberOfLines={2}>{title}</KText>
        {subtitle ? <KText variant="caption" numberOfLines={2}>{subtitle}</KText> : null}
        {children ? <View style={styles.extra}>{children}</View> : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  thumb: { borderRadius: 12, overflow: 'hidden', backgroundColor: Colors.creamDeep },
  img: { width: '100%', height: '100%' },
  grow: { flex: 1, minWidth: 0 },
  extra: { marginTop: 6, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  right: { alignItems: 'flex-end' },
});
