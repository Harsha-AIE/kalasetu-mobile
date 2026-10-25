/**
 * Order pieces for A7 (list) and A8 (detail): tab grouping, status badge,
 * money chip text and the order card. Buyers appear as first name + city only.
 */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { formatDate, formatINR } from '../../../../../shared/src/utils/format';
import { Badge, Button, Icon, KText, MoneyChip, type MoneyState } from '../../../../../shared/src/ui';
import type { ArtistOrder, LedgerState, OrderStatus } from '../../../../../shared/src/api';
import type { StatusTone } from '../../../../../shared/src/theme/colors';
import { t } from '../../i18n';
import { Thumb, formatWindow } from './kit';

export type OrdersTab = 'pickup' | 'transit' | 'completed';

const TAB_OF: Record<OrderStatus, OrdersTab> = {
  placed: 'pickup',
  pickup_scheduled: 'pickup',
  ready_for_pickup: 'pickup',
  in_transit: 'transit',
  out_for_delivery: 'transit',
  delivered: 'transit',
  completed: 'completed',
  // Side states are finished from the artist's point of view; their badge says what happened.
  damage_claim: 'completed',
  cancelled: 'completed',
};

export const tabOf = (o: ArtistOrder): OrdersTab => TAB_OF[o.status] ?? 'completed';

export const isPickupStage = (s: OrderStatus) => s === 'placed' || s === 'pickup_scheduled' || s === 'ready_for_pickup';

const BADGE: Record<OrderStatus, { label: () => string; tone: StatusTone }> = {
  placed: { label: () => t('orders.status.placed'), tone: 'placed' },
  pickup_scheduled: { label: () => t('orders.badge.pickup'), tone: 'pending' },
  ready_for_pickup: { label: () => t('orders.badge.ready'), tone: 'verified' },
  in_transit: { label: () => t('orders.badge.transit'), tone: 'transit' },
  out_for_delivery: { label: () => t('orders.status.out_for_delivery'), tone: 'transit' },
  delivered: { label: () => t('orders.badge.delivered'), tone: 'verified' },
  completed: { label: () => t('orders.badge.completed'), tone: 'verified' },
  damage_claim: { label: () => t('orders.badge.claim'), tone: 'rejected' },
  cancelled: { label: () => t('orders.badge.cancelled'), tone: 'placed' },
};

export const StatusBadge: React.FC<{ status: OrderStatus }> = ({ status }) => {
  const b = BADGE[status] ?? BADGE.placed;
  return <Badge label={b.label()} tone={b.tone} small />;
};

/** Where this order's money is, as a chip state + label ("Held ₹8,820"). */
export function orderMoney(o: ArtistOrder): { state: MoneyState; label: string } {
  const net = formatINR(o.pricing.artistNet);
  const ledger: LedgerState | null | undefined = o.ledgerState;
  switch (ledger) {
    case 'available':
      return { state: 'released', label: `${t('money.released')} ${net}` };
    case 'requested':
      return { state: 'requested', label: `${t('money.requested')} ${net}` };
    case 'paid':
      return { state: 'paid', label: `${t('money.paid')} ${net}` };
    case 'frozen':
      return { state: 'frozen', label: `${t('money.frozen')} ${net}` };
    case 'cancelled':
      return { state: 'soon', label: t('orders.badge.cancelled') };
    default:
      if (o.status === 'cancelled') return { state: 'soon', label: t('orders.badge.cancelled') };
      return { state: 'held', label: `${t('money.held')} ${net}` };
  }
}

/* ---------------- full order card (A7) ---------------- */

