import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { uploadFile } from '../../../../../shared/src/utils/api';
import {
  artistApi,
  type Verification,
  type VerificationCheckKey,
  type VerificationCheckSubmission,
} from '../../../../../shared/src/api';
import {
  AppBar,
  Button,
  Card,
  EmptyState,
  KText,
  Passport,
  ProgressBar,
  Screen,
  Stamp,
  TrustStrip,
} from '../../../../../shared/src/ui';
import { useAppNavigation } from '../../navigation';
import { useArtistAuthStore } from '../../store';
import { t } from '../../i18n';
import { errorText, useRemote } from '../dashboard/useRemote';
import { pickPhoto, PhotoPickError, type PhotoSource } from '../portfolio/upload/photoPicker';
import { PhotoSourceSheet } from '../portfolio/upload/PhotoSourceSheet';
import { CHECK_META, CHECK_ORDER } from './checkMeta';
import { CheckCard } from './CheckCard';
import { VideoCallRequest } from './VideoCallRequest';

/** A2 Verification: the 5 checks, uploads for each, a video-call request and the Passport preview. */
export const VerificationScreen: React.FC = () => {
  const { goBack, canGoBack, navigate, reset, params } = useAppNavigation();
  const me = useArtistAuthStore((s) => s.me);
  const refreshMe = useArtistAuthStore((s) => s.refreshMe);
  const blocked = !!params?.blocked;

  const { data: verification, setData, error, loading, refreshing, refresh, reload } = useRemote<Verification>(
    () => artistApi.verification(),
  );

  const [sheetFor, setSheetFor] = useState<VerificationCheckKey | null>(null);
  const [busyKey, setBusyKey] = useState<VerificationCheckKey | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const verified = verification?.status === 'verified';

  // Keep the session's verified flag (which unlocks Upload) in step with this screen.
  useEffect(() => {
    if (!verification) return;
    const sessionVerified = me?.artistProfile?.verification?.status === 'verified';
    if (sessionVerified !== verified) refreshMe();
  }, [verification, verified, me, refreshMe]);

  const submit = async (key: VerificationCheckKey, input: VerificationCheckSubmission) => {
    setBusyKey(key);
    setActionError(null);
    setNotice(null);
    try {
      const next = await artistApi.submitCheck(key, input);
      setData(next);
      setNotice(t('verification.sentNow'));
    } catch (err) {
      setActionError(errorText(err));
    } finally {
      setBusyKey(null);
    }
  };

  const onPickSource = async (source: PhotoSource) => {
    const key = sheetFor;
    setSheetFor(null);
    if (!key || !verification) return;
    const meta = CHECK_META[key];
    setActionError(null);
    try {
      const photo = await pickPhoto(source, { minLongSide: 0, name: key });
      if (!photo) return;
      setBusyKey(key);
      const uploaded = await uploadFile({ uri: photo.uri, name: photo.name, type: photo.mimeType }, meta.uploadKind ?? 'document');
      const existing = verification.checks.find((c) => c.key === key)?.documents ?? [];
      await submit(key, { documents: [...existing, { url: uploaded.url, name: uploaded.filename }] });
    } catch (err) {
      setActionError(err instanceof PhotoPickError ? err.message : errorText(err));
      setBusyKey(null);
    }
  };

  const profile = me?.artistProfile;
  const passportRows: [string, string][] = [];
  const place = [profile?.village, profile?.district, profile?.state].filter(Boolean).join(', ');
  if (place) passportRows.push([t('verification.passportFrom'), place]);
  if (profile?.artForm) {
    passportRows.push([t('verification.passportArtForm'), [profile.artForm, profile.artFormStyle].filter(Boolean).join(', ')]);
  }
  if (profile?.practisingSince) {
    const years = new Date().getFullYear() - profile.practisingSince;
    passportRows.push([t('verification.passportPractising'), t('verification.passportSince', { year: profile.practisingSince, years })]);
  }
  if (profile?.lineage) passportRows.push([t('verification.passportLineage'), profile.lineage]);

  const checks = verification
    ? [...verification.checks].sort((a, b) => CHECK_ORDER.indexOf(a.key) - CHECK_ORDER.indexOf(b.key))
    : [];
  const bankLabel = profile?.payoutMethods?.find((p) => p.type === 'bank')?.label ?? null;

  return (
    <Screen
      header={<AppBar title={t('verification.title')} onBack={canGoBack ? goBack : undefined} />}
      refreshing={refreshing}
      onRefresh={refresh}
      contentStyle={styles.content}
    >
      {loading && !verification ? (
        <ActivityIndicator color={Colors.terracotta} style={styles.loader} />
      ) : error && !verification ? (
        <EmptyState icon="wifi-off" title={t('verification.loadError')} body={error}>
          <Button title={t('common.retry')} icon="refresh" block onPress={reload} />
        </EmptyState>
      ) : verification ? (
        <>
          {verified ? (
            <Card tone="trust" flat style={styles.summary}>
              <View style={styles.summaryRow}>
                <Stamp size={64} />
                <View style={{ flex: 1 }}>
                  <KText variant="h2" color="forestDeep">
                    {t('verification.progress', { done: verification.checksDone, total: verification.checksTotal })}
                  </KText>
                  <KText variant="bodySm">{t('verification.allDone')}</KText>
                </View>
              </View>
            </Card>
          ) : (
            <Card tone="amber" flat style={styles.summary}>
              <KText variant="h2" accessibilityRole="header">{t('verification.pendingTitle')}</KText>
              <KText variant="label" style={styles.progressLabel}>
                {t('verification.progress', { done: verification.checksDone, total: verification.checksTotal })}
              </KText>
              <ProgressBar
                value={verification.checksTotal ? verification.checksDone / verification.checksTotal : 0}
                color={Colors.forest}
              />
              <KText variant="bodySm" style={{ marginTop: 8 }}>{t('verification.pendingBody')}</KText>
            </Card>
          )}

          {blocked && !verified ? <TrustStrip icon="lock" text={t('verification.uploadLocked')} style={styles.strip} /> : null}
          {verification.infoRequest ? (
            <TrustStrip icon="message" text={t('verification.infoRequest', { message: verification.infoRequest })} style={styles.strip} />
          ) : null}
          {verification.rejectReason ? (
            <TrustStrip icon="alert" text={t('verification.rejectReason', { reason: verification.rejectReason })} style={styles.strip} />
          ) : null}
          {notice ? <TrustStrip icon="check" text={notice} style={styles.strip} /> : null}
          {actionError ? (
            <Card tone="alert" flat style={styles.strip}>
              <KText variant="bodySm" color="roseInk">{actionError}</KText>
            </Card>
          ) : null}

          <View style={styles.checks}>
            {checks.map((check, i) => (
              <CheckCard
                key={check.key}
                check={check}
                number={i + 1}
                bankLabel={bankLabel}
                uploading={busyKey === check.key}
                onUpload={CHECK_META[check.key].uploadKind ? () => setSheetFor(check.key) : undefined}
              >
                {check.key === 'video_call' ? (
                  <VideoCallRequest
                    check={check}
                    busy={busyKey === 'video_call'}
                    onSubmit={(input) => submit('video_call', input)}
                  />
                ) : null}
              </CheckCard>
            ))}
          </View>

          <KText variant="caption" style={styles.passportLabel}>{t('verification.passportPreview')}</KText>
          <Passport
            name={me?.name ?? ''}
            avatar={me?.avatarUrl}
            rows={passportRows}
            stampText={verified ? undefined : t('verification.passportPendingStamp')}
            style={!verified ? styles.passportDim : undefined}
          />

          <View style={styles.actions}>
            {verified ? (
              <Button title={t('verification.goHome')} icon="home" size="lg" block onPress={() => reset('Dashboard')} />
            ) : null}
            <Button
              title={t('verification.tellStory')}
              icon="book"
              variant="secondary"
              size="lg"
              block
              onPress={() => navigate('StoryBuilder')}
            />
          </View>
        </>
      ) : null}

      <PhotoSourceSheet
        visible={!!sheetFor}
        title={sheetFor ? CHECK_META[sheetFor].title() : ''}
        hint={sheetFor ? CHECK_META[sheetFor].hint?.() : undefined}
        onPick={onPickSource}
        onClose={() => setSheetFor(null)}
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: { paddingTop: 4, paddingBottom: 40 },
  loader: { marginTop: 48 },
  summary: { gap: 6 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  progressLabel: { marginTop: 6 },
  strip: { marginTop: 10 },
  checks: { gap: 10, marginTop: 14 },
  passportLabel: { marginTop: 24, marginBottom: 8 },
  passportDim: { opacity: 0.85 },
  actions: { gap: 10, marginTop: 20 },
});
