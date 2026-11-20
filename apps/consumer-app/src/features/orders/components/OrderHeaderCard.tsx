import React from 'react';
import { View } from 'react-native';
import type { ConsumerOrder } from '../../../../../../shared/src/api';
import { Badge, Card, KText } from '../../../../../../shared/src/ui';
import { formatDate } from '../../../../../../shared/src/utils/format';
import { t } from '../../../i18n';
import { paymentMethodLabel, STATUS_TONE, statusIcon, statusLabel } from '../orderHelpers';
import { ArtworkRow } from './ArtworkRow';

/** C10 summary card: artwork, artist, how it was paid, status and the expected date. */
export const OrderHeaderCard: React.FC<{ order: ConsumerOrder }> = ({ order }) => {
  const delivered = !!order.deliveredAt;
  const date = delivered ? order.deliveredAt : order.expectedDeliveryAt;
  return (
    <Card tone="gold" flat padding={12}>
      <ArtworkRow
        imageUrl={order.artwork.imageUrl}
        title={order.artwork.title}
        subtitle={`${order.artistName} · ${t('tracking.paidBy', { method: paymentMethodLabel(order.payment?.method) })}`}
        right={
          date ? (
            <View accessible accessibilityLabel={`${delivered ? t('tracking.delivered') : t('tracking.expected')} ${formatDate(date, true)}`}>
              <KText variant="caption" right>{delivered ? t('tracking.delivered') : t('tracking.expected')}</KText>
              <KText variant="bodySm" weight={700} color="maroon" right>{formatDate(date, true)}</KText>
            </View>
          ) : undefined
        }
      >
        <Badge label={statusLabel(order)} tone={STATUS_TONE[order.status]} icon={statusIcon(order.status)} />
      </ArtworkRow>
    </Card>
  );
};
