import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { consumerApi, type ConsumerOrder, type ShelfStory, type ShelfView } from '../../../../../shared/src/api';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { AppBar, Button, Chapter, EmptyState, Icon, IconButton, KText, Segmented } from '../../../../../shared/src/ui';
import { formatDate } from '../../../../../shared/src/utils/format';
import { useAppNavigation } from '../../navigation';
import { t } from '../../i18n';
import { errorMessage, firstName } from '../orders/orderHelpers';
import { CertificateCard } from './components/CertificateCard';
import { CertificateLookupSheet } from './components/CertificateLookupSheet';
import { HomePhotos } from './components/HomePhotos';
import { ShelfNiches } from './components/ShelfNiches';
import { StoryList } from './components/StoryList';
import { StorySheet } from './components/StorySheet';

type Section = 'certs' | 'stories' | 'homes';

const plural = (n: number, one: Parameters<typeof t>[0], many: Parameters<typeof t>[0]) => t(n === 1 ? one : many, { count: n });

/**
 * C-SIG1 My Kala Shelf (signature). Arched niches hold what Meera owns; below
 * them the certificate (Pramaan Patra), the stories behind each piece and
 * Ghar Mein Kala home photos.
 */
export const KalaShelfScreen: React.FC = () => {
  const { params, goBack, canGoBack, switchTab, navigate } = useAppNavigation();
  const insets = useSafeAreaInsets();
  const [shelf, setShelf] = useState<ShelfView | null>(null);
  const [orders, setOrders] = useState<ConsumerOrder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [section, setSection] = useState<Section>((params?.section as Section) ?? 'certs');
  const [story, setStory] = useState<ShelfStory | null>(null);
  const [lookup, setLookup] = useState(false);

  const scrollRef = useRef<ScrollView>(null);
  const offsets = useRef<Partial<Record<Section, number>>>({});
  const jumpedOnOpen = useRef(false);

  const load = useCallback(async () => {
    try {
      const [s, o] = await Promise.all([
        consumerApi.shelf(),
        consumerApi.orders(undefined, 1).then((p) => p.items).catch(() => [] as ConsumerOrder[]),
      ]);
      setShelf(s);
      setOrders(o);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const jump = (key: Section) => {
    setSection(key);
    const y = offsets.current[key];
    if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
  };

  const onSectionLayout = (key: Section) => (y: number) => {
    offsets.current[key] = y;
    // Opened from "Certificates" on C13: land on that section once laid out.
    if (!jumpedOnOpen.current && params?.section === key && key !== 'certs') {
      jumpedOnOpen.current = true;
      setTimeout(() => jump(key), 50);
    }
  };

  const back = () => (canGoBack ? goBack() : switchTab('Account'));

  const header = (
    <View style={styles.pad}>
      <AppBar
        title={t('shelf.title')}
        onBack={back}
        backLabel={t('common.back')}
        right={<IconButton icon="qr" label={t('shelf.lookupA11y')} onPress={() => setLookup(true)} />}
      />
    </View>
  );

  if (!shelf) {
    return (
      <View style={styles.root}>
        {header}
        <View style={styles.pad}>
          {error ? (
            <EmptyState icon="wifi-off" title={t('shelf.loadError')} body={error}>
              <Button title={t('common.retry')} variant="secondary" block onPress={load} />
            </EmptyState>
          ) : (
            <ActivityIndicator color={Colors.terracotta} style={styles.loading} accessibilityLabel={t('common.loading')} />
          )}
        </View>
      </View>
    );
  }

  const certs = shelf.certificates;
  const firstCert = certs[0];
  const artist = firstName(firstCert?.artwork.artistName);
  const reviewable = orders.find((o) => o.canReview && !o.reviewed);
  const nextArrival = certs.find((c) => c.status === 'pending_delivery' && c.expectedDeliveryAt)?.expectedDeliveryAt;
  const addHint = reviewable
    ? t('shelf.addNow')
    : nextArrival
      ? t('shelf.addAfter', { date: formatDate(nextArrival, true) })
      : t('shelf.addAfterDelivery');
  const anyPending = certs.some((c) => c.status === 'pending_delivery');

  return (
    <View style={styles.root}>
      {header}
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.terracotta} />}
      >
        <ShelfNiches
          certificates={certs}
          onOpen={() => jump('certs')}
          onEmpty={() => switchTab('Discover')}
        />
        <View style={styles.caption}>
          <KText variant="caption" weight={600}>{plural(certs.length, 'shelf.capCertOne', 'shelf.capCertMany')}</KText>
          <KText variant="caption" weight={600}>{plural(shelf.stories.length, 'shelf.capStoryOne', 'shelf.capStoryMany')}</KText>
          <KText variant="caption" weight={600}>
            {shelf.myWall.length === 0 ? t('shelf.capHomesNone') : plural(shelf.myWall.length, 'shelf.capHomeOne', 'shelf.capHomeMany')}
          </KText>
        </View>

        <Segmented
          options={[
            { key: 'certs', label: t('shelf.certificates') },
            { key: 'stories', label: t('shelf.stories') },
            { key: 'homes', label: t('shelf.homes') },
          ]}
          value={section}
          onChange={jump}
          style={styles.mt16}
        />

        <View onLayout={(e) => onSectionLayout('certs')(e.nativeEvent.layout.y)} style={styles.section}>
          <Chapter title={certs.length > 1 ? t('shelf.certificateTitleMany') : t('shelf.certificateTitle')} />
          {certs.length === 0 ? (
            <EmptyState title={t('shelf.emptyTitle')} body={t('shelf.emptyBody')}>
              <Button title={t('orders.browse')} block onPress={() => switchTab('Discover')} />
            </EmptyState>
          ) : (
            certs.map((c) => (
              <CertificateCard key={c.certificateId} cert={c} onOpenArtwork={() => navigate('Details', { artworkId: c.artwork.id })} />
            ))
          )}
        </View>

        <View onLayout={(e) => onSectionLayout('stories')(e.nativeEvent.layout.y)} style={styles.section}>
          <Chapter title={certs.length > 1 ? t('shelf.storiesTitleMany') : t('shelf.storiesTitle')} />
          {shelf.stories.length === 0 ? (
            <KText variant="caption">{t('shelf.storiesNone')}</KText>
          ) : (
            <StoryList stories={shelf.stories} onRead={setStory} />
          )}
        </View>

        <View onLayout={(e) => onSectionLayout('homes')(e.nativeEvent.layout.y)} style={styles.section}>
          <Chapter title={t('shelf.homesTitle')} />
          <HomePhotos
            others={shelf.homePhotos}
            mine={shelf.myWall}
            addHint={addHint}
            onAdd={reviewable ? () => navigate('RateReview', { orderId: reviewable.id }) : undefined}
          />
        </View>

        {anyPending && artist ? (
          <View style={styles.note}>
            <Icon name="send" size={20} color={Colors.terracottaDeep} />
            <KText variant="caption" color="ink" style={styles.flex}>
              <KText variant="caption" color="ink" weight={700}>{t('shelf.afterDeliveryLead')} </KText>
              {t('shelf.afterDeliveryBody', { artist })}
            </KText>
          </View>
        ) : null}
      </ScrollView>

      <StorySheet
        story={story}
        onClose={() => setStory(null)}
        onVisitArtist={(id) => {
          setStory(null);
          navigate('ArtistProfile', { artistId: id });
        }}
      />
      <CertificateLookupSheet visible={lookup} onClose={() => setLookup(false)} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.cream },
  pad: { paddingHorizontal: 16 },
  content: { paddingHorizontal: 16, paddingBottom: 32 },
  loading: { marginTop: 48 },
  caption: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 12, paddingHorizontal: 4 },
  mt16: { marginTop: 16 },
  section: { marginTop: 24, gap: 10 },
  note: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    marginTop: 24,
    padding: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.terracotta,
    borderRadius: Radius.md,
    backgroundColor: Colors.paper,
  },
  flex: { flex: 1 },
});
