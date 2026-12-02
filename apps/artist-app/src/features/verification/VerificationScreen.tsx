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
import { PayoutMethodSheet } from '../profile/PayoutMethodSheet';
import { CHECK_META, CHECK_ORDER } from './checkMeta';
import { CheckCard } from './CheckCard';
import { VerificationPreviewSheet } from './VerificationPreviewSheet';
import { VideoCallRequest } from './VideoCallRequest';

const UPLOADED_STATES = ['uploaded', 'submitted', 'verified'];
const REVIEWED_STATES = ['submitted', 'verified'];

/** A2 Verification: upload each section, preview+confirm, then a collapsed "Verifying" profile + Tell your story. */
export const VerificationScreen: React.FC = () => {
  const { goBack, canGoBack, navigate, reset, params } = useAppNavigation();
  const me = useArtistAuthStore((s) => s.me);
  const refreshMe = useArtistAuthStore((s) => s.refreshMe);
  const blocked = !!params?.blocked;

  const { data: verification, setData, error, loading, refreshing, refresh, reload } = useRemote<Verification>(
    () => artistApi.verification(),
  );

  const [sheetFor, setSheetFor] = useState<VerificationCheckKey | null>(null);
  const [payoutSheetOpen, setPayoutSheetOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [profileExpanded, setProfileExpanded] = useState(true);
  const [busyKey, setBusyKey] = useState<VerificationCheckKey | null>(null);
  const [removingKey, setRemovingKey] = useState<VerificationCheckKey | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const verified = verification?.status === 'verified';
  const locked = verification?.underReview ?? false;

  // Keep the session's verified flag (which unlocks Upload) in step with this screen.
  useEffect(() => {
    if (!verification) return;
    const sessionVerified = me?.artistProfile?.verification?.status === 'verified';
    if (sessionVerified !== verified) refreshMe();
  }, [verification, verified, me, refreshMe]);

  /** Upload one section (single photo, replace semantics). Kept "uploaded" until everything is confirmed. */
  const submit = async (key: VerificationCheckKey, input: VerificationCheckSubmission) => {
    setBusyKey(key);
    setActionError(null);
    setNotice(null);
    try {
      setData(await artistApi.submitCheck(key, input));
    } catch (err) {
      setActionError(errorText(err));
    } finally {
      setBusyKey(null);
    }
  };

  /** Remove the section's single photo: it goes back to "pending" and the filled count drops. */
  const removeDocument = async (key: VerificationCheckKey) => {
    setRemovingKey(key);
    setActionError(null);
    setNotice(null);
    try {
      setData(await artistApi.removeCheckDocument(key));
    } catch (err) {
      setActionError(errorText(err));
    } finally {
      setRemovingKey(null);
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
      await submit(key, { documents: [{ url: uploaded.url, name: uploaded.filename }] });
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
  const payoutMethods = profile?.payoutMethods ?? [];
  const payoutMethod = payoutMethods.find((p) => p.isDefault) ?? payoutMethods[0] ?? null;
  const bankLabel = payoutMethod?.label ?? null;

  const totalSections = checks.length || 5;
  const uploadedSections = checks.filter((c) => UPLOADED_STATES.includes(c.status)).length;
  const readyForPreview = checks.length === 5 && checks.every((c) => UPLOADED_STATES.includes(c.status));
  const confirmed = checks.length === 5 && checks.every((c) => REVIEWED_STATES.includes(c.status));

  // Red line under the title: what is left, or that everything is uploaded but not verified yet.
  const statusLine = !verification || verified
    ? null
    : readyForPreview
      ? t('verification.statusUploadedNotVerified')
      : t('verification.statusFillDetails');

  // The progress line stays pinned under the app bar while the artist scrolls to fill details.
  const showStickyProgress = !!verification && !verified && profileExpanded;

  const onConfirmed = (next: Verification) => {
    setData(next);
    setPreviewOpen(false);
    setProfileExpanded(false);
    setNotice(t('verification.sentNow'));
  };

  const collapse = () => {
    setProfileExpanded(false);
    setNotice(t('verification.sentNow'));
  };

  return (
    <Screen
      header={
        <>
          <AppBar title={t('verification.title')} onBack={canGoBack ? goBack : undefined} />
          {statusLine ? (
            <KText variant="label" color="roseInk" center style={styles.statusLine}>
              {statusLine}
            </KText>
          ) : null}
          {blocked ? <TrustStrip icon="lock" text={t('verification.uploadLocked')} style={styles.headerStrip} /> : null}
          {showStickyProgress ? (
            <View style={styles.stickyProgress}>
              <View style={styles.stickyRow}>
                <KText variant="label" style={styles.stickyLabel}>
                  {t('verification.progressFilled', { done: uploadedSections, total: totalSections })}
                </KText>
              </View>
              <ProgressBar value={uploadedSections / totalSections} color={Colors.forest} height={8} />
            </View>
          ) : null}
        </>
      }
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
        verified ? (
          <>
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
            <KText variant="caption" style={styles.passportLabel}>{t('verification.passportPreview')}</KText>
            <Passport name={me?.name ?? ''} avatar={me?.avatarUrl} rows={passportRows} stampText={undefined} />
            <View style={styles.actions}>
              <Button title={t('verification.goHome')} icon="home" size="lg" block onPress={() => reset('Dashboard')} />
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
        ) : (
          <>
            {locked ? <TrustStrip icon="lock" text={t('verification.lockedBody')} style={styles.strip} /> : null}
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

            {confirmed && !profileExpanded ? (
              <>
                <Card flat style={styles.collapsedCard}>
                  <View style={styles.collapsedRow}>
                    <View style={styles.collapsedText}>
                      <KText variant="h2">{t('verification.profileTitle')}</KText>
                      <KText variant="caption" color="muted">{t('verification.verifyingStatus')}</KText>
                    </View>
                    <Button
                      title={t('verification.editProfile')}
                      icon="edit"
                      variant="secondary"
                      disabled={locked}
                      onPress={() => setProfileExpanded(true)}
                    />
                  </View>
                </Card>

                <KText variant="caption" style={styles.passportLabel}>{t('verification.passportPreview')}</KText>
                <Passport
                  name={me?.name ?? ''}
                  avatar={me?.avatarUrl}
                  rows={passportRows}
                  stampText={t('verification.passportPendingStamp')}
                  style={styles.passportDim}
                />

                <View style={styles.actions}>
                  <Button title={t('verification.tellStory')} icon="book" size="lg" block onPress={() => navigate('StoryBuilder')} />
                </View>
              </>
            ) : (
              <>
                <View style={styles.checks}>
                  {checks.map((check, i) => {
                    const needsPayoutFirst = check.key === 'bank' && !payoutMethod;
                    return (
                      <CheckCard
                        key={check.key}
                        check={check}
                        number={i + 1}
                        bankLabel={bankLabel}
                        uploading={busyKey === check.key}
                        removing={removingKey === check.key}
                        locked={locked}
                        onUpload={
                          CHECK_META[check.key].uploadKind && !needsPayoutFirst && !locked
                            ? () => setSheetFor(check.key)
                            : undefined
                        }
                        onRemove={
                          CHECK_META[check.key].uploadKind && check.documents.length && !locked
                            ? () => removeDocument(check.key)
                            : undefined
                        }
                      >
                        {check.key === 'bank' ? (
                          <View style={styles.bankBox}>
                            <KText variant="bodySm" color={payoutMethod ? 'ink' : 'muted'}>
                              {payoutMethod
                                ? t('verification.payoutOnFile', { label: payoutMethod.label })
                                : t('verification.bankFirst')}
                            </KText>
                            {!locked ? (
                              <Button
                                title={payoutMethod ? t('verification.changePayout') : t('verification.addPayout')}
                                icon={payoutMethod ? 'edit' : 'plus'}
                                variant={payoutMethod ? 'secondary' : 'primary'}
                                block
                                onPress={() => setPayoutSheetOpen(true)}
                              />
                            ) : null}
                          </View>
                        ) : null}
                        {check.key === 'video_call' ? (
                          <VideoCallRequest
                            check={check}
                            busy={busyKey === 'video_call'}
                            locked={locked}
                            onSubmit={(input) => submit('video_call', input)}
                          />
                        ) : null}
                      </CheckCard>
                    );
                  })}
                </View>

                <View style={styles.previewBox}>
                  <Button
                    title={t('verification.preview')}
                    icon="eye"
                    size="lg"
                    block
                    disabled={!readyForPreview || locked}
                    onPress={() => setPreviewOpen(true)}
                  />
                  {!readyForPreview && !locked ? (
                    <KText variant="caption" color="muted" center>{t('verification.previewDisabled')}</KText>
                  ) : null}
                  {confirmed ? (
                    <Button title={t('verification.doneEditing')} icon="check" variant="ghost" block onPress={collapse} />
                  ) : null}
                </View>

                <KText variant="caption" style={styles.passportLabel}>{t('verification.passportPreview')}</KText>
                <Passport
                  name={me?.name ?? ''}
                  avatar={me?.avatarUrl}
                  rows={passportRows}
                  stampText={t('verification.passportPendingStamp')}
                  style={styles.passportDim}
                />
              </>
            )}
          </>
        )
      ) : null}

      <PhotoSourceSheet
        visible={!!sheetFor}
        title={sheetFor ? CHECK_META[sheetFor].title() : ''}
        hint={sheetFor ? CHECK_META[sheetFor].hint?.() : undefined}
        onPick={onPickSource}
        onClose={() => setSheetFor(null)}
      />

      <PayoutMethodSheet
        visible={payoutSheetOpen}
        onClose={() => setPayoutSheetOpen(false)}
        onSaved={() => {
          setPayoutSheetOpen(false);
          setNotice(t('verification.payoutSaved'));
          refreshMe();
        }}
      />

      <VerificationPreviewSheet
        visible={previewOpen}
        verification={verification}
        onClose={() => setPreviewOpen(false)}
        onConfirmed={onConfirmed}
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: { paddingTop: 4, paddingBottom: 40 },
  loader: { marginTop: 48 },
  summary: { gap: 6 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stickyProgress: { paddingTop: 8, paddingBottom: 10, gap: 6 },
  statusLine: { marginTop: 2, marginBottom: 2 },
  headerStrip: { marginTop: 8 },
  stickyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stickyLabel: { flex: 1 },
  strip: { marginTop: 10 },
  checks: { gap: 10, marginTop: 14 },
  bankBox: { gap: 8, marginTop: 12 },
  previewBox: { gap: 6, marginTop: 14 },
  collapsedCard: { marginTop: 14 },
  collapsedRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  collapsedText: { flex: 1 },
  passportLabel: { marginTop: 24, marginBottom: 8 },
  passportDim: { opacity: 0.85 },
  actions: { gap: 10, marginTop: 20 },
});
