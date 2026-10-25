import React, { useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { consumerApi, publicApi, type ArtworkCard, type Quote } from '../../../../../shared/src/api';
import { AppBar, Button, EmptyState, KText, Screen, SectionHeader, StickyCTA } from '../../../../../shared/src/ui';
import { useAppNavigation } from '../../navigation';
import { useBagStore, useSavedStore } from '../../store';
import { t } from '../../i18n';
import { ArtworkRow } from '../explore/components/ArtworkCards';
import { firstName, formatINR, usePlatformRules } from '../explore/components/format';
import { NoteCard } from '../details/components/DetailParts';
import { CartItemCard } from './components/CartItemCard';
import { BillSummary, RakshaCard, totalsFromCards, totalsFromQuote } from './components/Money';

/** C7 Cart: originals only (quantity 1), Kala Raksha note, bill with GST and shipping, checkout. */
export const CartScreen: React.FC = () => {
  const { navigate, goBack, canGoBack, reset } = useAppNavigation();
  const items = useBagStore((s) => s.items);
  const remove = useBagStore((s) => s.remove);
  const savedView = useSavedStore((s) => s.view);
  const fetchSaved = useSavedStore((s) => s.fetch);
  const toggleSaved = useSavedStore((s) => s.toggle);

  const [quote, setQuote] = useState<Quote | null>(null);
  const [suggestion, setSuggestion] = useState<ArtworkCard | null>(null);
  const idsKey = items.map((i) => i.id).join(',');
  const { gstPercent, damageHours } = usePlatformRules(items[0]?.pricing);

  // Server quote: authoritative totals and availability.
  useEffect(() => {
    if (!idsKey) {
      setQuote(null);
      return;
    }
    let live = true;
    consumerApi
      .quote(idsKey.split(','))
      .then((q) => live && setQuote(q))
      .catch(() => live && setQuote(null));
    return () => {
      live = false;
    };
  }, [idsKey]);

  // "Complete the story": another work by the first artist in the cart.
  const firstArtistId = items[0]?.artistId;
  useEffect(() => {
    if (!firstArtistId) {
      setSuggestion(null);
      return;
    }
    let live = true;
    publicApi
      .artworks({ artistId: firstArtistId, pageSize: 6 })
      .then((page) => {
        if (!live) return;
        const inBag = new Set(idsKey.split(','));
        setSuggestion(page.items.find((a) => !inBag.has(a.id) && a.status === 'live') ?? null);
      })
      .catch(() => live && setSuggestion(null));
    return () => {
      live = false;
    };
  }, [firstArtistId, idsKey]);

  const unavailable = useMemo(
    () => new Set((quote?.lines ?? []).filter((l) => !l.available).map((l) => l.artworkId)),
    [quote],
  );
  const totals = quote ? totalsFromQuote(quote) : totalsFromCards(items);
  const artistNames = Array.from(new Set(items.map((i) => i.artistName)));
  const back = () => (canGoBack ? goBack() : reset('Home'));

  const moveToSaved = async (a: ArtworkCard) => {
    try {
      if (!savedView) await fetchSaved();
      if (!useSavedStore.getState().ids.includes(a.id)) await toggleSaved(a.id);
      remove(a.id);
    } catch {
      Alert.alert(t('artwork.saveError'));
    }
  };

  const header = (
    <AppBar title={t('cart.title', { count: items.length })} onBack={back} backLabel={t('common.back')} />
  );

  if (!items.length) {
    return (
      <Screen>
        {header}
        <EmptyState icon="bag" title={t('cart.emptyTitle')} body={t('cart.emptyBody')} style={styles.empty}>
          <Button title={t('cart.browse')} block onPress={() => navigate('Discover', { view: 'artworks' })} />
        </EmptyState>
      </Screen>
    );
  }

  const total = formatINR(totals.total);

  return (
    <View style={styles.flex}>
      <Screen>
        {header}
        <View style={styles.list}>
          {items.map((a) => (
            <CartItemCard
              key={a.id}
              item={a}
              unavailable={unavailable.has(a.id)}
              onOpen={() => navigate('Details', { artworkId: a.id })}
              onMoveToSaved={() => moveToSaved(a)}
              onRemove={() => remove(a.id)}
            />
          ))}
        </View>

        <RakshaCard
          style={styles.mt}
          title={t('cart.holdsPayment')}
          text={
            artistNames.length === 1
              ? t('cart.heldBody', { amount: total, artist: firstName(artistNames[0]) })
              : t('cart.heldBodyMany', { amount: total })
          }
        />

        <BillSummary
          style={styles.mt2}
          totals={totals}
          gstPercent={gstPercent}
          totalLabel={t('cart.total')}
          extra={[t('cart.gstInvoice'), t('cart.gstInvoiceValue')]}
        />

        {damageHours ? <NoteCard icon="undo" text={t('common.damageOnly', { hours: damageHours })} style={styles.mt2} /> : null}

        {suggestion ? (
          <View style={styles.mt2}>
            <SectionHeader title={t('cart.completeStory')} />
            <ArtworkRow
              item={suggestion}
              meta="none"
              imageWidth={76}
              imageHeight={76}
              onPress={() => navigate('Details', { artworkId: suggestion.id })}
              style={styles.mt1}
            />
            <KText variant="caption" style={styles.mt1}>
              {t('cart.alsoBy', { artist: firstName(suggestion.artistName), price: formatINR(suggestion.pricing.buyerPrice) })}
            </KText>
          </View>
        ) : null}
      </Screen>

      <StickyCTA style={styles.cta}>
        <View style={styles.totalRow}>
          <KText variant="caption">{t('cart.total')}</KText>
          <KText variant="price" style={styles.totalPrice}>{total}</KText>
        </View>
        <Button
          title={t('cart.checkout')}
          icon="lock"
          block
          disabled={unavailable.size > 0}
          onPress={() => navigate('Checkout')}
        />
      </StickyCTA>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  empty: { marginTop: 32 },
  list: { gap: 12, marginTop: 4 },
  mt1: { marginTop: 10 },
  mt: { marginTop: 16 },
  mt2: { marginTop: 24 },
  cta: { flexDirection: 'column', alignItems: 'stretch', gap: 8 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  totalPrice: { fontSize: 22, lineHeight: 28 },
});
