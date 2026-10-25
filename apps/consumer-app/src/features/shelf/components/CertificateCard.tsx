import React from 'react';
import { Share, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { ShelfCertificate } from '../../../../../../shared/src/api';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { Badge, Button, Icon, KText, MoneyChip, Stamp, toMoneyState } from '../../../../../../shared/src/ui';
import { formatDate, formatINR } from '../../../../../../shared/src/utils/format';
import { t } from '../../../i18n';
import { ArtworkRow } from '../../orders/components/ArtworkRow';

export interface CertificateCardProps {
  cert: ShelfCertificate;
  onOpenArtwork?: () => void;
}

/** Pramaan Patra: the authenticity certificate with its QR code and money state. */
export const CertificateCard: React.FC<CertificateCardProps> = ({ cert, onOpenArtwork }) => {
  const a = cert.artwork;
  const valid = cert.status === 'valid';
  const size = a.widthIn && a.heightIn ? t('shelf.size', { w: a.widthIn, h: a.heightIn }) : null;
  const origin = [a.artistName, a.artForm].filter(Boolean).join(' · ');

  const share = () =>
    Share.share({
      message: t('shelf.shareMessage', { title: a.title, artist: a.artistName, id: cert.certificateId }),
    }).catch(() => {});

  return (
    <View style={styles.cert}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`cert-${cert.certificateId}`} x1="0" y1="0" x2="0.6" y2="1">
            <Stop offset="0" stopColor={Colors.paper} />
            <Stop offset="1" stopColor={Colors.forestTint} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#cert-${cert.certificateId})`} />
      </Svg>

      <View style={styles.between}>
        <Badge label={t('shelf.authCert')} tone="auth" />
        <Stamp size={54} />
      </View>

      <ArtworkRow
        imageUrl={a.imageUrl}
        title={a.title}
        subtitle={[origin, [t('shelf.original'), size].filter(Boolean).join(' · ')].join('\n')}
        size={80}
      />

      <View style={styles.qrRow}>
        <View style={styles.qr} accessible accessibilityRole="image" accessibilityLabel={t('shelf.qrA11y', { id: cert.certificateId })}>
          <Icon name="qrcode" size={80} color={Colors.ink} />
        </View>
        <View style={styles.grow}>
          <KText variant="bodySm" weight={700}>{cert.certificateId}</KText>
          <KText variant="caption" color="ink">
            {valid
              ? t('shelf.validSince', { code: cert.orderCode })
              : cert.expectedDeliveryAt
                ? t('shelf.readyFor', { date: formatDate(cert.expectedDeliveryAt, true) })
                : t('shelf.readyOnDelivery')}
          </KText>
          {!valid ? <KText variant="caption" color="ink">{t('shelf.activates')}</KText> : null}
        </View>
      </View>

      {cert.moneyChip ? (
        <View style={styles.moneyRow}>
          <MoneyChip
            state={toMoneyState(cert.moneyChip)}
            label={t(`shelf.money_${cert.moneyChip === 'held' ? 'held' : cert.moneyChip === 'frozen' ? 'frozen' : 'other'}` as 'shelf.money_held', {
              amount: formatINR(a.pricing?.total ?? a.pricing?.buyerPrice ?? 0),
            })}
          />
          {cert.moneyChip === 'held' ? <KText variant="caption">{t('shelf.untilDelivery')}</KText> : null}
        </View>
      ) : null}

      <Button
        title={valid ? t('shelf.share') : t('shelf.shareLater')}
        icon="share"
        variant="secondary"
        size="sm"
        block
        disabled={!valid}
        onPress={share}
      />
      {onOpenArtwork ? (
        <Button title={t('shelf.viewArtwork')} variant="ghost" size="sm" block onPress={onOpenArtwork} />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  cert: {
    borderWidth: 1.5,
    borderColor: Colors.forest,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 12,
    overflow: 'hidden',
  },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qrRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qr: {
    width: 92,
    height: 92,
    padding: 6,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grow: { flex: 1 },
  moneyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
