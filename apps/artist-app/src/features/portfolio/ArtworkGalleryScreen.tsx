import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import {
  artistApi,
  type ArtistArtworkList,
  type ArtistOrder,
  type Artwork,
  type ArtworkStatus,
} from '../../../../../shared/src/api';
import {
  AppBar,
  Button,
  Card,
  Chip,
  EmptyState,
  Icon,
  IconButton,
  KText,
  Screen,
  Segmented,
  TrustStrip,
} from '../../../../../shared/src/ui';
import { useAppNavigation } from '../../navigation';
import { useUploadDraftStore } from '../../store';
import { t } from '../../i18n';
import { errorText, useRemote } from '../dashboard/useRemote';
import { ArtworkCard } from './ArtworkCard';

type Tab = 'live' | 'review' | 'drafts' | 'sold';

const TAB_STATUSES: Record<Tab, ArtworkStatus[]> = {
  live: ['live'],
  review: ['pending_review'],
  drafts: ['draft', 'edit_required', 'rejected'],
  sold: ['sold'],
};

const EMPTY: Record<Tab, () => string> = {
  live: () => t('artworks.emptyLive'),
  review: () => t('artworks.emptyReview'),
  drafts: () => t('artworks.emptyDrafts'),
  sold: () => t('artworks.emptySold'),
};

interface GalleryData {
  list: ArtistArtworkList;
  orders: ArtistOrder[];
}

const isTab = (v: unknown): v is Tab => v === 'live' || v === 'review' || v === 'drafts' || v === 'sold';

/** A6 My artworks: four status tabs, an art-form filter, and a next step on every card. */
export const ArtworkGalleryScreen: React.FC = () => {
  const { params, navigate, goBack, canGoBack } = useAppNavigation();
  const [tab, setTab] = useState<Tab>(isTab(params?.tab) ? params.tab : 'live');
  const [filter, setFilter] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const showSent = params?.notice === 'sent';

  const { data, setData, error, loading, refreshing, refresh, reload } = useRemote<GalleryData>(async () => {
    const [list, orders] = await Promise.all([
      artistApi.artworks(),
      // Orders only decorate the Sold tab; the gallery still works without them.
      artistApi.orders().then((o) => o.items).catch(() => [] as ArtistOrder[]),
    ]);
    return { list, orders };
  });

  const counts = data?.list.counts;
  const tabCount = (k: Tab) => (counts ? TAB_STATUSES[k].reduce((n, s) => n + (counts[s] ?? 0), 0) : 0);

  const inTab = useMemo(
    () => (data ? data.list.items.filter((a) => TAB_STATUSES[tab].includes(a.status)) : []),
    [data, tab],
  );
  const artForms = useMemo(
    () => Array.from(new Set(inTab.map((a) => a.artForm).filter((f): f is string => !!f))),
    [inTab],
  );
  const shown = filter && artForms.includes(filter) ? inTab.filter((a) => a.artForm === filter) : inTab;

  const orderFor = (a: Artwork) => data?.orders.find((o) => o.artwork.id === a.id || o.artwork.slug === a.slug);

  const newArtwork = () => {
    useUploadDraftStore.getState().reset();
    navigate('UploadArtwork');
  };

  const confirmDelete = (a: Artwork) => {
    Alert.alert(t('artworks.deleteTitle'), t('artworks.deleteBody', { title: a.title }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('artworks.delete'),
        style: 'destructive',
        onPress: async () => {
          setActionError(null);
          try {
            await artistApi.deleteArtwork(a.id);
            setData((d) =>
              d
                ? {
                    ...d,
                    list: {
                      items: d.list.items.filter((x) => x.id !== a.id),
                      counts: { ...d.list.counts, [a.status]: Math.max(0, (d.list.counts[a.status] ?? 1) - 1) },
                    },
                  }
                : d,
            );
          } catch (err) {
            setActionError(errorText(err));
          }
        },
      },
    ]);
  };

  const soldTotal = counts?.sold ?? 0;
  const soldShown = tab === 'sold' ? inTab.length : 0;

  return (
    <Screen
      header={
        <AppBar
          large
          title={t('artworks.title')}
          onBack={canGoBack ? goBack : undefined}
          right={<IconButton icon="plus" label={t('artworks.newArtwork')} size={48} onPress={newArtwork} />}
        />
      }
      refreshing={refreshing}
      onRefresh={refresh}
      contentStyle={styles.content}
    >
      <Segmented<Tab>
        tall
        value={tab}
        onChange={(k) => {
          setTab(k);
          setFilter(null);
        }}
        options={[
          { key: 'live', label: `${t('artworks.tabLive')}\n${tabCount('live')}` },
          { key: 'review', label: `${t('artworks.tabReview')}\n${tabCount('review')}` },
          { key: 'drafts', label: `${t('artworks.tabDrafts')}\n${tabCount('drafts')}` },
          { key: 'sold', label: `${t('artworks.tabSold')}\n${tabCount('sold')}` },
        ]}
      />

      {showSent ? <TrustStrip icon="send" text={t('artworks.sentNotice')} style={styles.gap} /> : null}
      {actionError ? (
        <Card tone="alert" flat style={styles.gap}>
          <KText variant="bodySm" color="roseInk">{actionError}</KText>
        </Card>
      ) : null}

      {artForms.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} style={styles.gap}>
          <Chip label={t('artworks.filterAll')} selected={!filter} onPress={() => setFilter(null)} style={styles.chip} />
          {artForms.map((f) => (
            <Chip key={f} label={f} selected={filter === f} onPress={() => setFilter(f)} style={styles.chip} />
          ))}
        </ScrollView>
      ) : null}

      {loading && !data ? (
        <ActivityIndicator color={Colors.terracotta} style={{ marginTop: 48 }} />
      ) : !data ? (
        <EmptyState icon="wifi-off" title={t('artworks.loadError')} body={error ?? undefined}>
          <Button title={t('common.retry')} icon="refresh" block onPress={reload} />
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState title={EMPTY[tab]()} body={t('artworks.emptyBody')} style={styles.gap}>
          <Button title={t('dashboard.upload')} icon="plus" size="lg" block onPress={newArtwork} />
        </EmptyState>
      ) : (
        <View style={styles.list}>
          {shown.map((a) => (
            <ArtworkCard
              key={a.id}
              artwork={a}
              order={a.status === 'sold' ? orderFor(a) : undefined}
              onContinue={
                ['draft', 'edit_required', 'rejected'].includes(a.status)
                  ? () => navigate('UploadArtwork', { artworkId: a.id, step: a.photos.length >= 3 ? 'details' : 'photos' })
                  : undefined
              }
              onDelete={a.status === 'draft' || a.status === 'rejected' ? () => confirmDelete(a) : undefined}
              onRequestChange={a.status === 'live' ? () => navigate('HelpSupport', { category: 'other' }) : undefined}
            />
          ))}

          {tab === 'live' ? (
            <Card flat>
              <View style={styles.tip}>
                <Icon name="sparkles" size={20} color={Colors.terracottaDeep} />
                <KText variant="bodySm" style={{ flex: 1 }}>{t('artworks.makingOfTip')}</KText>
              </View>
            </Card>
          ) : null}

          {tab === 'sold' && soldTotal > soldShown ? (
            <KText variant="caption" center>{t('artworks.soldCount', { count: soldTotal })}</KText>
          ) : null}
        </View>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: { paddingTop: 4, paddingBottom: 32 },
  gap: { marginTop: 12 },
  filters: { gap: 8, paddingRight: 16 },
  chip: { minHeight: 48 },
  list: { gap: 12, marginTop: 14 },
  tip: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
});
