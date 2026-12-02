/**
 * Edit profile (A2): name, profile photo, bio, style, languages, practising
 * since, awards and an optional GSTIN. The phone number is never edited here.
 */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { uploadFile } from '../../../../../shared/src/utils/api';
import {
  AppBar,
  Avatar,
  Button,
  Icon,
  Input,
  KText,
  Screen,
  StickyCTA,
} from '../../../../../shared/src/ui';
import { useAppNavigation } from '../../navigation';
import { useArtistAuthStore } from '../../store';
import { t } from '../../i18n';
import { Notice, errorMessage } from '../orders/kit';
import { pickPhoto, PhotoPickError, type PhotoSource } from '../portfolio/upload/photoPicker';
import { PhotoSourceSheet } from '../portfolio/upload/PhotoSourceSheet';

export const EditProfileScreen: React.FC = () => {
  const { goBack } = useAppNavigation();
  const me = useArtistAuthStore((s) => s.me);
  const updateMe = useArtistAuthStore((s) => s.updateMe);
  const profile = me?.artistProfile;

  const [name, setName] = useState(me?.name ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(me?.avatarUrl ?? null);
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [style, setStyle] = useState(profile?.artFormStyle ?? '');
  const [languages, setLanguages] = useState((profile?.languages ?? []).join(', '));
  const [since, setSince] = useState(profile?.practisingSince ? String(profile.practisingSince) : '');
  const [awards, setAwards] = useState((profile?.awards ?? []).join(', '));
  const [gstin, setGstin] = useState(profile?.gstin ?? '');

  const [sourceSheet, setSourceSheet] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; gstin?: string; since?: string }>({});

  const pickAvatar = async (source: PhotoSource) => {
    setSourceSheet(false);
    try {
      const photo = await pickPhoto(source, { minLongSide: 0, name: 'avatar' });
      if (!photo) return;
      setUploading(true);
      setError(null);
      const uploaded = await uploadFile({ uri: photo.uri, name: photo.name, type: photo.mimeType }, 'avatar');
      setAvatarUrl(uploaded.url);
    } catch (err) {
      setError(err instanceof PhotoPickError ? err.message : errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    const cleanName = name.trim();
    const cleanGstin = gstin.trim().toUpperCase();
    const year = since.trim() ? Number(since) : null;
    const next: { name?: string; gstin?: string; since?: string } = {};
    if (!cleanName) next.name = t('profile.errName');
    if (cleanGstin && cleanGstin.length !== 15) next.gstin = t('profile.errGstin');
    if (year !== null && (!Number.isInteger(year) || year < 1940 || year > new Date().getFullYear())) next.since = t('profile.errYear');
    setFieldErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    setError(null);
    try {
      await updateMe({
        name: cleanName,
        avatarUrl: avatarUrl ?? undefined,
        artistProfile: {
          bio: bio.trim(),
          artFormStyle: style.trim() || undefined,
          languages: languages.split(',').map((s) => s.trim()).filter(Boolean),
          practisingSince: year ?? undefined,
          awards: awards.split(',').map((s) => s.trim()).filter(Boolean),
          gstin: cleanGstin || undefined,
        },
      });
      goBack();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      header={<AppBar title={t('profile.edit')} onBack={goBack} backLabel={t('common.back')} />}
      contentStyle={{ gap: 14, paddingBottom: 24 }}
      footer={
        <StickyCTA>
          {error ? <Notice tone="bad" text={error} /> : null}
          <Button title={t('profile.saveProfile')} size="lg" block loading={saving} onPress={save} />
        </StickyCTA>
      }
    >
      <View style={styles.avatarRow}>
        <Pressable onPress={() => setSourceSheet(true)} accessibilityRole="button" accessibilityLabel={t('profile.changeAvatar')}>
          <View style={styles.avatarWrap}>
            <Avatar source={avatarUrl} name={clean(name) || 'K'} size={76} />
            {uploading ? (
              <View style={styles.avatarOverlay}>
                <ActivityIndicator color={Colors.white} />
              </View>
            ) : (
              <View style={styles.avatarEdit}>
                <Icon name="camera" size={18} color={Colors.white} />
              </View>
            )}
          </View>
        </Pressable>
        <KText variant="caption" color="muted">{t('profile.avatarHint')}</KText>
      </View>

      <Input label={t('profile.name')} value={name} onChangeText={(v) => { setName(v); setFieldErrors((e) => ({ ...e, name: undefined })); }} autoCapitalize="words" error={fieldErrors.name} />
      <Input label={t('profile.bio')} value={bio} onChangeText={setBio} multiline maxLength={400} placeholder={t('profile.bioPlaceholder')} />
      <Input label={t('profile.artFormStyle')} value={style} onChangeText={setStyle} maxLength={60} />
      <Input label={t('profile.languages')} value={languages} onChangeText={setLanguages} hint={t('profile.languagesHint')} />
      <Input
        label={t('profile.practisingSince')}
        value={since}
        onChangeText={(v) => { setSince(v.replace(/\D/g, '').slice(0, 4)); setFieldErrors((e) => ({ ...e, since: undefined })); }}
        keyboardType="number-pad"
        maxLength={4}
        error={fieldErrors.since}
      />
      <Input label={t('profile.awards')} value={awards} onChangeText={setAwards} multiline hint={t('profile.awardsHint')} />
      <Input
        label={t('profile.gstin')}
        value={gstin}
        onChangeText={(v) => { setGstin(v.toUpperCase()); setFieldErrors((e) => ({ ...e, gstin: undefined })); }}
        autoCapitalize="characters"
        maxLength={15}
        error={fieldErrors.gstin}
      />

      <PhotoSourceSheet
        visible={sourceSheet}
        title={t('profile.changeAvatar')}
        hint={t('profile.avatarHint')}
        onPick={pickAvatar}
        onClose={() => setSourceSheet(false)}
      />
    </Screen>
  );
};

const clean = (s: string) => s.trim();

const styles = StyleSheet.create({
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarWrap: { width: 76, height: 76 },
  avatarOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 38 },
  avatarEdit: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.terracotta,
    borderWidth: 2,
    borderColor: Colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
