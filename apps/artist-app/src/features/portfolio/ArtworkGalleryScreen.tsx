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
  Input,
  KText,
  Screen,
  Segmented,
  TrustStrip,
} from '../../../../../shared/src/ui';
import { useAppNavigation } from '../../navigation';
import { useUploadDraftStore } from '../../store';
import { t } from '../../i18n';
import { errorText, useRemote } from '../dashboard/useRemote';
import { Sheet } from '../orders/kit';
import { ArtworkCard } from './ArtworkCard';
import { activeFilterCount, applyFilters, emptyFilters, type GalleryFilters, type GallerySort, type StockFilter } from './filters';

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

const SORT_OPTIONS: { key: GallerySort; label: () => string }[] = [
  { key: 'newest', label: () => t('artworks.sortNewest') },
  { key: 'price_asc', label: () => t('artworks.sortPriceAsc') },
  { key: 'price_desc', label: () => t('artworks.sortPriceDesc') },
  { key: 'views', label: () => t('artworks.sortViews') },
];

/** A6 My artworks: four status tabs, a filter sheet and a sort sheet. */
export const ArtworkGalleryScreen: React.FC = () => {
  const { params, navigate, goBack, canGoBack } = useAppNavigation();
  const [tab, setTab] = useState<Tab>(isTab(params?.tab) ? params.tab : 'live');
  const [filters, setFilters] = useState<GalleryFilters>(emptyFilters());
  const [sort, setSort] = useState<GallerySort>('newest');
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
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
  const shown = useMemo(() => applyFilters(inTab, filters, sort), [inTab, filters, sort]);

  const orderFor = (a: Artwork) => data?.orders.find((o) => o.artwork.id === a.id || o.artwork.slug === a.slug);

  const newArtwork = () => {
    useUploadDraftStore.getState().reset();
    navigate('UploadArtwork');
  };

  const clearAll = () => setFilters(emptyFilters());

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

  const filterCount = activeFilterCount(filters);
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
          setFilters(emptyFilters());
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

      <View style={styles.toolRow}>
        <Button
          title={filterCount ? t('artworks.filterWithCount', { count: filterCount }) : t('artworks.filter')}
          icon="sliders"
          variant="secondary"
          onPress={() => setFilterOpen(true)}
        />
        <Button title={t('artworks.sort')} icon="sort" variant="secondary" onPress={() => setSortOpen(true)} />
      </View>

      {filterCount ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.activeChips} style={styles.gap}>
          {filters.categories.map((c) => (
            <Chip
              key={c}
              label={c}
              removable
              onPress={() => setFilters((f) => ({ ...f, categories: f.categories.filter((x) => x !== c) }))}
            />
          ))}
          {filters.priceMin != null || filters.priceMax != null ? (
            <Chip
              label={
                filters.priceMin != null && filters.priceMax != null
                  ? `₹${filters.priceMin}–₹${filters.priceMax}`
                  : filters.priceMin != null
                    ? `≥ ₹${filters.priceMin}`
                    : `≤ ₹${filters.priceMax}`
              }
              removable
              onPress={() => setFilters((f) => ({ ...f, priceMin: null, priceMax: null }))}
            />
          ) : null}
          {filters.stock !== 'all' ? (
            <Chip
              label={filters.stock === 'in_stock' ? t('artworks.stockInStock') : t('artworks.stockSold')}
              removable
              onPress={() => setFilters((f) => ({ ...f, stock: 'all' }))}
            />
          ) : null}
          <Chip label={t('artworks.clearAll')} plain onPress={clearAll} />
        </ScrollView>
      ) : null}

      {loading && !data ? (
        <ActivityIndicator color={Colors.terracotta} style={{ marginTop: 48 }} />
      ) : !data ? (
        <EmptyState icon="wifi-off" title={t('artworks.loadError')} body={error ?? undefined}>
          <Button title={t('common.retry')} icon="refresh" block onPress={reload} />
        </EmptyState>
      ) : shown.length === 0 && filterCount === 0 ? (
        <EmptyState title={EMPTY[tab]()} body={t('artworks.emptyBody')} style={styles.gap}>
          <Button title={t('dashboard.upload')} icon="plus" size="lg" block onPress={newArtwork} />
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState icon="search" title={t('artworks.noMatches')} body={t('artworks.emptyBody')} style={styles.gap}>
          <Button title={t('artworks.clearAll')} variant="secondary" block onPress={clearAll} />
        </EmptyState>
      ) : (
        <View style={styles.list}>
          <KText variant="caption" center>{t('artworks.countItems', { shown: shown.length, total: inTab.length })}</KText>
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

      <GalleryFilterSheet
        visible={filterOpen}
        artForms={artForms}
        initial={filters}
        onClose={() => setFilterOpen(false)}
        onApply={(next) => {
          setFilters(next);
          setFilterOpen(false);
        }}
      />
      <GallerySortSheet
        visible={sortOpen}
        value={sort}
        onClose={() => setSortOpen(false)}
        onSelect={(next) => {
          setSort(next);
          setSortOpen(false);
        }}
      />
    </Screen>
  );
};

