import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { font } from '../../../../../shared/src/theme/typography';
import { formatINR } from '../../../../../shared/src/utils/format';
import type { WalletBuckets } from '../../../../../shared/src/api';
import { Button, Card, Icon, IconName } from '../../../../../shared/src/ui';
import { t } from '../../i18n';

export interface WalletCardProps {
  totalEarned: number;
  remaining: number;
  buckets: WalletBuckets;
  onOpen: () => void;
}

const Bucket: React.FC<{ icon: IconName; label: string; amount: number; highlight?: boolean }> = ({ icon, label, amount, highlight }) => (
  <View style={[styles.bucket, highlight && styles.bucketHot]} accessible accessibilityLabel={`${label} ${formatINR(amount)}`}>
    <View style={styles.bucketHead}>
      <Icon name={icon} size={14} color={highlight ? Colors.maroon : Colors.onMaroon} strokeWidth={2.4} />
      <Text style={[styles.bucketLabel, highlight && { color: Colors.maroon }]} numberOfLines={1}>{label}</Text>
    </View>
    <Text style={[styles.bucketAmt, highlight && { color: Colors.maroon }]} numberOfLines={1} adjustsFontSizeToFit>
      {formatINR(amount)}
    </Text>
  </View>
);

/**
 * BUILD_PLAN 14: the client's two figures (total earned, remaining payments)
 * with the four Kala Katha buckets under them, in the order money travels.
 */
export const WalletCard: React.FC<WalletCardProps> = ({ totalEarned, remaining, buckets, onOpen }) => (
  <Card tone="maroon" flat padding={16}>
    <Text style={styles.title}>{t('dashboard.walletTitle')}</Text>
    <View style={styles.figures}>
      <View style={styles.figure}>
        <Text style={styles.figLabel}>{t('dashboard.totalEarned')}</Text>
        <Text style={styles.figValue} numberOfLines={1} adjustsFontSizeToFit>{formatINR(totalEarned)}</Text>
      </View>
      <View style={styles.rule} />
      <View style={styles.figure}>
        <Text style={styles.figLabel}>{t('dashboard.remaining')}</Text>
        <Text style={styles.figValue} numberOfLines={1} adjustsFontSizeToFit>{formatINR(remaining)}</Text>
      </View>
    </View>
    <View style={styles.grid}>
      <Bucket icon="lock" label={t('dashboard.onHold')} amount={buckets.onHold} />
      <Bucket icon="check" label={t('dashboard.available')} amount={buckets.available} highlight={buckets.available > 0} />
      <Bucket icon="send" label={t('dashboard.requested')} amount={buckets.requested} />
      <Bucket icon="bank" label={t('dashboard.paid')} amount={buckets.paidThisYear} />
    </View>
    <Button title={t('dashboard.openWallet')} variant="cream" block icon="wallet" onPress={onOpen} style={{ marginTop: 14 }} />
  </Card>
);

const styles = StyleSheet.create({
  title: { ...font('sans', 600), fontSize: 14, color: Colors.onMaroon },
  figures: { flexDirection: 'row', alignItems: 'stretch', marginTop: 6 },
  figure: { flex: 1, gap: 2 },
  rule: { width: 1, backgroundColor: 'rgba(246,229,205,0.3)', marginHorizontal: 14 },
  figLabel: { ...font('sans', 500), fontSize: 13.5, lineHeight: 18, color: Colors.onMaroon },
  figValue: { ...font('serif', 600), fontSize: 28, lineHeight: 34, color: Colors.white },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  bucket: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: Radius.md,
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(255,251,244,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(246,229,205,0.25)',
  },
  bucketHot: { backgroundColor: Colors.marigold, borderColor: Colors.marigold },
  bucketHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bucketLabel: { ...font('sans', 600), fontSize: 12.5, lineHeight: 16, color: Colors.onMaroon, flexShrink: 1 },
  bucketAmt: { ...font('serif', 600), fontSize: 18, lineHeight: 24, color: Colors.white },
});
