import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';
import { formatINR } from '../../../../../../shared/src/utils/format';
import type { PriceBreakdown } from '../../../../../../shared/src/api';
import { Card, KeyValue, KText } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';

/**
 * A5 "What you earn". The top line is the client's GST calculator
 * (₹100 + 5% GST = ₹105 selling price); the rows below show what the artist keeps.
 */
export const PriceBreakdownCard: React.FC<{ breakdown: PriceBreakdown | null; updating?: boolean }> = ({ breakdown, updating }) => (
  <Card tone="trust" flat padding={14} style={styles.card}>
    <View style={styles.head}>
      <KText variant="h3" color="forestDeep" accessibilityRole="header">{t('upload.earnTitle')}</KText>
      {updating && breakdown ? <KText variant="caption">{t('upload.earnUpdating')}</KText> : null}
    </View>

    {breakdown ? (
      <>
        <View style={styles.calc} accessible accessibilityLabel={`${formatINR(breakdown.price)} plus ${breakdown.gstPercent}% GST equals ${formatINR(breakdown.buyerPrice)}`}>
          <Text style={styles.calcPart}>{formatINR(breakdown.price)}</Text>
          <Text style={styles.calcOp}>+ {breakdown.gstPercent}% GST =</Text>
          <Text style={styles.calcResult}>{formatINR(breakdown.buyerPrice)}</Text>
        </View>

        <KeyValue label={t('upload.yourPrice')} value={formatINR(breakdown.price)} />
        <KeyValue label={t('upload.gst', { percent: breakdown.gstPercent })} value={`+ ${formatINR(breakdown.gst)}`} />
        <KeyValue label={t('upload.buyerPays')} value={formatINR(breakdown.buyerPrice)} />
        {breakdown.shippingMode === 'at_checkout' ? (
          <KeyValue label={t('upload.shippingByBuyer')} value={formatINR(breakdown.shippingFee)} />
        ) : null}
        <KeyValue
          label={t('upload.commission', { percent: breakdown.commissionPercent })}
          value={`− ${formatINR(breakdown.commission)}`}
          negative
        />
        <KeyValue label={t('upload.youEarn')} value={formatINR(breakdown.artistNet)} total style={styles.total} />
      </>
    ) : (
      <KText variant="bodySm" style={{ marginTop: 6 }}>{t('upload.earnEmpty')}</KText>
    )}
  </Card>
);

const styles = StyleSheet.create({
  card: { marginTop: 8 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  calc: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 10,
    marginBottom: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.paper,
  },
  calcPart: { ...font('serif', 600), fontSize: 18, color: Colors.ink },
  calcOp: { ...font('sans', 600), fontSize: 15, color: Colors.muted },
  calcResult: { ...font('serif', 700), fontSize: 22, color: Colors.maroon },
  total: { borderTopColor: Colors.forest },
});
