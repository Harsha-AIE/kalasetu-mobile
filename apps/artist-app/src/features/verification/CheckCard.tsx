import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { font } from '../../../../../shared/src/theme/typography';
import { formatDate } from '../../../../../shared/src/utils/format';
import { toImageSource } from '../../../../../shared/src/utils/images';
import { Badge, Button, Card, Icon, KText } from '../../../../../shared/src/ui';
import type { VerificationCheck } from '../../../../../shared/src/api';
import { t } from '../../i18n';
import { CHECK_META, STATUS_BADGE } from './checkMeta';
import { PhotoLightbox } from './PhotoLightbox';

export interface CheckCardProps {
  check: VerificationCheck;
  number: number;
  /** Masked bank label shown in the bank check's reason ("SBI ····4417"). */
  bankLabel?: string | null;
  uploading?: boolean;
  onUpload?: () => void;
  /** Remove the single uploaded photo and put the section back to "pending". */
  onRemove?: () => void;
  removing?: boolean;
  /** True while the admin desk is verifying: upload / change buttons are hidden. */
  locked?: boolean;
  /** Extra body (the video-call request). */
  children?: React.ReactNode;
}

/** One A2 check: status, a plain reason it exists, and what to send. */
export const CheckCard: React.FC<CheckCardProps> = ({ check, number, bankLabel, uploading, onUpload, onRemove, removing, locked, children }) => {
  const meta = CHECK_META[check.key];
  const badge = STATUS_BADGE[check.status];
  const done = check.status === 'verified';
  const why = check.key === 'bank' && bankLabel ? t('verification.checkBankWhyMasked', { account: bankLabel }) : meta.why();
  const docs = check.documents ?? [];
  const canUpload = !done && !!meta.uploadKind && !!onUpload && !locked;
  const [viewerUri, setViewerUri] = useState<string | null>(null);

  // The date is shown inline in the muted reason line, not as a separate block.
  const dateNote = done
    ? check.verifiedAt
      ? t('verification.doneOn', { date: formatDate(check.verifiedAt) })
      : null
    : check.status === 'uploaded' && check.uploadedAt
      ? t('verification.uploadedOn', { date: formatDate(check.uploadedAt) })
      : check.status === 'submitted' && check.submittedAt
        ? t('verification.sentForReviewOn', { date: formatDate(check.submittedAt) })
        : null;
  const whyLine = dateNote ? `${why} · ${dateNote}` : why;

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
          <KText variant="bodySm" color="muted">{whyLine}</KText>
        </View>
        <Badge label={badge.label()} tone={badge.tone} icon={badge.icon} />
      </View>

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
              <Pressable onPress={() => setViewerUri(docs[0].url)} accessibilityRole="imagebutton" accessibilityLabel={t('verification.viewPhoto')}>
                <Image source={toImageSource(docs[0].url)} style={styles.thumb} accessibilityIgnoresInvertColors />
              </Pressable>
              <KText variant="caption" style={{ flex: 1 }}>
                {t('verification.photosSent', { count: 1 })}
              </KText>
            </View>
          ) : null}
          {docs.length ? (
            <View style={styles.uploadRow}>
              <Button
                title={uploading ? t('verification.sending') : t('verification.replacePhoto')}
                icon="camera"
                variant="secondary"
                loading={uploading}
                disabled={removing}
                style={styles.replaceBtn}
                onPress={onUpload}
              />
              {onRemove ? (
                <Button
                  title={t('verification.removePhoto')}
                  variant="danger"
                  size="sm"
                  loading={removing}
                  disabled={uploading}
                  onPress={onRemove}
                />
              ) : null}
            </View>
          ) : (
            <Button
              title={t('verification.uploadPhoto')}
              icon="camera"
              block
              onPress={onUpload}
            />
          )}
        </View>
      ) : null}

      {children}

      <PhotoLightbox uri={viewerUri} onClose={() => setViewerUri(null)} />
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
  note: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', marginTop: 10 },
  noteText: { ...font('sans', 500), fontSize: 14, lineHeight: 19, color: Colors.roseInk, flex: 1 },
  uploadBox: { gap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.line },
  docs: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  uploadRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  replaceBtn: { flex: 1 },
  thumb: { width: 48, height: 48, borderRadius: Radius.sm, backgroundColor: Colors.creamDeep },
});
