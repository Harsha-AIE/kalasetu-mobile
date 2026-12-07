import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ARTIST_SORT_FOR_VIEW,
  consumerApi,
  publicApi,
  type ArtistCard,
  type ArtworkCard,
  type ArtworkSort,
  type DiscoverView,
} from '../../../../../shared/src/api';
import { AppBar, Button, Chip, EmptyState, KText, Screen, TrustStrip } from '../../../../../shared/src/ui';
import { useAppNavigation } from '../../navigation';
import { useCatalogStore } from '../../store';
import { t } from '../../i18n';
import { CartButton, ErrorView, LoadingView, SearchBar } from './components/common';
import { ArtworkRow } from './components/ArtworkCards';
import {
  ArtistResultRow,
  DiscoverTabs,
  EMPTY_FILTERS,
  FilterChips,
  PRICE_STEPS,
  SIZE_LABEL,
  SORT_LABEL,
  hasFilters,
  type ArtworkFilters,
  type FilterSheet,
  type SizeFilter,
} from './components/DiscoverParts';
import { OptionSheet, type SheetOption } from './components/OptionSheet';
import { errorMessage, formatINR, joinMeta } from './components/format';

const PAGE_SIZE = 20;
const ANY = '__any__';

/** The backend /public/artworks and /public/artists filters take a category id or slug,
 *  but the app stores the display name. Resolve the stored value to the slug (falling back
 *  to the raw value) so the filter actually matches instead of returning nothing. */
function categoryRef(list: { name: string; slug: string; id: string }[], value: string | null): string | undefined {
  if (!value) return undefined;
  const hit = list.find((c) => c.name === value || c.slug === value || c.id === value);
  return hit ? hit.slug : value;
}

type Results =
  | { kind: 'artworks'; items: ArtworkCard[]; total: number; page: number }
  | { kind: 'artists'; items: ArtistCard[]; total: number; page: number };

