/**
 * A7 My orders. Pickup is the first tab because it is the next job. Buyers
 * appear as a city only, every card carries a money chip, and KalaSetu moves
 * logistics: the artist never marks dispatch or delivery here.
 */
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppBar, Card, EmptyState, Screen, Segmented, TrustStrip, KText } from '../../../../../shared/src/ui';
import { artistApi, type ArtistOrder } from '../../../../../shared/src/api';
import { useAppNavigation } from '../../navigation';
import { useArtistSettingsStore } from '../../store';
import { t } from '../../i18n';
import { LoadGate, useRemote } from './kit';
import { OrderCard, OrderRow, OrdersTab, tabOf } from './orderParts';

const TABS: { key: OrdersTab; label: () => string; empty: () => string }[] = [
  { key: 'pickup', label: () => t('orders.tabPickup'), empty: () => t('orders.emptyPickup') },
  { key: 'transit', label: () => t('orders.tabTransit'), empty: () => t('orders.emptyTransit') },
  { key: 'completed', label: () => t('orders.tabCompleted'), empty: () => t('orders.emptyCompleted') },
];

const isTab = (v: unknown): v is OrdersTab => v === 'pickup' || v === 'transit' || v === 'completed';

export const MyOrdersScreen: React.FC = () => {
  const { params, setParams, navigate, switchTab, canGoBack, goBack } = useAppNavigation();
  const holdDays = useArtistSettingsStore((s) => s.settings?.payoutHoldDays ?? 7);
  const remote = useRemote(() => artistApi.orders(), []);

  const orders: ArtistOrder[] = remote.data?.items ?? [];
  const groups = useMemo(() => {
    const g: Record<OrdersTab, ArtistOrder[]> = { pickup: [], transit: [], completed: [] };
    for (const o of orders) g[tabOf(o)].push(o);
    // Newest first inside each tab.
    for (const k of Object.keys(g) as OrdersTab[]) g[k].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return g;
  }, [orders]);

  // Default to the first tab that has something to do, unless a tab was asked for.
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

      <LoadGate remote={remote}>
        {current.length ? (
          <View style={{ gap: 12 }}>
            {current.map((o) => (
              <OrderCard
                key={o.id}
                order={o}
                holdDays={holdDays}
                onOpen={() => openOrder(o)}
                onWallet={() => switchTab('EarningsPayouts')}
              />
            ))}
          </View>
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

const styles = StyleSheet.create({
  seg: { marginTop: 4 },
});
