import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Icon, KeyValue } from '../../../../../../shared/src/ui';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';
import type { ArtworkCard, Quote } from '../../../../../../shared/src/api';
import { t } from '../../../i18n';
import { formatINR } from '../../explore/components/format';

/* ---------------- Kala Raksha card (.rk) ---------------- */

export const RakshaCard: React.FC<{
  title?: string;
  /** Bold lead, then the rest of the line. */
  lead?: string;
  text: string;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ title, lead, text, children, style }) => (
  <View style={[styles.rk, style]}>
    {title ? (
      <View style={styles.rkHead}>
        <Icon name="shield" size={20} color={Colors.forestDeep} />
        <Text style={styles.rkTitle} accessibilityRole="header">{title}</Text>
      </View>
    ) : null}
    <Text style={styles.rkText}>
      {lead ? <Text style={styles.bold}>{lead} </Text> : null}
      {text}
    </Text>
    {children}
  </View>
);

/* ---------------- Bill (artwork price + GST + shipping = total) ---------------- */

export interface BillTotals {
  /** Sum of artwork prices before GST. */
  artwork: number;
  gst: number;
  shipping: number;
  total: number;
}

/** Quote totals: artworkTotal already includes GST, so the bill splits it back out. */
export const totalsFromQuote = (q: Quote): BillTotals => ({
  artwork: q.artworkTotal - q.gstIncluded,
  gst: q.gstIncluded,
  shipping: q.shippingTotal,
  total: q.total,
});

/** Same totals from cart cards, used until the server quote arrives. */
export const totalsFromCards = (items: ArtworkCard[]): BillTotals =>
  items.reduce<BillTotals>(
    (acc, i) => ({
      artwork: acc.artwork + i.pricing.buyerPrice - i.pricing.gstIncluded,
      gst: acc.gst + i.pricing.gstIncluded,
      shipping: acc.shipping + i.pricing.shippingFee,
      total: acc.total + i.pricing.total,
    }),
    { artwork: 0, gst: 0, shipping: 0, total: 0 },
  );

export const BillSummary: React.FC<{
  totals: BillTotals;
  gstPercent: number | null;
  totalLabel: string;
  /** Extra row before the total (e.g. "GST invoice: Issued after payment"). */
  extra?: [string, string];
  style?: StyleProp<ViewStyle>;
}> = ({ totals, gstPercent, totalLabel, extra, style }) => (
  <View style={style}>
    <KeyValue label={t('cart.artwork')} value={formatINR(totals.artwork)} />
    <KeyValue
      label={gstPercent != null ? t('cart.gst', { percent: gstPercent }) : t('cart.gstIncluded')}
      value={formatINR(totals.gst)}
    />
    <View style={styles.kv}>
      <Text style={styles.kvText}>{t('cart.shipping')}</Text>
      {totals.shipping > 0 ? (
        <Text style={styles.kvText}>{formatINR(totals.shipping)}</Text>
      ) : (
        <Text style={[styles.kvText, styles.free]}>{t('cart.shippingIncludedValue')}</Text>
      )}
    </View>
    {extra ? <KeyValue label={extra[0]} value={extra[1]} /> : null}
    <KeyValue label={totalLabel} value={formatINR(totals.total)} total />
  </View>
);

const styles = StyleSheet.create({
  rk: {
    backgroundColor: Colors.forestTint,
    borderWidth: 1.5,
    borderColor: Colors.forest,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 6,
  },
  rkHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rkTitle: { ...font('serif', 600), fontSize: 17, lineHeight: 22, color: Colors.forestDeep, flex: 1 },
  rkText: { ...font('sans', 400), fontSize: 14.5, lineHeight: 20, color: Colors.ink },
  bold: { ...font('sans', 700) },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 7 },
  kvText: { ...font('sans', 400), fontSize: 14.5, lineHeight: 20, color: Colors.ink },
  free: { ...font('sans', 600), color: Colors.forestDeep },
});
