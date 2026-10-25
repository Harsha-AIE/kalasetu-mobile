import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { consumerApi, type ConsumerOrder, type SupportTicket } from '../../../../../shared/src/api';
import { Colors } from '../../../../../shared/src/theme/colors';
import {
  AppBar,
  Button,
  Card,
  EmptyState,
  Icon,
  KText,
  MoneyChip,
  orderStepsToTimeline,
  Screen,
  Timeline,
  TrustStrip,
} from '../../../../../shared/src/ui';
import { formatINR } from '../../../../../shared/src/utils/format';
import { useAppNavigation } from '../../navigation';
import { t } from '../../i18n';
import { useCatalogStore } from '../../store';
import { SupportSheet } from '../account/support/SupportSheet';
import { TicketRow } from '../account/support/TicketRow';
import { OrderHeaderCard } from './components/OrderHeaderCard';
import { errorMessage, firstName, hoursLeft, stepMoneyLabel, stepTitle } from './orderHelpers';
import { useNow } from './useNow';

/**
 * C10 Order tracking. The 7-step timeline carries a money chip on every step
 * (Paisa Kahan Hai), so the parcel and the rupees are tracked together.
 */
export const TrackOrderScreen: React.FC = () => {
  const { params, goBack, navigate, switchTab, canGoBack } = useAppNavigation();
  const orderId: string | undefined = params?.orderId;
  const holdDays = useCatalogStore((s) => s.settings?.payoutHoldDays ?? 7);
  const now = useNow();

  const [order, setOrder] = useState<ConsumerOrder | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [support, setSupport] = useState<{ ticketId?: string; compose?: boolean } | null>(null);

  const load = useCallback(async () => {
    if (!orderId) {
      setError(t('tracking.missing'));
      return;
    }
    try {
      const o = await consumerApi.order(orderId);
      setOrder(o);
      setError(null);
      // Ticket dates come from the ticket list; the order only carries refs.
      consumerApi
        .tickets()
        .then((list) => setTickets(list.filter((tk) => tk.orderId === o.id || tk.orderCode === o.code)))
        .catch(() => {});
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [orderId]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const back = () => (canGoBack ? goBack() : switchTab('OrdersList'));

  const steps = useMemo(() => {
    if (!order) return [];
    const base = orderStepsToTimeline(order.steps, { moneyLabel: (s) => stepMoneyLabel(order, s, holdDays) });
    return base.map((s, i) => ({ ...s, title: stepTitle(order.steps[i], i) }));
  }, [order, holdDays]);

  const header = <AppBar title={order ? t('tracking.title', { code: order.code }) : t('orders.title')} onBack={back} backLabel={t('common.back')} />;

  if (!order) {
    return (
      <Screen header={header}>
        {error ? (
          <EmptyState icon="alert" title={t('tracking.errorTitle')} body={error}>
            <Button title={t('common.retry')} variant="secondary" block onPress={load} />
          </EmptyState>
        ) : (
          <ActivityIndicator color={Colors.terracotta} style={styles.loading} accessibilityLabel={t('common.loading')} />
        )}
      </Screen>
    );
  }

  const artist = firstName(order.artistName);
  const total = formatINR(order.pricing.total);
  const damageHours = order.canReportDamage ? hoursLeft(order.damageWindowEndsAt, now) : 0;
  const ticketRows = order.tickets.map((ref) => {
    const full = tickets.find((tk) => tk.id === ref.id || tk.code === ref.code);
    return { ...ref, createdAt: full?.createdAt ?? null, status: full?.status ?? ref.status, subject: full?.subject ?? ref.subject };
  });

  return (
    <Screen header={header} refreshing={refreshing} onRefresh={onRefresh} contentStyle={styles.content}>
      <MoneyStrip order={order} artist={artist} total={total} />

      <OrderHeaderCard order={order} />

      {order.canReportDamage && damageHours > 0 ? (
        <Card tone="amber" flat padding={12} style={styles.mt}>
          <View style={styles.row}>
            <Icon name="clock" size={20} color={Colors.amberInk} />
            <KText variant="bodySm" color="amberInk" style={styles.grow}>
              <KText variant="bodySm" color="amberInk" weight={700}>{t('damage.hoursLeft', { hours: damageHours })} </KText>
              {t('tracking.damageWindowBody')}
            </KText>
          </View>
          <Button
            title={t('orders.reportDamage')}
            icon="camera"
            variant="secondary"
            block
            style={styles.mt8}
            onPress={() => navigate('ReportDamage', { orderId: order.id })}
          />
        </Card>
      ) : null}

      {order.claim ? (
        <Card tone="sunken" flat padding={12} style={styles.mt}>
          <View style={styles.row}>
            <Icon name="alert" size={20} color={Colors.roseInk} />
            <View style={styles.grow}>
              <KText variant="bodySm" weight={700}>
                {t('tracking.claimTitle', { code: order.claim.ticketCode ?? order.claim.id })}
              </KText>
              <KText variant="caption">{t(`tracking.claim_${order.claim.status === 'approved' || order.claim.status === 'rejected' ? order.claim.status : 'open'}` as 'tracking.claim_open')}</KText>
            </View>
          </View>
        </Card>
      ) : null}

      <Timeline steps={steps} style={styles.timeline} />

      {order.canReview && !order.reviewed ? (
        <Button
          title={t('orders.rate')}
          icon="star"
          block
          style={styles.mb}
          onPress={() => navigate('RateReview', { orderId: order.id })}
        />
      ) : null}

      {ticketRows.length > 0 ? (
        <View style={styles.tickets}>
          {ticketRows.map((tk) => (
            <TicketRow
              key={tk.id}
              code={tk.code}
              subject={tk.subject}
              status={tk.status}
              createdAt={tk.createdAt}
              onPress={() => setSupport({ ticketId: tk.id })}
            />
          ))}
        </View>
      ) : null}

      <Button
        title={t('orders.help')}
        icon="help"
        variant="secondary"
        block
        style={styles.mt}
        onPress={() => setSupport({ compose: ticketRows.length === 0 })}
      />
      {order.certificateId ? (
        <Button
          title={t('tracking.viewCertificate')}
          icon="badge-c"
          variant="ghost"
          block
          style={styles.mt8}
          onPress={() => navigate('KalaShelf')}
        />
      ) : null}

      <SupportSheet
        visible={!!support}
        onClose={() => setSupport(null)}
        orderId={order.id}
        orderCode={order.code}
        initial={support}
        onChanged={load}
      />
    </Screen>
  );
};

/** Top strip: where the money is right now, in words. */
const MoneyStrip: React.FC<{ order: ConsumerOrder; artist: string; total: string }> = ({ order, artist, total }) => {
  switch (order.moneyChip) {
    case 'frozen':
      return (
        <View style={styles.frozen}>
          <MoneyChip state="frozen" label={t('tracking.moneyFrozen', { amount: total })} />
          <KText variant="bodySm" color="roseInk">{t('tracking.frozenBody', { artist })}</KText>
        </View>
      );
    case 'released':
    case 'requested':
    case 'paid':
      return <TrustStrip large title={t('tracking.releasedTitle')} text={t('tracking.releasedBody', { artist })} style={styles.mb} />;
    case 'refunded':
      return <TrustStrip large title={t('tracking.refundedTitle', { amount: total })} text={t('tracking.refundedBody')} style={styles.mb} />;
    case 'cancelled':
      return null;
    default:
      return (
        <TrustStrip large style={styles.mb}>
          <KText variant="bodySm" color="forestDeep" weight={700}>{t('raksha.heldSafely', { amount: total })}</KText>
          <KText variant="bodySm" color="forestDeep">{t('tracking.releasedAfter', { artist })}</KText>
        </TrustStrip>
      );
  }
};

const styles = StyleSheet.create({
  content: { paddingTop: 4, paddingBottom: 32 },
  loading: { marginTop: 48 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  grow: { flex: 1 },
  mt: { marginTop: 16 },
  mt8: { marginTop: 8 },
  mb: { marginBottom: 16 },
  timeline: { marginTop: 24, marginBottom: 16 },
  tickets: { gap: 8 },
  frozen: {
    gap: 6,
    marginBottom: 16,
    padding: 12,
    borderRadius: 14,
    backgroundColor: Colors.roseTint,
  },
});
