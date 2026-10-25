import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Icon, KText } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';

export interface StarRatingProps {
  value: number;
  onChange: (value: number) => void;
}

/** Five 48px star buttons (40px glyphs) with "5 of 5" beside them. */
export const StarRating: React.FC<StarRatingProps> = ({ value, onChange }) => (
  <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t('review.starsLabel')}>
    <View style={styles.stars}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          onPress={() => onChange(n)}
          accessibilityRole="radio"
          accessibilityState={{ checked: value === n }}
          accessibilityLabel={t('review.starN', { n })}
          hitSlop={2}
          style={styles.star}
        >
          <Icon name="star" size={40} color={Colors.terracotta} filled={n <= value} style={n > value ? styles.off : undefined} />
        </Pressable>
      ))}
    </View>
    {value > 0 ? <KText variant="h3" style={styles.count}>{t('review.outOf', { n: value })}</KText> : null}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stars: { flexDirection: 'row', gap: 2 },
  star: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.6 },
  count: { marginLeft: 6 },
});
