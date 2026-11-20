/**
 * Preview of everything the artist uploaded, with the Confirm action.
 * Confirm sends all uploaded sections for admin review (POST /artist/verification/confirm).
 */
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { formatDate, formatTime } from '../../../../../shared/src/utils/format';
import { toImageSource } from '../../../../../shared/src/utils/images';
import { Button, Icon, KText } from '../../../../../shared/src/ui';
import { artistApi, type Verification } from '../../../../../shared/src/api';
import { t } from '../../i18n';
import { Notice, Sheet, errorMessage } from '../orders/kit';
import { CHECK_META, CHECK_ORDER, STATUS_BADGE } from './checkMeta';
import { PhotoLightbox } from './PhotoLightbox';

export const VerificationPreviewSheet: React.FC<{
  visible: boolean;
  verification: Verification | null;
  onClose: () => void;
  onConfirmed: (next: Verification) => void;
}> = ({ visible, verification, onClose, onConfirmed }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewerUri, setViewerUri] = useState<string | null>(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      onConfirmed(await artistApi.confirmVerification());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!verification) return null;
  const checks = [...verification.checks].sort((a, b) => CHECK_ORDER.indexOf(a.key) - CHECK_ORDER.indexOf(b.key));

  return (
    <Sheet
      visible={visible}
      title={t('verification.previewTitle')}
      onClose={onClose}
      footer={
        <>
          {error ? <Notice tone="bad" text={error} /> : null}
          <KText variant="caption" center>{t('verification.previewBody')}</KText>
          <Button
            title={t('verification.confirmSend')}
            icon="send"
            variant="trust"
            size="lg"
            block
            loading={busy}
            onPress={confirm}
          />
          <Button title={t('verification.previewModify')} variant="secondary" block disabled={busy} onPress={onClose} />
        </>
      }
    >
      <View style={styles.list}>
        {checks.map((c, i) => {
          const meta = CHECK_META[c.key];
          const badge = STATUS_BADGE[c.status];
          const docs = c.documents ?? [];
          return (
            <View key={c.key} style={styles.item}>
              <View style={styles.head}>
                <Icon name={meta.icon} size={20} color={Colors.terracottaDeep} />
                <KText variant="bodyLg" weight={700} style={styles.title}>
                  {i + 1} · {meta.title()}
                </KText>
                <KText variant="caption" color="muted">{badge.label()}</KText>
              </View>
              {docs.length ? (
                <Pressable onPress={() => setViewerUri(docs[0].url)} accessibilityRole="imagebutton" accessibilityLabel={t('verification.viewPhoto')}>
                  <Image
                    source={toImageSource(docs[0].url)}
                    style={styles.photo}
                    resizeMode="contain"
                    accessibilityIgnoresInvertColors
                  />
                </Pressable>
              ) : null}
              {c.key === 'bank' && typeof c.details?.label === 'string' ? (
                <KText variant="bodySm">{t('verification.payoutOnFile', { label: c.details.label as string })}</KText>
              ) : null}
              {c.key === 'id_proof' && (c.details?.idType || c.details?.last4) ? (
                <KText variant="bodySm">{[c.details.idType, c.details.last4].filter(Boolean).join(' · ')}</KText>
              ) : null}
              {c.key === 'video_call' && Array.isArray(c.details?.preferredSlots) && (c.details.preferredSlots as string[]).length ? (
                <KText variant="bodySm">
                  {t('verification.videoRequested', {
                    day: formatDate((c.details.preferredSlots as string[])[0], true),
                    slot: formatTime((c.details.preferredSlots as string[])[0]),
                  })}
                </KText>
              ) : null}
            </View>
          );
        })}
      </View>

      <PhotoLightbox uri={viewerUri} onClose={() => setViewerUri(null)} />
    </Sheet>
  );
};

const styles = StyleSheet.create({
  list: { gap: 10 },
  item: {
    gap: 8,
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.line,
    backgroundColor: Colors.paper,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1 },
  photo: { width: '100%', height: 220, borderRadius: Radius.sm, backgroundColor: '#1a130f' },
});
