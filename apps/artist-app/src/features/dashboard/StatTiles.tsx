import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { font } from '../../../../../shared/src/theme/typography';
import { Icon, IconName } from '../../../../../shared/src/ui';
import { t } from '../../i18n';

interface TileProps {
  icon: IconName;
  value: string;
  label: string;
  tone?: 'good' | 'warn' | 'plain';
  onPress: () => void;
  accessibilityLabel: string;
}

const Tile: React.FC<TileProps> = ({ icon, value, label, tone = 'plain', onPress, accessibilityLabel }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    style={({ pressed }) => [
      styles.tile,
      tone === 'good' && styles.good,
      tone === 'warn' && styles.warn,
      pressed && { opacity: 0.88 },
    ]}
  >
    <Icon
      name={icon}
      size={22}
      color={tone === 'good' ? Colors.forest : tone === 'warn' ? Colors.amberInk : Colors.terracottaDeep}
      strokeWidth={tone === 'good' ? 2.6 : 2}
    />
    <Text style={[styles.value, tone === 'good' && { color: Colors.forestDeep }]} numberOfLines={1} adjustsFontSizeToFit>
      {value}
    </Text>
    <Text style={styles.label} numberOfLines={1}>{label}</Text>
  </Pressable>
);

export interface StatTilesProps {
  verified: boolean;
  listings: number;
  rating: number;
  reviewCount: number;
  onVerified: () => void;
  onListings: () => void;
  onRating: () => void;
}

/** Client drawing: three tiles under the name (verified, total listings, rating). */
export const StatTiles: React.FC<StatTilesProps> = ({ verified, listings, rating, reviewCount, onVerified, onListings, onRating }) => {
  const ratingText = reviewCount > 0 ? rating.toFixed(1) : t('dashboard.ratingNew');
  return (
    <View style={styles.row}>
      <Tile
        icon={verified ? 'check' : 'clock'}
        value={verified ? t('dashboard.verifiedTile') : t('dashboard.notVerifiedTile')}
        label={t('verification.title')}
        tone={verified ? 'good' : 'warn'}
        onPress={onVerified}
        accessibilityLabel={verified ? t('dashboard.verifiedTile') : t('dashboard.notVerifiedTile')}
      />
      <Tile
        icon="grid"
        value={String(listings)}
        label={t('dashboard.listingsTile')}
        onPress={onListings}
        accessibilityLabel={`${listings} ${t('dashboard.listingsTile')}`}
      />
      <Tile
        icon="star"
        value={ratingText}
        label={t('dashboard.ratingTile')}
        onPress={onRating}
        accessibilityLabel={`${t('dashboard.ratingTile')} ${ratingText}`}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1,
    minHeight: 96,
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  good: { borderColor: Colors.forest, borderWidth: 1.5, backgroundColor: Colors.forestTint },
  warn: { borderColor: Colors.amberLine, backgroundColor: Colors.amberTint },
  value: { ...font('serif', 600), fontSize: 20, lineHeight: 26, color: Colors.maroon },
  label: { ...font('sans', 500), fontSize: 12.5, lineHeight: 16, color: Colors.muted },
});