export const OrderCard: React.FC<{
  order: ArtistOrder;
  holdDays: number;
  onOpen: () => void;
  onWallet: () => void;
}> = ({ order: o, holdDays, onOpen, onWallet }) => {
  const tab = tabOf(o);
  const money = orderMoney(o);
  const slot = formatWindow(o.pickup?.windowStart, o.pickup?.windowEnd);

  let meta: string;
  if (tab === 'completed') {
    const date = formatDate(o.deliveredAt);
    meta = date
      ? t('orders.completedLine', { code: o.code, city: o.buyerCity, date })
      : t('orders.completedLineNoDate', { code: o.code, city: o.buyerCity });
  } else {
    meta = t('orders.orderLine', { code: o.code, city: o.buyerCity });
  }

  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${o.artwork.title}, ${o.code}, ${BADGE[o.status]?.label() ?? ''}`}
      style={({ pressed }) => [styles.card, pressed && { backgroundColor: Colors.creamDeep }]}
    >
      <View style={styles.top}>
        <Thumb source={o.artwork.imageUrl} size={72} />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.titleRow}>
            <KText variant="h3" style={{ flex: 1 }} numberOfLines={2}>
              {o.artwork.title}
            </KText>
            <StatusBadge status={o.status} />
          </View>
          <KText variant="caption">{meta}</KText>
          {tab === 'transit' && o.expectedDeliveryAt ? (
            <KText variant="caption">{t('orders.expected', { date: formatDate(o.expectedDeliveryAt, true) })}</KText>
          ) : (
            <KText variant="caption">
              {t('orders.saleLine', { price: formatINR(o.pricing.price), net: '' })}
              <KText variant="caption" weight={700} color="forestDeep">
                {formatINR(o.pricing.artistNet)}
              </KText>
            </KText>
          )}
        </View>
      </View>

      {tab === 'pickup' ? (
        <View style={styles.window}>
          <Icon name="truck" size={22} color={Colors.maroon} />
          <View style={{ flex: 1 }}>
            {slot ? (
              <KText variant="body" weight={700}>
                {slot}
              </KText>
            ) : null}
            <KText variant="caption">
              {o.status === 'ready_for_pickup'
                ? t('orders.readyMarked')
                : slot
                  ? t('orders.weBringBox')
                  : t('orders.schedulingPickup')}
            </KText>
          </View>
        </View>
      ) : null}

      <View style={styles.bottom}>
        <MoneyChip state={money.state} label={money.label} />
        {tab === 'pickup' ? (
          <Button
            title={o.status === 'pickup_scheduled' ? t('orders.openPickup') : t('orders.viewOrder')}
            iconRight="chev-r"
            size="sm"
            onPress={onOpen}
          />
        ) : tab === 'transit' ? (
          <KText variant="caption">{t('orders.afterHold', { days: holdDays })}</KText>
        ) : (
          <Button title={t('orders.wallet')} variant="secondary" size="sm" onPress={onWallet} />
        )}
      </View>
    </Pressable>
  );
};

/* ---------------- compact row ("Also in progress") ---------------- */

export const OrderRow: React.FC<{ order: ArtistOrder; last?: boolean; onPress: () => void }> = ({ order: o, last, onPress }) => {
  const money = orderMoney(o);
  const tab = tabOf(o);
  const line =
    tab === 'transit'
      ? t('orders.inTransitTo', { city: o.buyerCity })
      : tab === 'completed'
        ? o.status === 'completed'
          ? t('orders.completedIn', { city: o.buyerCity })
          : t('orders.statusIn', { status: BADGE[o.status].label(), city: o.buyerCity })
        : o.pickup?.windowStart
          ? t('orders.pickupIn', { date: formatDate(o.pickup.windowStart, true), city: o.buyerCity })
          : t('orders.statusIn', { status: BADGE[o.status].label(), city: o.buyerCity });
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, last && { borderBottomWidth: 0 }, pressed && { opacity: 0.85 }]}
    >
      <Thumb source={o.artwork.imageUrl} size={56} />
      <View style={{ flex: 1 }}>
        <KText variant="bodySm" weight={600} color="ink" numberOfLines={1}>
          {`${o.code} · ${o.artwork.title}`}
        </KText>
        <KText variant="caption" numberOfLines={1}>
          {line}
        </KText>
      </View>
      <MoneyChip state={money.state} label={money.label.split(' ')[0]} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 10,
  },
  top: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  window: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.creamDeep,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 72,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.line,
  },
});
