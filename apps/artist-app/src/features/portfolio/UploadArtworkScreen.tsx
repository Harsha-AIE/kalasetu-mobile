import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { artistApi } from '../../../../../shared/src/api';
import { AppBar, Button, Card, EmptyState, KText, StepDots, StickyCTA, TrustStrip } from '../../../../../shared/src/ui';
import { useAppNavigation, useBackIntercept } from '../../navigation';
import { useArtistSettingsStore, useUploadDraftStore } from '../../store';
import { t } from '../../i18n';
import { errorText, isNotVerifiedError } from '../dashboard/useRemote';
import { PhotosStep } from './upload/PhotosStep';
import { DetailsStep } from './upload/DetailsStep';
import {
  anyUploading,
  missingRequiredPhotos,
  toInput,
  validateDetails,
  type DetailErrors,
  type DetailField,
} from './upload/draft';

type Busy = null | 'save' | 'submit';

/**
 * A4 -> A5 upload wizard. State lives in useUploadDraftStore so both steps
 * share it. params: { artworkId?: string; step?: 'photos' | 'details' }.
 */
export const UploadArtworkScreen: React.FC = () => {
  const { params, goBack, canGoBack, switchTab, replace, navigate } = useAppNavigation();
  const step = useUploadDraftStore((s) => s.step);
  const setStep = useUploadDraftStore((s) => s.setStep);
  const artworkId = useUploadDraftStore((s) => s.artworkId);
  const photos = useUploadDraftStore((s) => s.photos);

  const [loadingArtwork, setLoadingArtwork] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [errors, setErrors] = useState<DetailErrors>({});
  const [banner, setBanner] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [notVerified, setNotVerified] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const requestedId: string | undefined = params?.artworkId;
  const requestedStep: 'photos' | 'details' | undefined = params?.step;

  // Refresh rates and categories on every mount so admin changes (commission, GST,
  // shipping) are picked up without the artist having to log out and back in.
  useEffect(() => {
    useArtistSettingsStore.getState().load();
  }, []);

  // Open an existing artwork, or start fresh when the last one was already saved.
  useEffect(() => {
    const store = useUploadDraftStore.getState();
    if (!requestedId) {
      if (store.artworkId) store.reset();
      if (requestedStep) store.setStep(requestedStep);
      return;
    }
    if (store.artworkId === requestedId) {
      if (requestedStep) store.setStep(requestedStep);
      return;
    }
    let live = true;
    setLoadingArtwork(true);
    setLoadError(null);
    artistApi
      .artwork(requestedId)
      .then((a) => {
        if (!live) return;
        useUploadDraftStore.getState().load(a);
        if (requestedStep) useUploadDraftStore.getState().setStep(requestedStep);
        setReviewNote(a.status === 'edit_required' || a.status === 'rejected' ? a.reviewNote ?? null : null);
      })
      .catch((err) => live && setLoadError(errorText(err)))
      .finally(() => live && setLoadingArtwork(false));
    return () => {
      live = false;
    };
  }, [requestedId, requestedStep]);

  const toTop = () => scrollRef.current?.scrollTo({ y: 0, animated: true });

  const goToStep = (next: 'photos' | 'details') => {
    setStep(next);
    setBanner(null);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 0, animated: false }));
  };

  // Hardware back inside the wizard goes to the previous step first.
  useBackIntercept(() => {
    if (useUploadDraftStore.getState().step === 'details') {
      goToStep('photos');
      return true;
    }
    return false;
  });

  const leave = () => {
    if (canGoBack) goBack();
    else switchTab('Dashboard');
  };

  const onBack = () => (step === 'details' ? goToStep('photos') : leave());

  /** Create the draft the first time, update it after. Returns the artwork id. */
  const persist = async (): Promise<string> => {
    const s = useUploadDraftStore.getState();
    const input = toInput(s.fields, s.photos);
    if (s.artworkId) {
      await artistApi.updateArtwork(s.artworkId, input);
      return s.artworkId;
    }
    const created = await artistApi.createArtwork(input);
    useUploadDraftStore.setState({ artworkId: created.id });
    return created.id;
  };

  const handleError = (err: unknown) => {
    if (isNotVerifiedError(err)) setNotVerified(true);
    setBanner({ tone: 'error', text: errorText(err) });
    toTop();
  };

  const saveDraft = async () => {
    if (anyUploading(useUploadDraftStore.getState().photos)) {
      setBanner({ tone: 'error', text: t('upload.waitUpload') });
      toTop();
      return;
    }
    setBusy('save');
    setBanner(null);
    try {
      await persist();
      setBanner({ tone: 'ok', text: t('upload.draftSaved') });
      toTop();
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(null);
    }
  };

  const next = () => {
    const current = useUploadDraftStore.getState().photos;
    if (anyUploading(current)) {
      setBanner({ tone: 'error', text: t('upload.waitUpload') });
      toTop();
      return;
    }
    if (missingRequiredPhotos(current).length) {
      setBanner({ tone: 'error', text: t('upload.needPhotos') });
      toTop();
      return;
    }
    goToStep('details');
  };

  const submit = async () => {
    const s = useUploadDraftStore.getState();
    const found = validateDetails(s.fields);
    setErrors(found);
    if (Object.keys(found).length) {
      setBanner({ tone: 'error', text: t('upload.fixFields') });
      toTop();
      return;
    }
    if (missingRequiredPhotos(s.photos).length || anyUploading(s.photos)) {
      goToStep('photos');
      setBanner({ tone: 'error', text: t('upload.needPhotos') });
      return;
    }
    setBusy('submit');
    setBanner(null);
    try {
      const id = await persist();
      await artistApi.submitArtwork(id);
      useUploadDraftStore.getState().reset();
      replace('ArtworkGallery', { tab: 'review', notice: 'sent' });
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(null);
    }
  };

  const clearError = (field: DetailField) => setErrors((e) => ({ ...e, [field]: undefined }));

  const stepIndex = step === 'photos' ? 0 : 1;
  const title = artworkId || requestedId ? t('upload.editTitle') : t('upload.title');

  if (loadingArtwork || loadError) {
    return (
      <View style={styles.screen}>
        <View style={styles.pad}>
          <AppBar title={title} onBack={leave} />
        </View>
        {loadingArtwork ? (
          <ActivityIndicator color={Colors.terracotta} style={{ marginTop: 64 }} />
        ) : (
          <EmptyState icon="wifi-off" title={t('upload.loadError')} body={loadError ?? undefined}>
            <Button title={t('common.back')} variant="secondary" block onPress={leave} />
          </EmptyState>
        )}
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.pad}>
        <AppBar title={title} onBack={onBack} backLabel={t('common.back')} />
        <StepDots total={2} current={stepIndex} style={styles.dots} />
        <KText variant="caption" style={styles.stepText}>
          {t('upload.step', { current: stepIndex + 1, total: 2 })} · {step === 'photos' ? t('upload.stepPhotos') : t('upload.stepDetails')}
        </KText>
      </View>

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {banner ? (
          banner.tone === 'ok' ? (
            <TrustStrip icon="check" text={banner.text} style={styles.banner} />
          ) : (
            <Card tone="alert" flat style={styles.banner}>
              <KText variant="bodySm" color="roseInk" accessibilityLiveRegion="polite">{banner.text}</KText>
              {notVerified ? (
                <Button
                  title={t('upload.openVerification')}
                  icon="shield"
                  variant="secondary"
                  block
                  onPress={() => navigate('Verification', { blocked: true })}
                  style={{ marginTop: 10 }}
                />
              ) : null}
            </Card>
          )
        ) : null}

        {step === 'photos' ? <PhotosStep reviewNote={reviewNote} /> : <DetailsStep errors={errors} clearError={clearError} />}
      </ScrollView>

      <StickyCTA>
        <Button
          title={t('common.saveDraft')}
          variant="secondary"
          size="lg"
          loading={busy === 'save'}
          disabled={!!busy && busy !== 'save'}
          onPress={saveDraft}
        />
        {step === 'photos' ? (
          <Button
            title={t('upload.nextDetails')}
            iconRight="chev-r"
            size="lg"
            disabled={!!busy || photos.some((p) => p.uploading)}
            onPress={next}
            style={styles.primary}
          />
        ) : (
          <Button
            title={t('upload.sendForReview')}
            icon="send"
            size="lg"
            loading={busy === 'submit'}
            disabled={!!busy && busy !== 'submit'}
            onPress={submit}
            style={styles.primary}
          />
        )}
      </StickyCTA>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.cream },
  pad: { paddingHorizontal: 16 },
  dots: { marginTop: 4 },
  stepText: { marginTop: 8 },
  scroll: { paddingHorizontal: 16, paddingBottom: 32 },
  banner: { marginTop: 12 },
  primary: { flex: 1 },
});
