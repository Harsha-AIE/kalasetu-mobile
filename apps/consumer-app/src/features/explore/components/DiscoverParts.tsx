import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ArtistCard, ArtworkSort, DiscoverView } from '../../../../../../shared/src/api';
import { Avatar, Chip, GoldFill, Icon, KText, Segmented, Stars } from '../../../../../../shared/src/ui';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';
import { t } from '../../../i18n';
import { formatINR, joinMeta } from './format';

export type SizeFilter = 'upto_18' | '18_24' | 'over_24';

export interface ArtworkFilters {
  artForm: string | null;
  style: string | null;
  maxPrice: number | null;
  size: SizeFilter | null;
  region: string | null;
  sort: ArtworkSort;
}

export const EMPTY_FILTERS: ArtworkFilters = { artForm: null, style: null, maxPrice: null, size: null, region: null, sort: 'newest' };

export const hasFilters = (f: ArtworkFilters) => !!(f.artForm || f.style || f.maxPrice || f.size || f.region);

export const SIZE_LABEL: Record<SizeFilter, () => string> = {
  upto_18: () => t('discover.sizeSmall'),
  '18_24': () => t('discover.sizeMedium'),
  over_24: () => t('discover.sizeLarge'),
};

export const SORT_LABEL: Record<ArtworkSort, () => string> = {
  newest: () => t('discover.sortNewest'),
  price_asc: () => t('discover.sortPriceLow'),
  price_desc: () => t('discover.sortPriceHigh'),
  top_rated: () => t('discover.sortRating'),
  popular: () => t('discover.sortPopular'),
};

/** Price ceilings offered in the Price sheet (buyer price, GST included). */
export const PRICE_STEPS = [10000, 20000, 30000, 50000];

/* ---------------- Tabs (client drawing: 4 tabs on top) ---------------- */

export const DiscoverTabs: React.FC<{ value: DiscoverView; onChange: (v: DiscoverView) => void }> = ({ value, onChange }) => (
  <Segmented<DiscoverView>
    value={value}
    onChange={onChange}
    tall
    options={[
      { key: 'artists', label: t('discover.tabArtists') },
      { key: 'artworks', label: t('discover.tabArtworks') },
      { key: 'top_rated', label: t('discover.tabTopRated') },
      { key: 'satisfaction', label: t('discover.tabSatisfaction') },
    ]}
  />
);

/* ---------------- Filter chips ---------------- */

export type FilterSheet = 'artForm' | 'style' | 'price' | 'size' | 'region' | 'sort';

interface FilterChipsProps {
  filters: ArtworkFilters;
  onOpen: (sheet: FilterSheet) => void;
  onRemove: (key: keyof Omit<ArtworkFilters, 'sort'>) => void;
  /** Artist tabs only filter by art form. */
  artFormOnly?: boolean;
}

export const FilterChips: React.FC<FilterChipsProps> = ({ filters, onOpen, onRemove, artFormOnly }) => {
  const chip = (key: keyof Omit<ArtworkFilters, 'sort'>, active: string | null, idle: string, sheet: FilterSheet) =>
    active ? (
      <Chip
        key={key}
        label={active}
        selected
        removable
        onPress={() => onRemove(key)}
        style={styles.chipA11y}
      />
    ) : (
      <Chip key={key} label={idle} iconRight="chev-d" onPress={() => onOpen(sheet)} />
    );

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips} contentContainerStyle={styles.chipsIn}>
      {chip('artForm', filters.artForm, t('discover.filterArtForm'), 'artForm')}
      {artFormOnly ? null : (
        <>
          {chip('style', filters.style, t('discover.filterStyle'), 'style')}
          {chip(
            'maxPrice',
            filters.maxPrice ? t('discover.filterPriceUnder', { amount: formatINR(filters.maxPrice) }) : null,
            t('discover.filterPrice'),
            'price',
          )}
          {chip('size', filters.size ? SIZE_LABEL[filters.size]() : null, t('discover.filterSize'), 'size')}
          {chip('region', filters.region, t('discover.filterRegion'), 'region')}
        </>
      )}
    </ScrollView>
  );
};

/* ---------------- Artist result row (Artists / Top rated / Satisfaction tabs) ---------------- */

export const ArtistResultRow: React.FC<{ artist: ArtistCard; emphasis: 'new' | 'rating' | 'reviews'; onPress: () => void }> = ({
  artist,
  emphasis,
  onPress,
}) => {
  const place = joinMeta(artist.village, artist.state);
  const s = artist.stats;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={joinMeta(
        artist.name,
        artist.artForm,
        place,
        t('artwork.ratingLabel', { rating: s.rating }),
        t('discover.reviewsShort', { count: s.reviewCount }),
        t('discover.soldShort', { count: s.sold }),
      )}
      style={({ pressed }) => [styles.artist, styles.artistGold, pressed && { opacity: 0.92 }]}
    >
      <GoldFill />
      <Avatar source={artist.avatarUrl} name={artist.name} size={64} verified={artist.verified} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>{artist.name}</Text>
          {artist.verified ? <Icon name="shield" size={16} color={Colors.forest} /> : null}
        </View>
        <KText variant="caption" numberOfLines={1}>{joinMeta(artist.artForm, place)}</KText>
        <View style={styles.statRow}>
          <Stars value={s.rating} size={14} />
          <Text style={[styles.stat, emphasis === 'rating' && styles.statHi]}>{s.rating.toFixed(1)}</Text>
          <Text style={[styles.stat, emphasis === 'reviews' && styles.statHi]}>
            {t('discover.reviewsShort', { count: s.reviewCount })}
          </Text>
          <Text style={styles.stat}>{t('discover.soldShort', { count: s.sold })}</Text>
        </View>
        {emphasis === 'new' && artist.practisingSince ? (
          <KText variant="caption">{t('discover.since', { year: artist.practisingSince })}</KText>
        ) : null}
      </View>
      <Icon name="chev-r" size={20} color={Colors.muted} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  chips: { marginHorizontal: -16 },
  chipsIn: { gap: 8, paddingHorizontal: 16 },
  chipA11y: { minHeight: 44 },
  artist: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.lg,
    padding: 12,
    minHeight: 88,
  },
  artistGold: { backgroundColor: 'transparent', borderColor: Colors.goldPanelEdge, overflow: 'hidden' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { ...font('serif', 600), fontSize: 17, lineHeight: 22, color: Colors.maroon, flexShrink: 1 },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  stat: { ...font('sans', 500), fontSize: 13, lineHeight: 18, color: Colors.muted },
  statHi: { ...font('sans', 700), color: Colors.maroon },
});
