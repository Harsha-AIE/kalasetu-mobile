import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { ConsumerOrder } from '../../../../../../shared/src/api';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Badge, Card, Icon, KText, MoneyChip, MONEY_CHIP_LABEL, toMoneyState } from '../../../../../../shared/src/ui';
import { formatDate, formatINR } from '../../../../../../shared/src/utils/format';
import { t } from '../../../i18n';
import { isActiveOrder, STATUS_TONE, statusIcon, statusLabel } from '../orderHelpers';
import { ArtworkRow } from './ArtworkRow';

export interface OrderCardProps {
  order: ConsumerOrder;
  onPress: () => void;
}

/** One order on the Orders tab: artwork, status, where the money is, and the next date. */
export const OrderCard: React.FC<OrderCardProps> = ({ order, onPress }) => {
  const status = statusLabel(order);
  const when = order.deliveredAt
    ? t('orders.deliveredOn', { date: formatDate(order.deliveredAt, true) })
    : isActiveOrder(order) && order.expectedDeliveryAt
      ? t('orders.expected', { date: formatDate(order.expectedDeliveryAt, true) })
      : t('orders.placedOn', { date: formatDate(order.createdAt) });
  const chip = order.moneyChip;
  const a11y = `${order.artwork.title}, ${order.code}, ${status}, ${formatINR(order.pricing.total)}, ${when}`;

  return (
    <Card tone="gold" flat padding={12} onPress={onPress} accessibilityLabel={a11y}>
      <ArtworkRow
        imageUrl={order.artwork.imageUrl}
        title={order.artwork.title}
        subtitle={`${order.artistName} · ${order.code}`}
        right={<Icon name="chev-r" size={20} color={Colors.muted} />}
      >
        <Badge label={status} tone={STATUS_TONE[order.status]} icon={statusIcon(order.status)} />
      </ArtworkRow>
      <View style={styles.foot}>
        <View style={styles.footText}>
          <KText variant="price" style={styles.price}>{formatINR(order.pricing.total)}</KText>
          <KText variant="caption">{when}</KText>
        </View>
        {chip ? <MoneyChip state={toMoneyState(chip)} label={MONEY_CHIP_LABEL[chip]} /> : null}
      </View>
      {order.canReportDamage || (order.canReview && !order.reviewed) ? (
        <View style={styles.nudge}>
          <Icon name={order.canReportDamage ? 'clock' : 'star'} size={16} color={Colors.terracottaDeep} />
          <KText variant="bodySm" color="terracottaDeep" weight={600}>
            {order.canReportDamage ? t('orders.nudgeDamage') : t('orders.nudgeReview')}
          </KText>
        </View>
      ) : null}
    </Card>
  );
};

const styles = StyleSheet.create({
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.line,
  },
  footText: { flex: 1 },
  price: { fontSize: 17, lineHeight: 22 },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
});