/** C3 Discover: search + the client's four tabs, filters, sort, results and the no-results state. */
export const DiscoverScreen: React.FC = () => {
  const { navigate, goBack, canGoBack, params } = useAppNavigation();
  const categories = useCatalogStore((s) => s.categories);
  const loadCatalog = useCatalogStore((s) => s.load);

  const [view, setView] = useState<DiscoverView>(params?.view ?? 'artworks');
  const [text, setText] = useState<string>(params?.q ?? '');
  const [query, setQuery] = useState<string>(params?.q ?? '');
  const [filters, setFilters] = useState<ArtworkFilters>({ ...EMPTY_FILTERS, artForm: params?.artForm ?? null });
  const [sheet, setSheet] = useState<FilterSheet | null>(null);

  const [results, setResults] = useState<Results | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [askState, setAskState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const requestId = useRef(0);

  useEffect(() => {
    if (!categories) loadCatalog();
  }, [categories, loadCatalog]);

  // Debounce typing into the query.
  useEffect(() => {
    const h = setTimeout(() => setQuery(text.trim()), 350);
    return () => clearTimeout(h);
  }, [text]);

  const fetchPage = useCallback(
    async (page: number): Promise<Results> => {
      const artForms = categories?.artForms ?? [];
      const styles = categories?.styles ?? [];
      if (view === 'artworks') {
        const res = await publicApi.artworks({
          q: query || undefined,
          artForm: categoryRef(artForms, filters.artForm),
          style: categoryRef(styles, filters.style),
          maxPrice: filters.maxPrice ?? undefined,
          size: filters.size ?? undefined,
          region: filters.region ?? undefined,
          sort: filters.sort,
          page,
          pageSize: PAGE_SIZE,
        });
        return { kind: 'artworks', items: res.items, total: res.total, page };
      }
      const res = await publicApi.artists({
        q: query || undefined,
        artForm: categoryRef(artForms, filters.artForm),
        sort: ARTIST_SORT_FOR_VIEW[view],
        page,
        pageSize: PAGE_SIZE,
      });
      return { kind: 'artists', items: res.items, total: res.total, page };
    },
    [view, query, filters, categories],
  );

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    setAskState('idle');
    try {
      const r = await fetchPage(1);
      if (id === requestId.current) setResults(r);
    } catch (err) {
      if (id === requestId.current) setError(errorMessage(err, t('discover.loadError')));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [fetchPage]);

  useEffect(() => {
    load();
  }, [load]);

  const loadMore = async () => {
    if (!results || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await fetchPage(results.page + 1);
      setResults((prev) =>
        prev && prev.kind === next.kind
          ? ({ ...next, items: [...prev.items, ...next.items] } as Results)
          : next,
      );
    } catch (err) {
      setError(errorMessage(err, t('discover.loadError')));
    } finally {
      setLoadingMore(false);
    }
  };

  const clearAll = () => {
    setText('');
    setQuery('');
    setFilters((f) => ({ ...EMPTY_FILTERS, sort: f.sort }));
  };

  const askKalaSetu = async () => {
    const parts = joinMeta(
      query,
      filters.artForm,
      filters.style,
      filters.maxPrice ? t('discover.filterPriceUnder', { amount: formatINR(filters.maxPrice) }) : null,
      filters.size ? SIZE_LABEL[filters.size]() : null,
      filters.region,
    );
    setAskState('sending');
    try {
      await consumerApi.openTicket({
        category: 'find_request',
        subject: t('discover.askSubject', { query: parts }),
        message: t('discover.askMessage', { query: parts }),
      });
      setAskState('sent');
    } catch (err) {
      setAskState('idle');
      setError(errorMessage(err));
    }
  };

  /* ---------- sheet options ---------- */
  const artForms = categories?.artForms ?? [];
  const stylesList = categories?.styles ?? [];
  const sheetConfig = useMemo((): { title: string; options: SheetOption<string>[]; value: string | null } | null => {
    switch (sheet) {
      case 'artForm':
        return {
          title: t('discover.filterArtFormTitle'),
          options: [{ value: ANY, label: t('discover.anyOption') }, ...artForms.map((c) => ({ value: c.name, label: c.name, sublabel: c.region ?? undefined }))],
          value: filters.artForm ?? ANY,
        };
      case 'style':
        return {
          title: t('discover.filterStyleTitle'),
          options: [{ value: ANY, label: t('discover.anyOption') }, ...stylesList.map((c) => ({ value: c.name, label: c.name }))],
          value: filters.style ?? ANY,
        };
      case 'price':
        return {
          title: t('discover.filterPriceTitle'),
          options: [
            { value: ANY, label: t('discover.anyOption') },
            ...PRICE_STEPS.map((p) => ({ value: String(p), label: t('discover.filterPriceUnder', { amount: formatINR(p) }) })),
          ],
          value: filters.maxPrice ? String(filters.maxPrice) : ANY,
        };
      case 'size':
        return {
          title: t('discover.filterSizeTitle'),
          options: [
            { value: ANY, label: t('discover.anyOption') },
            ...(Object.keys(SIZE_LABEL) as SizeFilter[]).map((k) => ({ value: k, label: SIZE_LABEL[k]() })),
          ],
          value: filters.size ?? ANY,
        };
      case 'region': {
        const regions = Array.from(new Set(artForms.map((c) => c.region).filter((r): r is string => !!r)));
        return {
          title: t('discover.filterRegionTitle'),
          options: [{ value: ANY, label: t('discover.anyOption') }, ...regions.map((r) => ({ value: r, label: r }))],
          value: filters.region ?? ANY,
        };
      }
      case 'sort':
        return {
          title: t('discover.sortTitle'),
          options: (Object.keys(SORT_LABEL) as ArtworkSort[]).map((k) => ({ value: k, label: SORT_LABEL[k]() })),
          value: filters.sort,
        };
      default:
        return null;
    }
  }, [sheet, artForms, stylesList, filters]);

  const onPick = (v: string) => {
    const val = v === ANY ? null : v;
    setFilters((f) => {
      switch (sheet) {
        case 'artForm':
          return { ...f, artForm: val };
        case 'style':
          return { ...f, style: val };
        case 'price':
          return { ...f, maxPrice: val ? Number(val) : null };
        case 'size':
          return { ...f, size: val as SizeFilter | null };
        case 'region':
          return { ...f, region: val };
        case 'sort':
          return { ...f, sort: (val as ArtworkSort) ?? 'newest' };
        default:
          return f;
      }
    });
  };

  /* ---------- render ---------- */
  const isArtworks = view === 'artworks';
  const emphasis = view === 'top_rated' ? 'rating' : view === 'satisfaction' ? 'reviews' : 'new';
  const count = results ? results.items.length : 0;

  const renderResults = () => {
    if (loading && !results) return <LoadingView />;
    if (error && !results) return <ErrorView message={error} onRetry={load} />;
    if (!results) return null;

    if (results.items.length === 0) {
      return isArtworks ? (
        <EmptyState
          title={t('discover.emptyTitle')}
          body={t('discover.emptyBody')}
          style={styles.empty}
        >
          <Button title={t('discover.clearFilters')} block onPress={clearAll} />
          {askState === 'sent' ? (
            <TrustStrip icon="check" text={t('discover.askSent')} />
          ) : (
            <Button
              title={t('discover.askKalaSetu')}
              variant="secondary"
              block
              loading={askState === 'sending'}
              onPress={askKalaSetu}
            />
          )}
        </EmptyState>
      ) : (
        <EmptyState title={t('discover.emptyArtistsTitle')} body={t('discover.emptyArtistsBody')} icon="users" style={styles.empty}>
          <Button title={t('discover.clearFilters')} block onPress={clearAll} />
        </EmptyState>
      );
    }

    return (
      <>
        <View style={styles.list}>
          {results.kind === 'artworks'
            ? results.items.map((a) => (
                <ArtworkRow key={a.id} item={a} gold originalBadge onPress={() => navigate('Details', { artworkId: a.id })} />
              ))
            : results.items.map((a) => (
                <ArtistResultRow
                  key={a.id}
                  artist={a}
                  emphasis={emphasis}
                  onPress={() => navigate('ArtistProfile', { artistId: a.id })}
                />
              ))}
        </View>
        {count < results.total ? (
          <Button
            title={t('discover.showMore')}
            variant="secondary"
            block
            loading={loadingMore}
            onPress={loadMore}
            style={styles.more}
          />
        ) : null}
        {isArtworks ? <TrustStrip text={t('discover.certificateStrip')} style={styles.more} /> : null}
      </>
    );
  };

  return (
    <Screen>
      <AppBar
        title={t('discover.title')}
        onBack={canGoBack ? goBack : undefined}
        backLabel={t('common.back')}
        right={<CartButton />}
      />
      <SearchBar
        value={text}
        placeholder={t('discover.searchPlaceholder')}
        onChangeText={setText}
        onSubmit={() => setQuery(text.trim())}
        onClear={() => {
          setText('');
          setQuery('');
        }}
        autoFocus={!!params?.focus}
      />
      <View style={styles.tabs}>
        <DiscoverTabs value={view} onChange={setView} />
      </View>
      <View style={styles.gap8}>
        <FilterChips
          filters={filters}
          artFormOnly={!isArtworks}
          onOpen={setSheet}
          onRemove={(k) => setFilters((f) => ({ ...f, [k]: null }))}
        />
      </View>
      {results && results.items.length > 0 ? (
        <View style={styles.countRow}>
          <KText variant="caption" accessibilityLiveRegion="polite" style={{ flex: 1 }}>
            {isArtworks
              ? t('discover.resultsCount', { shown: count, total: results.total })
              : t('discover.artistsCount', { shown: count, total: results.total })}
          </KText>
          {isArtworks ? (
            <Chip
              plain
              icon="sort"
              label={t('discover.sort', { label: SORT_LABEL[filters.sort]() })}
              onPress={() => setSheet('sort')}
            />
          ) : null}
        </View>
      ) : null}
      <View style={loading && results ? styles.dim : null}>{renderResults()}</View>

      {sheetConfig ? (
        <OptionSheet
          visible={!!sheet}
          title={sheetConfig.title}
          options={sheetConfig.options}
          value={sheetConfig.value}
          onSelect={onPick}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  tabs: { marginTop: 12 },
  gap8: { marginTop: 10 },
  countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, gap: 8 },
  list: { gap: 12, marginTop: 6 },
  more: { marginTop: 16 },
  empty: { marginTop: 8 },
  dim: { opacity: 0.55 },
});
