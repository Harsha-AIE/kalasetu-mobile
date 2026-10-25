import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { Icon, KText } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';

export interface ShelfLinkCardProps {
  subtitle: string;
  onPress: () => void;
}

/** The first row on C13: My Kala Shelf, on a paper-to-cream gradient with a maroon edge. */
export const ShelfLinkCard: React.FC<ShelfLinkCardProps> = ({ subtitle, onPress }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={`${t('account.shelf')}, ${subtitle}`}
    style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
  >
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="shelfcard" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={Colors.paper} />
          <Stop offset="1" stopColor={Colors.creamDeep} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#shelfcard)" />
    </Svg>
    <View style={styles.icon}>
      <Icon name="bookmark" size={20} color={Colors.white} />
    </View>
    <View style={styles.grow}>
      <KText variant="h3">{t('account.shelf')}</KText>
      <KText variant="caption">{subtitle}</KText>
    </View>
    <Icon name="chev-r" size={20} color={Colors.maroon} />
  </Pressable>
);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    minHeight: 72,
    marginTop: 16,
    borderWidth: 1,
    borderColor: Colors.maroon,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.maroon,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grow: { flex: 1 },
});
