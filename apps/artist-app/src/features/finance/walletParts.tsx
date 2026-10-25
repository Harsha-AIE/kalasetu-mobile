/**
 * Money pieces for A9 (wallet) and A10 (payouts): buckets, the per-sale track,
 * the commission breakdown and payout rows.
 */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { font } from '../../../../../shared/src/theme/typography';
import { formatDate, formatINR } from '../../../../../shared/src/utils/format';
import { Card, KeyValue, KText, MoneyChip, type MoneyState } from '../../../../../shared/src/ui';
import type { LedgerEntry, Payout } from '../../../../../shared/src/api';
import { t } from '../../i18n';
import { Thumb, formatDateYear } from '../orders/kit';

/* ---------------- Bucket (one of the four places money sits) ---------------- */

export const Bucket: React.FC<{
  n: number;
  state: MoneyState;
  title: string;
  amount: number;
  sub: string;
  hot?: boolean;
}> = ({ n, state, title, amount, sub, hot }) => {
  const amountText = formatINR(amount);
  return (
    <View
      style={[styles.bucket, hot && styles.bucketHot]}
      accessible
      accessibilityLabel={`${n}. ${title}, ${amountText}. ${sub}`}
    >
      <View style={styles.bucketN}>
        <KText style={styles.bucketNText}>{n}</KText>
      </View>
      <MoneyChip state={state} label={title} />
      <KText style={[styles.amount, amountText.length > 9 && { fontSize: 21 }]} numberOfLines={1} adjustsFontSizeToFit>
        {amountText}
      </KText>
      <KText variant="caption" style={{ fontSize: 13, lineHeight: 17 }}>
        {sub}
      </KText>
    </View>
  );
};

/* ---------------- per-sale track: Held -> Available -> Paid ---------------- */

type Seg = 'off' | 'held' | 'on' | 'req' | 'frozen';

const trackFor = (e: LedgerEntry): Seg[] => {
  switch (e.state) {
    case 'available':
      return ['on', 'on', 'off'];
    case 'requested':
      return ['on', 'req', 'off'];
    case 'paid':
      return ['on', 'on', 'on'];
    case 'frozen':
      return ['frozen', 'off', 'off'];
    case 'cancelled':
      return ['off', 'off', 'off'];
    default:
      return e.phase === 'hold_period' ? ['held', 'held', 'off'] : ['held', 'off', 'off'];
  }
};

const SEG_COLOR: Record<Seg, string> = {
  off: Colors.line,
  held: Colors.maroon,
  on: Colors.forest,
  req: Colors.amberLine,
  frozen: Colors.roseInk,
};

export const entryChip = (e: LedgerEntry): { state: MoneyState; label: string } => {
  switch (e.state) {
    case 'available':
      return { state: 'released', label: t('money.released') };
    case 'requested':
      return { state: 'requested', label: t('money.requested') };
    case 'paid':
      return { state: 'paid', label: t('money.paid') };
    case 'frozen':
      return { state: 'frozen', label: t('money.frozen') };
    case 'cancelled':
      return { state: 'soon', label: t('orders.badge.cancelled') };
    default:
      return { state: 'held', label: t('money.held') };
  }
};

export const entryLine = (e: LedgerEntry, holdDays: number): string => {
  const amount = formatINR(e.amount);
  switch (e.state) {
    case 'available':
      return t('wallet.lineAvailable', { amount });
    case 'requested':
      return t('wallet.lineRequested', { amount });
    case 'paid':
      return t('wallet.linePaid', { amount, date: formatDate(e.paidAt) });
    case 'frozen':
      return t('wallet.lineFrozen', { amount });
    case 'cancelled':
      return t('wallet.lineCancelled');
    default:
      return e.phase === 'hold_period' && e.holdUntil
        ? t('wallet.lineHolding', { amount, date: formatDate(e.holdUntil, true) })
        : t('wallet.lineAwaiting', { amount, days: holdDays });
  }
};

