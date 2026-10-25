import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Share, StyleSheet, Text, View } from 'react-native';
import { publicApi, type ArtworkDetail } from '../../../../../shared/src/api';
import { Button, Chapter, KText, Passport, Screen, SectionHeader, Stars, TrustStrip } from '../../../../../shared/src/ui';
import { Colors } from '../../../../../shared/src/theme/colors';
import { font } from '../../../../../shared/src/theme/typography';
import { useAppNavigation } from '../../navigation';
import { useBagStore, useCatalogStore, useSavedStore } from '../../store';
import { t } from '../../i18n';
import { ErrorView, LoadingView } from '../explore/components/common';
import { MiniArtwork } from '../explore/components/ArtworkCards';
import { HRow } from '../explore/components/HomeSections';
import { errorMessage, firstName, formatINR, joinMeta, sizeText, usePlatformRules } from '../explore/components/format';
import { BuyBar } from './components/BuyBar';
import { CertificateCard, FactsGrid, MakingOfStrip, NoteCard, PriceBlock, QuoteBlock } from './components/DetailParts';
import { HeroGallery, OverlayButton } from './components/HeroGallery';
import { toArtworkCard } from './artworkCard';

const SITE = 'https://kalasetuco.com';

/** C4 Artwork detail: art info, artist passport, making-of, certificate, then pricing and the buy bar. */
export const DetailsScreen: React.FC = () => {
  const { params, goBack, navigate, canGoBack, reset } = useAppNavigation();
  const artworkId: string | undefined = params?.artworkId;

  const [detail, setDetail] = useState<ArtworkDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const inCart = useBagStore((s) => (detail ? s.items.some((i) => i.id === detail.id) : false));
  const addToBag = useBagStore((s) => s.add);
  const savedView = useSavedStore((s) => s.view);
  const savedIds = useSavedStore((s) => s.ids);
  const fetchSaved = useSavedStore((s) => s.fetch);
  const toggleSaved = useSavedStore((s) => s.toggle);
  const mediums = useCatalogStore((s) => s.categories?.mediums);
  const { gstPercent, damageHours } = usePlatformRules(detail?.pricing);

  const load = useCallback(async () => {
    if (!artworkId) {
      setError(t('artwork.notFound'));
      return;
    }
    try {
      setError(null);
      setDetail(await publicApi.artwork(artworkId));
    } catch (err) {
      const status = (err as { status?: number })?.status;
      setError(status === 404 ? t('artwork.notFound') : errorMessage(err, t('artwork.loadError')));
    }
  }, [artworkId]);

  useEffect(() => {
    // Details -> Details ("More by") reuses this component: drop the old artwork first.
    setDetail((prev) => (prev && prev.id !== artworkId && prev.slug !== artworkId ? null : prev));
    load();
    if (!savedView) fetchSaved();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const back = () => (canGoBack ? goBack() : reset('Home'));

  if (!detail) {
    return (
      <Screen scroll={false}>
        <View style={styles.topBack}>
          <OverlayButton icon="chev-l" label={t('artwork.back')} onPress={back} />
        </View>
        {error ? <ErrorView message={error} onRetry={load} /> : <LoadingView />}
      </Screen>
    );
  }

  const d = detail;
  const a = d.artist;
  const artistFirst = firstName(a.name);
  const saved = savedView ? savedIds.includes(d.id) : d.saved;
  const sold = d.status === 'sold';
  const total = formatINR(d.pricing.total);
  const mediumLabel = d.materials || mediums?.find((m) => m.value === d.medium)?.label || '';

  const facts: [string, string][] = [
    [t('artwork.size'), sizeText(d.widthIn, d.heightIn)],
    [t('artwork.medium'), mediumLabel],
    [t('artwork.edition'), t('common.original')],
    [t('artwork.certificate'), t('artwork.certificateValue')],
  ].filter(([, v]) => !!v) as [string, string][];

  const passportRows: [string, string][] = [
    [t('artwork.from'), joinMeta(a.village, a.district, a.state).replace(/ · /g, ', ')],
    [t('artwork.lineage'), a.lineage ?? ''],
    [
      t('artwork.practising'),
      a.practisingSince
        ? t('artwork.practisingValue', {
            year: a.practisingSince,
            years: a.yearsPractising ?? new Date().getFullYear() - a.practisingSince,
          })
        : '',
    ],
    [t('artwork.speaks'), a.languages.join(', ')],
  ].filter(([, v]) => !!v) as [string, string][];

  const onToggleSave = async () => {
    try {
      await toggleSaved(d.id);
    } catch {
      Alert.alert(t('artwork.saveError'));
    }
  };

  const onShare = () => {
    Share.share({
      title: d.title,
      message: t('artwork.shareMessage', { title: d.title, artist: d.artistName, url: `${SITE}/marketplace/${d.slug}` }),
    }).catch(() => {});
  };

  const onBuyNow = () => {
    if (!inCart) addToBag(toArtworkCard(d));
    navigate('Checkout');
  };

  return (
    <View style={styles.flex}>
      <Screen contentStyle={styles.content}>
        <HeroGallery
          photos={d.photos.length ? d.photos : d.imageUrl ? [{ url: d.imageUrl, role: 'front' }] : []}
          title={d.title}
          saved={saved}
          onBack={back}
          onShare={onShare}
          onToggleSave={onToggleSave}
        />

        <Text style={styles.title} accessibilityRole="header">{d.title}</Text>
        <View style={styles.subRow}>
          <KText variant="caption" style={styles.flex}>{joinMeta(d.artForm, d.artFormStyle, d.styleCategory)}</KText>
          {d.rating ? (
            <View style={styles.rating} accessible accessibilityLabel={t('artwork.ratingLabel', { rating: d.rating })}>
              <Stars value={d.rating} />
              <KText variant="caption">{d.rating.toFixed(1)}</KText>
            </View>
          ) : null}
        </View>

        <PriceBlock pricing={d.pricing} priceDropped={d.priceDropped} gstPercent={gstPercent} />

        <FactsGrid facts={facts} style={styles.mt1} />

        {d.description ? (
          <View style={styles.mt}>
            <SectionHeader title={t('artwork.about')} />
            <KText variant="bodyLg" style={styles.mt1}>{d.description}</KText>
          </View>
        ) : null}

        {!sold ? (
          <TrustStrip
            title={t('artwork.heldStrip', { amount: total })}
            text={t('artwork.heldStripBody', { artist: artistFirst })}
            style={styles.mt}
          />
        ) : null}

        <Chapter title={t('artwork.passport')} style={styles.mt2} />
        <Passport
          name={a.name}
          eyebrow={t('artwork.madeBy')}
          avatar={a.avatarUrl}
          rows={passportRows}
          style={styles.mt1}
        >
          <Button
            title={t('artwork.readKatha', { name: artistFirst })}
            variant="ghost"
            size="sm"
            iconRight="chev-r"
            onPress={() => navigate('ArtistProfile', { artistId: a.id })}
            style={styles.ghost}
          />
        </Passport>

        {d.makingOf.length ? (
          <>
            <Chapter title={t('artwork.makingOf')} style={styles.mt2} />
            <View style={styles.mt1}>
              <MakingOfStrip steps={d.makingOf} />
            </View>
          </>
        ) : null}

        {d.quote ? <QuoteBlock text={d.quote} by={a.name} style={styles.mt} /> : null}

        <Chapter title={t('artwork.pramaan')} style={styles.mt2} />
        <CertificateCard
          certificateId={d.certificateId}
          checks={d.trustChecks}
          body={d.certificateId ? t('artwork.pramaanBody') : t('artwork.pramaanPending')}
          pending={!d.certificateId}
          qrLabel={d.certificateId ? t('artwork.qrLabel', { id: d.certificateId }) : t('artwork.pramaanPending')}
          style={styles.mt1}
        />

        <NoteCard
          icon="undo"
          text={t('common.damageOnly', { hours: damageHours ?? d.damageWindowHours })}
          style={styles.mt2}
        />

        {d.moreByArtist.length ? (
          <View style={styles.mt2}>
            <SectionHeader title={t('artwork.moreBy', { artist: artistFirst })} />
            <View style={styles.mt1}>
              <HRow>
                {d.moreByArtist.map((m) => (
                  <MiniArtwork key={m.id} item={m} width={150} onPress={() => navigate('Details', { artworkId: m.id })} />
                ))}
              </HRow>
            </View>
          </View>
        ) : null}
      </Screen>

      <BuyBar
        heldText={t('artwork.heldTag', { amount: total })}
        inCart={inCart}
        sold={sold}
        onAddToCart={() => addToBag(toArtworkCard(d))}
        onGoToCart={() => navigate('Cart')}
        onBuyNow={onBuyNow}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 32 },
  topBack: { paddingTop: 10 },
  title: { ...font('serif', 600), fontSize: 30, lineHeight: 35, color: Colors.maroon, marginTop: 16 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ghost: { paddingHorizontal: 0 },
  mt1: { marginTop: 10 },
  mt: { marginTop: 16 },
  mt2: { marginTop: 28 },
});
