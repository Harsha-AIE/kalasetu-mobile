import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';
import { uploadFile } from '../../../../../../shared/src/utils/api';
import type { PhotoRole } from '../../../../../../shared/src/api';
import { Card, Icon, IconName, KText, PhotoSlot, TrustStrip } from '../../../../../../shared/src/ui';
import { useUploadDraftStore } from '../../../store';
import { t } from '../../../i18n';
import { errorText } from '../../dashboard/useRemote';
import { MIN_LONG_SIDE, pickPhoto, PhotoPickError, photoQuality, type PhotoSource } from './photoPicker';
import { PhotoSourceSheet } from './PhotoSourceSheet';
import { PHOTO_ROLES } from './draft';

const GUIDE: { icon: IconName; text: () => string }[] = [
  { icon: 'sun', text: () => t('upload.guide1') },
  { icon: 'maximize', text: () => t('upload.guide2') },
  { icon: 'camera', text: () => t('upload.guide3') },
];

/** A4: photo guide, four role slots with quality feedback, and tips. */
export const PhotosStep: React.FC<{ reviewNote?: string | null }> = ({ reviewNote }) => {
  const photos = useUploadDraftStore((s) => s.photos);
  const setPhoto = useUploadDraftStore((s) => s.setPhoto);
  const removePhoto = useUploadDraftStore((s) => s.removePhoto);
  const [sheetRole, setSheetRole] = useState<PhotoRole | null>(null);

  const roleLabel = (role: PhotoRole) => PHOTO_ROLES.find((r) => r.role === role)?.label() ?? role;

  const onPick = async (source: PhotoSource) => {
    const role = sheetRole;
    setSheetRole(null);
    if (!role) return;
    try {
      const picked = await pickPhoto(source, { minLongSide: MIN_LONG_SIDE, name: role });
      if (!picked) return;
      setPhoto({ role, uri: picked.uri, width: picked.width, height: picked.height, uploading: true });
      try {
        const res = await uploadFile({ uri: picked.uri, name: picked.name, type: picked.mimeType }, 'artwork');
        // Ignore the result if the artist replaced or removed this photo meanwhile.
        const current = useUploadDraftStore.getState().photos.find((p) => p.role === role);
        if (!current || current.uri !== picked.uri) return;
        setPhoto({
          role,
          uri: picked.uri,
          url: res.url,
          width: res.width ?? picked.width,
          height: res.height ?? picked.height,
        });
      } catch (err) {
        const current = useUploadDraftStore.getState().photos.find((p) => p.role === role);
        if (!current || current.uri !== picked.uri) return;
        setPhoto({ role, uri: '', error: errorText(err) || t('upload.photoFailed') });
      }
    } catch (err) {
      setPhoto({ role, uri: '', error: err instanceof PhotoPickError ? err.message : t('upload.photoFailed') });
    }
  };

  return (
    <View>
      <KText variant="display" style={styles.heading} accessibilityRole="header">{t('upload.photosHeading')}</KText>

      {reviewNote ? <TrustStrip icon="message" text={reviewNote} style={styles.gap} /> : null}

      <View style={styles.guide}>
        <KText variant="h3">{t('upload.guide')}</KText>
        {GUIDE.map((g) => (
          <View key={g.icon} style={styles.guideLine}>
            <Icon name={g.icon} size={20} color={Colors.forest} />
            <Text style={styles.guideText}>{g.text()}</Text>
          </View>
        ))}
        <KText variant="caption" style={{ marginTop: 6 }}>{t('upload.photoRules', { px: MIN_LONG_SIDE })}</KText>
      </View>

      <View style={styles.grid}>
        {PHOTO_ROLES.map(({ role }) => {
          const p = photos.find((x) => x.role === role);
          const filled = p && p.uri && !p.error ? p : undefined;
          const quality = filled && !filled.uploading ? photoQuality(filled.width, filled.height) : null;
          const label = roleLabel(role);
          return (
            <View key={role} style={styles.cell}>
              <PhotoSlot
                label={quality ? `${label} · ${quality}` : label}
                source={filled?.uri}
                error={p?.error}
                height={156}
                onPress={() => setSheetRole(role)}
                onRemove={filled && !filled.uploading ? () => removePhoto(role) : undefined}
              />
              {filled?.uploading ? (
                <View style={styles.uploading} accessibilityLabel={t('upload.uploadingPhoto')} accessibilityLiveRegion="polite">
                  <ActivityIndicator color={Colors.white} />
                  <Text style={styles.uploadingText}>{t('upload.uploadingPhoto')}</Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      <TrustStrip icon="shield" text={t('upload.signatureNote')} style={styles.gap} />

      <Card flat style={styles.gap}>
        <KText variant="h3">{t('upload.tipsTitle')}</KText>
        <KText variant="bodySm" color="muted" style={{ marginTop: 4 }}>{t('upload.makingOfTip')}</KText>
      </Card>

      <PhotoSourceSheet
        visible={!!sheetRole}
        title={sheetRole ? t('upload.photoSheetTitle', { role: roleLabel(sheetRole).replace(/^\d\s/, '').replace(/ · .*$/, '') }) : ''}
        hint={t('upload.photoRules', { px: MIN_LONG_SIDE })}
        onPick={onPick}
        onClose={() => setSheetRole(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  heading: { fontSize: 25, lineHeight: 30, marginTop: 6 },
  gap: { marginTop: 14 },
  guide: { marginTop: 14, backgroundColor: Colors.creamDeep, borderRadius: Radius.lg, padding: 14, gap: 8 },
  guideLine: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 28 },
  guideText: { ...font('sans', 500), fontSize: 15, lineHeight: 20, color: Colors.ink, flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  cell: { flexBasis: '47%', flexGrow: 1 },
  uploading: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: Radius.md,
    backgroundColor: 'rgba(43,23,16,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  uploadingText: { ...font('sans', 600), fontSize: 13, color: Colors.white },
});
