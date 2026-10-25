import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { font } from '../../../../../shared/src/theme/typography';
import { formatINR } from '../../../../../shared/src/utils/format';
import { toImageSource } from '../../../../../shared/src/utils/images';
import type { ArtistOrder, Artwork, ArtworkStatus } from '../../../../../shared/src/api';
import type { StatusTone } from '../../../../../shared/src/theme/colors';
import { Badge, Button, Icon, IconName, KText, MoneyChip } from '../../../../../shared/src/ui';
import { t } from '../../i18n';
import { coverOf, moneyLabel, moneyState, sizeText } from '../dashboard/helpers';

const BADGE: Record<ArtworkStatus, { tone: StatusTone; icon?: IconName }> = {
  live: { tone: 'verified', icon: 'check' },
  pending_review: { tone: 'pending', icon: 'clock' },
  draft: { tone: 'placed' },
  edit_required: { tone: 'pending', icon: 'edit' },
  rejected: { tone: 'rejected', icon: 'alert' },
  sold: { tone: 'released', icon: 'check' },
};

export interface ArtworkCardProps {
  artwork: Artwork;
  /** The sale behind a sold artwork (code + where the money is). */
  order?: ArtistOrder;
  onContinue?: () => void;
  onDelete?: () => void;
  onRequestChange?: () => void;
}

/** A6 card: status, what is happening, and the next thing to do. */
export const ArtworkCard: React.FC<ArtworkCardProps> = ({ artwork: a, order, onContinue, onDelete, onRequestChange }) => {
  const src = toImageSource(coverOf(a));
  const badge = BADGE[a.status];
  const size = sizeText(a.widthIn, a.heightIn);
  const priceLine = a.price
    ? size
      ? t('artworks.priceSize', { price: formatINR(a.price), size })
      : formatINR(a.price)
    : t('artworks.noPrice');
  const badgeLabel = a.status === 'draft' ? t('artworks.draftPercent', { percent: a.completeness }) : t(`artworks.status.${a.status}` as const);

  let body: React.ReactNode = null;
  switch (a.status) {
    case 'live':
      body = (
        <>
          <KText variant="caption">{priceLine}</KText>
          <KText variant="caption">
            {t('artworks.views', { count: a.views })} · {t('artworks.saves', { count: a.saves })}
          </KText>
          {onRequestChange ? (
            <Button title={t('artworks.requestChange')} icon="message" variant="secondary" onPress={onRequestChange} style={styles.action} />
          ) : null}
        </>
      );
      break;
    case 'pending_review':
      body = (
        <>
          <KText variant="caption">{priceLine}</KText>
          <KText variant="bodySm">{a.reviewNote || t('artworks.reviewing')}</KText>
        </>
      );
      break;
    case 'sold': {
      const state = moneyState(order?.moneyChip);
      return (
        <View style={styles.card}>
          <Thumb src={src} title={a.title} height={100} />
          <View style={styles.body}>
            <Text style={styles.title} numberOfLines={2}>{a.title}</Text>
            <KText variant="caption">
              {order ? t('artworks.soldLine', { code: order.code, price: formatINR(order.pricing.price) }) : priceLine}
            </KText>
            {order ? <MoneyChip state={state} label={moneyLabel(state, order.pricing.artistNet)} style={{ marginTop: 4 }} /> : null}
          </View>
        </View>
      );
    }
    default: {
      const needs = a.missing?.length ? t('artworks.needs', { items: a.missing.join(', ') }) : null;
      const fix = a.status === 'edit_required' || a.status === 'rejected';
      body = (
        <>
          {fix && a.reviewNote ? <KText variant="bodySm">{a.reviewNote}</KText> : null}
          {needs ? <KText variant="caption">{needs}</KText> : <KText variant="caption">{priceLine}</KText>}
          <View style={styles.actions}>
            {onContinue ? (
              <Button
                title={fix ? t('artworks.fixResend') : t('artworks.continue')}
               
                iconRight="chev-r"
                onPress={onContinue}
              />
            ) : null}
            {onDelete ? <Button title={t('artworks.delete')} variant="danger" icon="trash" onPress={onDelete} /> : null}
          </View>
        </>
      );
    }
  }

  return (
    <View style={styles.card}>
      <Thumb src={src} title={a.title} height={120} />
      <View style={styles.body}>
        <Badge label={badgeLabel} tone={badge.tone} icon={badge.icon} small />
        <Text style={styles.title} numberOfLines={2}>{a.title}</Text>
        {body}
      </View>
    </View>
  );
};

const Thumb: React.FC<{ src: ReturnType<typeof toImageSource>; title: string; height: number }> = ({ src, title, height }) => (
  <View style={[styles.thumb, { height }]} accessible={!!src} accessibilityRole={src ? 'image' : undefined} accessibilityLabel={title}>
    {src ? (
      <Image source={src} style={StyleSheet.absoluteFill} resizeMode="cover" />
    ) : (
      <Icon name="image" size={28} color={Colors.radioBorder} />
    )}
  </View>
);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.lg,
    padding: 10,
  },
  thumb: {
    width: 96,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: Colors.creamDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 4 },
  title: { ...font('serif', 600), fontSize: 17, lineHeight: 21, color: Colors.maroon },
  action: { marginTop: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
});
