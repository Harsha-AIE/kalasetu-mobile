/**
 * A7 My orders. Pickup is the first tab because it is the next job. Buyers
 * appear as a city only, every card carries a money chip, and KalaSetu moves
 * logistics: the artist never marks dispatch or delivery here.
 * A6 also adds a Cards / Table toggle with a totals row.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { font } from '../../../../../shared/src/theme/typography';
import { formatDate, formatINR } from '../../../../../shared/src/utils/format';
import { AppBar, Card, EmptyState, Screen, Segmented, TrustStrip, KText } from '../../../../../shared/src/ui';
import { artistApi, type ArtistOrder, type LedgerState } from '../../../../../shared/src/api';
import { useAppNavigation } from '../../navigation';
import { useArtistSettingsStore } from '../../store';
import { t } from '../../i18n';
import { LoadGate, useRemote, Thumb } from './kit';
import { OrderCard, OrderRow, OrdersTab, tabOf } from './orderParts';

type ViewMode = 'cards' | 'table';

const TABS: { key: OrdersTab; label: () => string; empty: () => string }[] = [
  { key: 'pickup', label: () => t('orders.tabPickup'), empty: () => t('orders.emptyPickup') },
  { key: 'transit', label: () => t('orders.tabTransit'), empty: () => t('orders.emptyTransit') },
  { key: 'completed', label: () => t('orders.tabCompleted'), empty: () => t('orders.emptyCompleted') },
];

const isTab = (v: unknown): v is OrdersTab => v === 'pickup' || v === 'transit' || v === 'completed';

const PAYOUT_LABEL: Record<LedgerState, () => string> = {
  on_hold: () => t('orders.payoutOnHold'),
  available: () => t('orders.payoutAvailable'),
  requested: () => t('orders.payoutRequested'),
  paid: () => t('orders.payoutPaid'),
  frozen: () => t('orders.payoutFrozen'),
  cancelled: () => t('orders.payoutCancelled'),
};

export const MyOrdersScreen: React.FC = () => {
  const { params, setParams, navigate, switchTab, canGoBack, goBack } = useAppNavigation();
  const holdDays = useArtistSettingsStore((s) => s.settings?.payoutHoldDays ?? 7);
  const remote = useRemote(() => artistApi.orders(), []);
  const [view, setView] = useState<ViewMode>('cards');

  const orders: ArtistOrder[] = remote.data?.items ?? [];
  const groups = useMemo(() => {
    const g: Record<OrdersTab, ArtistOrder[]> = { pickup: [], transit: [], completed: [] };
    for (const o of orders) g[tabOf(o)].push(o);
    // Newest first inside each tab.
    for (const k of Object.keys(g) as OrdersTab[]) g[k].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return g;
  }, [orders]);

  const requested = isTab(params?.tab) ? params.tab : null;
  const tab: OrdersTab = requested ?? (groups.pickup.length || !orders.length ? 'pickup' : groups.transit.length ? 'transit' : 'completed');
  const current = groups[tab];
  const others = orders.filter((o) => tabOf(o) !== tab && tabOf(o) !== 'completed').concat(
    tab === 'completed' ? [] : groups.completed.slice(0, 1),
  );

  const openOrder = (o: ArtistOrder) => navigate('OrderDetail', { orderId: o.code });

  return (
    <Screen
      refreshing={remote.refreshing}
      onRefresh={remote.refresh}
      header={
        <AppBar
          large
          title={t('orders.title')}
          onBack={canGoBack ? goBack : undefined}
          backLabel={t('common.back')}
        />
      }
      contentStyle={{ gap: 14 }}
    >
      <Segmented<OrdersTab>
        tall
        value={tab}
        onChange={(k) => setParams({ ...(params ?? {}), tab: k })}
        options={TABS.map((x) => ({
          key: x.key,
          label: remote.data ? t('orders.tabWithCount', { label: x.label(), count: groups[x.key].length }) : x.label(),
        }))}
        style={styles.seg}
      />

      <Segmented<ViewMode>
        value={view}
        onChange={setView}
        options={[
          { key: 'cards', label: t('orders.viewCards') },
          { key: 'table', label: t('orders.viewTable') },
        ]}
      />

      <LoadGate remote={remote}>
        {current.length ? (
          view === 'cards' ? (
            <View style={{ gap: 12 }}>
              {current.map((o) => (
                <OrderCard key={o.id} order={o} holdDays={holdDays} onOpen={() => openOrder(o)} onWallet={() => switchTab('EarningsPayouts')} />
              ))}
            </View>
          ) : (
            <OrdersTable orders={current} onOpen={openOrder} />
          )
        ) : (
          <EmptyState icon="package" title={t('orders.emptyTitle')} body={TABS.find((x) => x.key === tab)?.empty()} />
        )}

        {others.length ? (
          <View style={{ gap: 8 }}>
            <KText variant="h3" accessibilityRole="header">
              {t('orders.alsoInProgress')}
            </KText>
            <Card flat padding={0} style={{ paddingHorizontal: 14, paddingVertical: 2 }}>
              {others.map((o, i) => (
                <OrderRow key={o.id} order={o} last={i === others.length - 1} onPress={() => openOrder(o)} />
              ))}
            </Card>
          </View>
        ) : null}
      </LoadGate>

      <TrustStrip icon="lock" text={t('common.privacyBuyer')} />
    </Screen>
  );
};

const OrdersTable: React.FC<{ orders: ArtistOrder[]; onOpen: (o: ArtistOrder) => void }> = ({ orders, onOpen }) => {
  const totals = orders.reduce(
    (acc, o) => ({
      sale: acc.sale + (o.pricing.price ?? 0),
      commission: acc.commission + (o.pricing.commission ?? 0),
      net: acc.net + (o.pricing.artistNet ?? 0),
    }),
    { sale: 0, commission: 0, net: 0 },
  );

  const Cell = ({ children, w, right, bold }: { children?: React.ReactNode; w: number; right?: boolean; bold?: boolean }) => (
    <Text style={[styles.cell, { width: w }, right && { textAlign: 'right' }, bold && styles.cellBold]}>{children}</Text>
  );

  const Art = ({ title, imageUrl }: { title: string; imageUrl?: string | null }) => (
    <View style={[styles.art, { width: 176 }]}>
      <Thumb source={imageUrl} size={24} radius={6} />
      <Text style={styles.artTitle} numberOfLines={1}>{title}</Text>
    </View>
  );

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator style={styles.tableWrap}>
      <View style={styles.table}>
        <View style={[styles.row, styles.headRow]}>
          <Cell bold w={88}>{t('orders.tableOrder')}</Cell>
          <Cell bold w={176}>{t('orders.tableArtwork')}</Cell>
          <Cell bold w={82}>{t('orders.tableDate')}</Cell>
          <Cell bold right w={92}>{t('orders.tableSale')}</Cell>
          <Cell bold right w={92}>{t('orders.tableCommission')}</Cell>
          <Cell bold right w={92}>{t('orders.tableNet')}</Cell>
          <Cell bold w={116}>{t('orders.tableStatus')}</Cell>
          <Cell bold w={100}>{t('orders.tablePayout')}</Cell>
        </View>

        {orders.map((o, i) => (
          <Pressable key={o.id} onPress={() => onOpen(o)} style={[styles.row, i % 2 === 1 && { backgroundColor: Colors.background }]}>
            <Cell w={88}>{o.code}</Cell>
            <Art title={o.artwork.title} imageUrl={o.artwork.imageUrl} />
            <Cell w={82}>{formatDate(o.createdAt)}</Cell>
            <Cell right w={92}>{formatINR(o.pricing.price)}</Cell>
            <Cell right w={92}>{formatINR(o.pricing.commission)}</Cell>
            <Cell right w={92}>{formatINR(o.pricing.artistNet)}</Cell>
            <Cell w={116}>{o.statusLabel}</Cell>
            <Cell w={100}>{o.ledgerState ? PAYOUT_LABEL[o.ledgerState]() : '—'}</Cell>
          </Pressable>
        ))}

        <View style={[styles.row, styles.totalsRow]}>
          <Cell bold w={88}>{t('orders.tableTotals')}</Cell>
          <Cell w={176} />
          <Cell w={82} />
          <Cell right bold w={92}>{formatINR(totals.sale)}</Cell>
          <Cell right bold w={92}>{formatINR(totals.commission)}</Cell>
          <Cell right bold w={92}>{formatINR(totals.net)}</Cell>
          <Cell w={116} />
          <Cell w={100} />
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  seg: { marginTop: 4 },
  tableWrap: { marginHorizontal: -16 },
  table: { minWidth: 838, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: Colors.line, minHeight: 46, paddingHorizontal: 12, backgroundColor: Colors.paper },
  headRow: { backgroundColor: Colors.creamDeep },
  totalsRow: { backgroundColor: Colors.creamDeep, borderBottomWidth: 0 },
  cell: { ...font('sans', 500), fontSize: 13, color: Colors.ink },
  cellBold: { fontWeight: '700' },
  art: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  artTitle: { ...font('sans', 500), fontSize: 13, color: Colors.ink, flexShrink: 1 },
});
