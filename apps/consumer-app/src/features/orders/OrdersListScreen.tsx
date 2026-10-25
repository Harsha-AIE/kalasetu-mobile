import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { consumerApi, type ConsumerOrder } from '../../../../../shared/src/api';
import { Colors } from '../../../../../shared/src/theme/colors';
import { AppBar, Button, EmptyState, KText, Screen, Segmented, TrustStrip } from '../../../../../shared/src/ui';
import { useAppNavigation } from '../../navigation';
import { t } from '../../i18n';
import { OrderCard } from './components/OrderCard';
import { errorMessage, isActiveOrder } from './orderHelpers';

type View_ = 'active' | 'past';

/** Orders tab: every order Meera has placed, split into on-the-way and past. */
export const OrdersListScreen: React.FC = () => {
  const { navigate, switchTab } = useAppNavigation();
  const [orders, setOrders] = useState<ConsumerOrder[] | null>(null);
  const [view, setView] = useState<View_>('active');
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      // One request for both tabs; the list is short (one original per order).
      const pageRes = await consumerApi.orders(undefined, 1);
      setOrders(pageRes.items);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
      setOrders((o) => o ?? []);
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

  const active = useMemo(() => (orders ?? []).filter(isActiveOrder), [orders]);
  const past = useMemo(() => (orders ?? []).filter((o) => !isActiveOrder(o)), [orders]);
  const list = view === 'active' ? active : past;

  return (
    <Screen
      header={<AppBar large title={t('orders.title')} subtitle={t('orders.subtitle')} />}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      <Segmented
        options={[
          { key: 'active', label: t('orders.tabActive', { count: active.length }) },
          { key: 'past', label: t('orders.tabPast', { count: past.length }) },
        ]}
        value={view}
        onChange={setView}
        style={styles.seg}
      />

      {orders === null ? (
        <ActivityIndicator color={Colors.terracotta} style={styles.loading} accessibilityLabel={t('common.loading')} />
      ) : error && orders.length === 0 ? (
        <EmptyState icon="wifi-off" title={t('orders.errorTitle')} body={error}>
          <Button title={t('common.retry')} block variant="secondary" onPress={load} />
        </EmptyState>
      ) : list.length === 0 ? (
        <EmptyState
          title={view === 'active' ? t('orders.emptyTitle') : t('orders.emptyPastTitle')}
          body={view === 'active' ? t('orders.emptyBody') : t('orders.emptyPastBody')}
          style={styles.empty}
        >
          {view === 'active' ? (
            <Button title={t('orders.browse')} block onPress={() => switchTab('Discover')} />
          ) : null}
        </EmptyState>
      ) : (
        <View style={styles.list}>
          {list.map((o) => (
            <OrderCard key={o.id} order={o} onPress={() => navigate('TrackOrder', { orderId: o.id })} />
          ))}
        </View>
      )}

      {orders && orders.length > 0 ? (
        <>
          <TrustStrip title={`${t('raksha.name')}.`} text={t('raksha.strip')} style={styles.trust} />
          <KText variant="caption" center style={styles.note}>{t('common.privacyArtist')}</KText>
        </>
      ) : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  seg: { marginTop: 4 },
  loading: { marginTop: 48 },
  empty: { marginTop: 24 },
  list: { gap: 12, marginTop: 16 },
  trust: { marginTop: 20 },
  note: { marginTop: 10 },
});
