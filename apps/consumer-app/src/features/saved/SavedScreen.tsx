import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import type { WishlistItem } from '../../../../../shared/src/api';
import { AppBar, Button, Card, EmptyState, Icon, KText, Screen } from '../../../../../shared/src/ui';
import { Colors } from '../../../../../shared/src/theme/colors';
import { font } from '../../../../../shared/src/theme/typography';
import { useAppNavigation } from '../../navigation';
import { useBagStore, useSavedStore } from '../../store';
import { t } from '../../i18n';
import { ErrorView, LoadingView } from '../explore/components/common';
import { ArtworkRow } from '../explore/components/ArtworkCards';
import { firstName, formatINR } from '../explore/components/format';
import { toArtworkCard } from '../details/artworkCard';

/** C6 Saved: wishlist, price-drop note, add to cart, unsave. */
export const SavedScreen: React.FC = () => {
  const { navigate } = useAppNavigation();
  const view = useSavedStore((s) => s.view);
  const ids = useSavedStore((s) => s.ids);
  const loading = useSavedStore((s) => s.loading);
  const fetchSaved = useSavedStore((s) => s.fetch);
  const toggle = useSavedStore((s) => s.toggle);
  const bagIds = useBagStore((s) => s.items.map((i) => i.id).join(','));
  const addToBag = useBagStore((s) => s.add);
  const [refreshing, setRefreshing] = useState(false);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    fetchSaved().finally(() => setTried(true));
  }, [fetchSaved]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchSaved();
    setRefreshing(false);
  };

  // Hide unsaved items right away (the store updates ids optimistically).
  const items: WishlistItem[] = (view?.items ?? []).filter((i) => ids.includes(i.artwork.id));
  const drop = items.find((i) => i.priceDropped && i.artwork.pricing.previousBuyerPrice);

  const remove = async (id: string) => {
    try {
      await toggle(id);
    } catch {
      Alert.alert(t('artwork.saveError'));
    }
  };

  const header = (
    <AppBar
      large
      title={t('saved.title')}
      right={
        items.length ? (
          <KText variant="caption">{items.length === 1 ? t('saved.countOne') : t('saved.count', { count: items.length })}</KText>
        ) : null
      }
    />
  );

  if (!view) {
    return (
      <Screen scroll={false}>
        {header}
        {loading || !tried ? <LoadingView /> : <ErrorView message={t('saved.loadError')} onRetry={fetchSaved} />}
      </Screen>
    );
  }

  if (!items.length) {
    return (
      <Screen refreshing={refreshing} onRefresh={onRefresh}>
        {header}
        <EmptyState icon="heart" title={t('saved.emptyTitle')} body={t('saved.emptyBody')} style={styles.empty}>
          <Button title={t('saved.browse')} block onPress={() => navigate('Discover', { view: 'artworks' })} />
        </EmptyState>
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      {header}

      {drop ? (
        <Card tone="amber" flat padding={12}>
          <View style={styles.dropRow}>
            <Icon name="trend" size={20} color={Colors.amberInk} />
            <Text style={styles.dropText}>
              <Text style={styles.bold}>{t('saved.priceDropTitle', { title: drop.artwork.title })} </Text>
              {t('saved.priceDropNote', {
                artist: firstName(drop.artwork.artistName),
                was: formatINR(drop.artwork.pricing.previousBuyerPrice),
                now: formatINR(drop.artwork.pricing.buyerPrice),
              })}
            </Text>
          </View>
        </Card>
      ) : null}

      <View style={styles.list}>
        {items.map(({ artwork: a }) => {
          const inBag = bagIds.split(',').includes(a.id);
          const sold = a.status === 'sold';
          return (
            <ArtworkRow key={a.id} item={a} meta="shipping" onPress={() => navigate('Details', { artworkId: a.id })}>
              {sold ? (
                <KText variant="label" color="roseInk">{t('artwork.sold')}</KText>
              ) : inBag ? (
                <Button title={t('artwork.goToCart')} size="sm" variant="secondary" onPress={() => navigate('Cart')} />
              ) : (
                <Button
                  title={t('artwork.addToCart')}
                  size="sm"
                  variant={a.priceDropped ? 'primary' : 'secondary'}
                  onPress={() => addToBag(toArtworkCard(a))}
                />
              )}
              <Pressable
                onPress={() => remove(a.id)}
                accessibilityRole="button"
                accessibilityLabel={t('saved.remove', { title: a.title })}
                hitSlop={4}
                style={({ pressed }) => [styles.heart, pressed && { opacity: 0.8 }]}
              >
                <Icon name="heart" size={20} color={Colors.terracotta} filled />
              </Pressable>
            </ArtworkRow>
          );
        })}
      </View>

      <View style={styles.note}>
        <Icon name="sparkles" size={16} color={Colors.muted} />
        <KText variant="caption" style={{ flex: 1 }}>{t('saved.onlyOne')}</KText>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  empty: { marginTop: 32 },
  dropRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dropText: { ...font('sans', 400), fontSize: 14.5, lineHeight: 20, color: Colors.amberInk, flex: 1 },
  bold: { ...font('sans', 700) },
  list: { gap: 12, marginTop: 16 },
  heart: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 16 },
});