const GalleryFilterSheet: React.FC<{
  visible: boolean;
  artForms: string[];
  initial: GalleryFilters;
  onClose: () => void;
  onApply: (f: GalleryFilters) => void;
}> = ({ visible, artForms, initial, onClose, onApply }) => {
  const [draft, setDraft] = useState<GalleryFilters>(initial);
  const [minText, setMinText] = useState(initial.priceMin?.toString() ?? '');
  const [maxText, setMaxText] = useState(initial.priceMax?.toString() ?? '');

  // Re-seed the draft every time the sheet opens.
  React.useEffect(() => {
    if (visible) {
      setDraft(initial);
      setMinText(initial.priceMin?.toString() ?? '');
      setMaxText(initial.priceMax?.toString() ?? '');
    }
  }, [visible, initial]);

  const apply = () => {
    const priceMin = minText.trim() ? Number(minText) : null;
    const priceMax = maxText.trim() ? Number(maxText) : null;
    onApply({ ...draft, priceMin, priceMax });
  };
  const reset = () => {
    setDraft(emptyFilters());
    setMinText('');
    setMaxText('');
  };

  return (
    <Sheet
      visible={visible}
      title={t('artworks.filterTitle')}
      onClose={onClose}
      footer={
        <>
          <Button title={t('artworks.apply')} variant="trust" size="lg" block onPress={apply} />
          <Button title={t('artworks.reset')} variant="ghost" block onPress={reset} />
        </>
      }
    >
      <KText variant="label">{t('artworks.category')}</KText>
      <View style={styles.wrap}>
        {artForms.map((f) => (
          <Chip
            key={f}
            label={f}
            selected={draft.categories.includes(f)}
            onPress={() =>
              setDraft((d) => ({
                ...d,
                categories: d.categories.includes(f) ? d.categories.filter((x) => x !== f) : [...d.categories, f],
              }))
            }
          />
        ))}
      </View>

      <KText variant="label" style={styles.sheetGap}>{t('artworks.priceRange')}</KText>
      <View style={styles.priceRow}>
        <Input label={t('artworks.priceMin')} value={minText} onChangeText={(v) => setMinText(v.replace(/[^\d]/g, ''))} keyboardType="number-pad" containerStyle={{ flex: 1 }} />
        <Input label={t('artworks.priceMax')} value={maxText} onChangeText={(v) => setMaxText(v.replace(/[^\d]/g, ''))} keyboardType="number-pad" containerStyle={{ flex: 1 }} />
      </View>

      <KText variant="label" style={styles.sheetGap}>{t('artworks.stock')}</KText>
      <Segmented<StockFilter>
        value={draft.stock}
        onChange={(stock) => setDraft((d) => ({ ...d, stock }))}
        options={[
          { key: 'all', label: t('artworks.stockAll') },
          { key: 'in_stock', label: t('artworks.stockInStock') },
          { key: 'sold', label: t('artworks.stockSold') },
        ]}
      />
    </Sheet>
  );
};

const GallerySortSheet: React.FC<{
  visible: boolean;
  value: GallerySort;
  onClose: () => void;
  onSelect: (s: GallerySort) => void;
}> = ({ visible, value, onClose, onSelect }) => (
  <Sheet visible={visible} title={t('artworks.sortTitle')} onClose={onClose}>
    <View style={styles.wrap}>
      {SORT_OPTIONS.map((o) => (
        <Chip key={o.key} label={o.label()} selected={value === o.key} onPress={() => onSelect(o.key)} style={{ alignSelf: 'stretch' }} />
      ))}
    </View>
  </Sheet>
);

const styles = StyleSheet.create({
  content: { paddingTop: 4, paddingBottom: 32 },
  gap: { marginTop: 12 },
  toolRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  activeChips: { gap: 8, paddingRight: 16 },
  list: { gap: 12, marginTop: 8 },
  tip: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  sheetGap: { marginTop: 14 },
  priceRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
});
