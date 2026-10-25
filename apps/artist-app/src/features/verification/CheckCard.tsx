import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { font } from '../../../../../shared/src/theme/typography';
import { formatDate } from '../../../../../shared/src/utils/format';
import { toImageSource } from '../../../../../shared/src/utils/images';
import { Badge, Button, Card, Icon, KText } from '../../../../../shared/src/ui';
import type { VerificationCheck } from '../../../../../shared/src/api';
import { t } from '../../i18n';
import { CHECK_META, STATUS_BADGE } from './checkMeta';

export interface CheckCardProps {
  check: VerificationCheck;
  number: number;
  /** Masked bank label shown in the bank check's reason ("SBI ····4417"). */
  bankLabel?: string | null;
  uploading?: boolean;
  onUpload?: () => void;
  /** Extra body (the video-call request). */
  children?: React.ReactNode;
}

/** One A2 check: status, a plain reason it exists, and what to send. */
export const CheckCard: React.FC<CheckCardProps> = ({ check, number, bankLabel, uploading, onUpload, children }) => {
  const meta = CHECK_META[check.key];
  const badge = STATUS_BADGE[check.status];
  const done = check.status === 'verified';
  const why = check.key === 'bank' && bankLabel ? t('verification.checkBankWhyMasked', { account: bankLabel }) : meta.why();
  const docs = check.documents ?? [];
  const canUpload = !done && !!meta.uploadKind && !!onUpload;

  const dateLine = done
    ? check.verifiedAt
      ? t('verification.doneOn', { date: formatDate(check.verifiedAt) })
      : null
    : check.status === 'submitted' && check.submittedAt
      ? t('verification.sentOn', { date: formatDate(check.submittedAt) })
      : null;

  return (
    <Card flat padding={14} tone={check.status === 'rejected' ? 'alert' : 'paper'} style={done ? styles.doneCard : undefined}>
      <View style={styles.head}>
        <View style={styles.iconWrap}>
          <Icon name={meta.icon} size={24} color={done ? Colors.forest : Colors.terracottaDeep} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.title} accessibilityRole="header">
            {number} · {meta.title()}
          </Text>
          <KText variant="bodySm" color="muted">{why}</KText>
        </View>
        <Badge label={badge.label()} tone={badge.tone} icon={badge.icon} />
      </View>

      {dateLine ? <KText variant="caption" style={styles.date}>{dateLine}</KText> : null}

      {check.status === 'rejected' && check.note ? (
        <View style={styles.note}>
          <Icon name="alert" size={16} color={Colors.roseInk} />
          <Text style={styles.noteText}>{check.note}</Text>
        </View>
      ) : null}

      {canUpload ? (
        <View style={styles.uploadBox}>
          {meta.hint ? <KText variant="bodySm">{meta.hint()}</KText> : null}
          {docs.length ? (
            <View style={styles.docs}>
              {docs.slice(0, 4).map((d, i) => {
                const src = toImageSource(d.url);
                return src ? (
                  <Image key={d.url + i} source={src} style={styles.thumb} accessibilityIgnoresInvertColors />
                ) : null;
              })}
              <KText variant="caption" style={{ flex: 1 }}>
                {docs.length === 1
                  ? t('verification.photosSent', { count: 1 })
                  : t('verification.photosSentMany', { count: docs.length })}
              </KText>
            </View>
          ) : null}
          <Button
            title={uploading ? t('verification.sending') : docs.length ? t('verification.addAnother') : t('verification.uploadPhoto')}
            icon="camera"
            variant={docs.length ? 'secondary' : 'primary'}
            loading={uploading}
            block
            onPress={onUpload}
          />
        </View>
      ) : null}

      {children}
    </Card>
  );
};

const styles = StyleSheet.create({
  doneCard: { backgroundColor: Colors.paper },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.creamDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { ...font('sans', 700), fontSize: 16, lineHeight: 21, color: Colors.ink },
  date: { marginTop: 8, marginLeft: 56 },
  note: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', marginTop: 10 },
  noteText: { ...font('sans', 500), fontSize: 14, lineHeight: 19, color: Colors.roseInk, flex: 1 },
  uploadBox: { gap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.line },
  docs: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  thumb: { width: 48, height: 48, borderRadius: Radius.sm, backgroundColor: Colors.creamDeep },
});