export const SaleRow: React.FC<{
  entry: LedgerEntry;
  image?: string | null;
  holdDays: number;
  selected?: boolean;
  last?: boolean;
  onPress?: () => void;
}> = ({ entry: e, image, holdDays, selected, last, onPress }) => {
  const segs = trackFor(e);
  const chip = entryChip(e);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={`${e.artworkTitle}, ${e.orderCode}. ${entryLine(e, holdDays)}`}
      style={({ pressed }) => [
        styles.sale,
        last && { borderBottomWidth: 0 },
        selected && styles.saleSelected,
        pressed && { opacity: 0.85 },
      ]}
    >
      <Thumb source={image} size={56} />
      <View style={{ flex: 1 }}>
        <KText variant="bodySm" weight={600} color="ink" numberOfLines={1}>
          {t('wallet.saleTitle', { title: e.artworkTitle, code: e.orderCode })}
        </KText>
        <KText variant="caption" style={{ fontSize: 13 }}>
          {entryLine(e, holdDays)}
        </KText>
        <View style={styles.trk} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {segs.map((s, i) => (
            <View key={i} style={[styles.seg, { backgroundColor: SEG_COLOR[s] }]} />
          ))}
        </View>
      </View>
      <MoneyChip state={chip.state} label={chip.label} />
    </Pressable>
  );
};

/* ---------------- breakdown: how a price becomes what the artist receives ---------------- */

export const Breakdown: React.FC<{ entry: LedgerEntry }> = ({ entry: e }) => (
  <Card flat>
    <KText variant="h3">{t('wallet.howTitle', { price: formatINR(e.gross), net: formatINR(e.amount) })}</KText>
    <View style={{ marginTop: 4 }}>
      <KeyValue label={t('wallet.buyerPaid')} value={formatINR(e.gross)} />
      <KeyValue label={t('wallet.commission', { percent: e.commissionPercent })} value={`− ${formatINR(e.commission)}`} negative />
      <KeyValue label={t('wallet.shippingNoCommission')} value={formatINR(e.shippingFee ?? 0)} />
      <KeyValue label={t('wallet.youReceive')} value={formatINR(e.amount)} total />
    </View>
  </Card>
);

/* ---------------- payout row (UTR) ---------------- */

export const payoutTitle = (p: Payout, titles: Record<string, string>): string =>
  p.orderCodes.length === 1
    ? titles[p.orderCodes[0]]
      ? `${p.orderCodes[0]} · ${titles[p.orderCodes[0]]}`
      : t('wallet.payoutTitleOne', { code: p.orderCodes[0] })
    : t('wallet.payoutTitleMany', { count: p.orderCodes.length });

export const PayoutRow: React.FC<{ payout: Payout; titles: Record<string, string>; last?: boolean }> = ({ payout: p, titles, last }) => {
  const amount = formatINR(p.amount);
  const chip: { state: MoneyState; label: string } =
    p.status === 'paid'
      ? { state: 'paid', label: `${t('money.paid')} ${amount}` }
      : p.status === 'requested'
        ? { state: 'requested', label: `${t('money.requested')} ${amount}` }
        : { state: 'frozen', label: t('wallet.notApproved') };
  const line =
    p.status === 'paid'
      ? p.utr
        ? t('wallet.payoutPaidLine', { date: formatDateYear(p.decidedAt ?? p.requestedAt), utr: p.utr })
        : formatDateYear(p.decidedAt ?? p.requestedAt)
      : p.status === 'requested'
        ? t('wallet.payoutRequestedLine', { date: formatDate(p.requestedAt) })
        : t('wallet.payoutRejectedLine', { reason: p.rejectReason ?? '' });
  return (
    <View style={[styles.payout, last && { borderBottomWidth: 0 }]} accessible accessibilityLabel={`${payoutTitle(p, titles)}. ${line}. ${chip.label}`}>
      <View style={{ flex: 1 }}>
        <KText variant="bodySm" weight={600} color="ink">
          {payoutTitle(p, titles)}
        </KText>
        <KText variant="caption" style={{ fontSize: 13 }} selectable>
          {line}
        </KText>
      </View>
      <MoneyChip state={chip.state} label={chip.label} />
    </View>
  );
};

const styles = StyleSheet.create({
  bucket: {
    flex: 1,
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.lg,
    padding: 12,
    gap: 6,
    minHeight: 132,
  },
  bucketHot: { borderWidth: 2, borderColor: Colors.forest, backgroundColor: Colors.forestTint },
  bucketN: {
    position: 'absolute',
    right: 10,
    top: 10,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.creamDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bucketNText: { ...font('serif', 700), fontSize: 12, lineHeight: 14, color: Colors.maroon },
  amount: { ...font('serif', 600), fontSize: 24, lineHeight: 30, color: Colors.maroon },
  sale: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 80,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.line,
  },
  saleSelected: { backgroundColor: Colors.creamDeep, borderRadius: Radius.md },
  trk: { flexDirection: 'row', gap: 4, marginTop: 6 },
  seg: { flex: 1, height: 6, borderRadius: 3 },
  payout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.line,
  },
});
