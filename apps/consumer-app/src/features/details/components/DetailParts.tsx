import React from 'react';
import { Image, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import type { BuyerPricing, MakingOfStep, TrustCheck } from '../../../../../../shared/src/api';
import { Badge, Card, Icon, IconName, KText, PhotoFade } from '../../../../../../shared/src/ui';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';
import { toImageSource } from '../../../../../../shared/src/utils/images';
import { t } from '../../../i18n';
import { formatINR } from '../../explore/components/format';

/* ---------------- Price block (client: price bold and large, + GST) ---------------- */

export const PriceBlock: React.FC<{ pricing: BuyerPricing; priceDropped: boolean; gstPercent: number | null }> = ({
  pricing,
  priceDropped,
  gstPercent,
}) => {
  const included = pricing.shippingMode === 'included' || !pricing.shippingFee;
  const was = priceDropped && pricing.previousBuyerPrice ? formatINR(pricing.previousBuyerPrice) : null;
  return (
    <View style={styles.priceWrap}>
      <View style={styles.priceRow}>
        <View style={styles.priceLeft}>
          <Text style={styles.price} accessibilityRole="text">{formatINR(pricing.buyerPrice)}</Text>
          {was ? (
            <Text style={styles.was} accessibilityLabel={t('artwork.wasPrice', { amount: was })}>{was}</Text>
          ) : null}
        </View>
        <Badge
          icon="truck"
          tone={included ? 'verified' : 'pending'}
          label={included ? t('common.shippingIncluded') : t('artwork.shippingAdded', { amount: formatINR(pricing.shippingFee) })}
        />
      </View>
      {pricing.gstIncluded > 0 ? (
        <KText variant="caption">
          {t('artwork.gstIncluded', { amount: formatINR(pricing.gstIncluded), percent: gstPercent ?? '' })}
        </KText>
      ) : null}
    </View>
  );
};

/* ---------------- Facts grid (.facts) ---------------- */

export const FactsGrid: React.FC<{ facts: [string, string][]; style?: StyleProp<ViewStyle> }> = ({ facts, style }) => (
  <View style={[styles.facts, style]}>
    {facts.map(([k, v]) => (
      <View key={k} style={styles.fact} accessible accessibilityLabel={`${k}: ${v}`}>
        <Text style={styles.factK}>{k}</Text>
        <Text style={styles.factV}>{v}</Text>
      </View>
    ))}
  </View>
);

/* ---------------- Banane Ki Kahani (.mfs) ---------------- */

export const MakingOfStrip: React.FC<{ steps: MakingOfStep[] }> = ({ steps }) => (
  <View style={styles.mfs}>
    {steps.slice(0, 4).map((s, i) => {
      const src = toImageSource(s.photoUrl);
      return (
        <View key={`${s.label}-${i}`} style={styles.mf} accessible accessibilityRole="image" accessibilityLabel={s.caption ?? s.label}>
          {src ? <Image source={src} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
          <PhotoFade from={0.35} opacity={0.88} />
          <Text style={styles.mfCap} numberOfLines={2}>{s.label}</Text>
        </View>
      );
    })}
  </View>
);

/* ---------------- Quote (.bq) ---------------- */

export const QuoteBlock: React.FC<{ text: string; by: string; style?: StyleProp<ViewStyle> }> = ({ text, by, style }) => (
  <View style={[styles.bq, style]}>
    <Text style={styles.bqText}>{text}</Text>
    <Text style={styles.bqCite}>{by}</Text>
  </View>
);

/* ---------------- Pramaan Patra certificate (.cert) ---------------- */

export const CertificateCard: React.FC<{
  certificateId?: string | null;
  checks?: TrustCheck[];
  body: string;
  /** Dimmed QR (not active until delivery). */
  pending?: boolean;
  qrLabel: string;
  header?: React.ReactNode;
  qrSize?: number;
  style?: StyleProp<ViewStyle>;
}> = ({ certificateId, checks, body, pending, qrLabel, header, qrSize = 92, style }) => (
  <View style={[styles.cert, style]}>
    {header}
    <View style={styles.certHead}>
      <View
        style={[{ width: qrSize, height: qrSize }, pending && { opacity: 0.55 }]}
        accessible
        accessibilityRole="image"
        accessibilityLabel={qrLabel}
      >
        <Icon name="qrcode" size={qrSize} color={Colors.maroon} strokeWidth={0} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        {certificateId ? <Text style={styles.certId}>{certificateId}</Text> : null}
        <KText variant="caption" color="ink">{body}</KText>
      </View>
    </View>
    {checks?.map((c) => (
      <View key={c.label} style={styles.chk}>
        <Icon name={c.done ? 'check' : 'clock'} size={18} color={c.done ? Colors.forest : Colors.muted} />
        <Text style={styles.chkText}>{c.label}</Text>
      </View>
    ))}
  </View>
);

/* ---------------- Plain note card (returns, etc.) ---------------- */

export const NoteCard: React.FC<{ icon: IconName; title?: string; text: string; style?: StyleProp<ViewStyle> }> = ({
  icon,
  title,
  text,
  style,
}) => (
  <Card flat padding={14} style={style}>
    <View style={styles.note}>
      <Icon name={icon} size={20} color={Colors.maroon} />
      <Text style={styles.noteText}>
        {title ? <Text style={styles.noteBold}>{title} </Text> : null}
        {text}
      </Text>
    </View>
  </Card>
);

const styles = StyleSheet.create({
  priceWrap: { gap: 2, marginTop: 8 },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  priceLeft: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  price: { ...font('serif', 600), fontSize: 32, lineHeight: 38, color: Colors.maroon },
  was: { ...font('sans', 400), fontSize: 15, color: Colors.muted, textDecorationLine: 'line-through' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  fact: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  factK: { ...font('sans', 400), fontSize: 12.5, lineHeight: 16, color: Colors.muted },
  factV: { ...font('sans', 600), fontSize: 14, lineHeight: 18, color: Colors.ink },
  mfs: { flexDirection: 'row', gap: 8 },
  mf: { flex: 1, aspectRatio: 1, borderRadius: Radius.sm, overflow: 'hidden', backgroundColor: Colors.creamDeep, justifyContent: 'flex-end' },
  mfCap: { ...font('sans', 600), fontSize: 11.5, lineHeight: 14, color: Colors.white, paddingHorizontal: 6, paddingBottom: 5 },
  bq: { borderLeftWidth: 4, borderLeftColor: Colors.terracotta, paddingLeft: 14, paddingVertical: 2 },
  bqText: { ...font('serif', 400, true), fontSize: 18, lineHeight: 24, color: Colors.maroon },
  bqCite: { ...font('sans', 600), fontSize: 13.5, lineHeight: 18, color: Colors.muted, marginTop: 6 },
  cert: {
    borderWidth: 1.5,
    borderColor: Colors.forest,
    backgroundColor: Colors.paper,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 12,
  },
  certHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  certId: { ...font('serif', 600), fontSize: 19, lineHeight: 24, color: Colors.forestDeep },
  chk: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  chkText: { ...font('sans', 400), fontSize: 14, lineHeight: 19, color: Colors.ink, flex: 1 },
  note: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  noteText: { ...font('sans', 400), fontSize: 13.5, lineHeight: 19, color: Colors.ink, flex: 1 },
  noteBold: { ...font('sans', 700) },
});
