import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { uploadApi } from '../../../../../shared/src/api';
import { Colors } from '../../../../../shared/src/theme/colors';
import { AppBar, Avatar, Button, Field, Icon, Input, KText, Screen } from '../../../../../shared/src/ui';
import { formatPhone } from '../../../../../shared/src/utils/format';
import { useAppNavigation } from '../../navigation';
import { t } from '../../i18n';
import { useUserStore } from '../../store';
import { errorMessage } from '../explore/components/format';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * C13a Edit profile: change the display name, email and profile photo.
 * The photo is uploaded first (kind `avatar`) and its URL is saved with the
 * profile; the phone number is the login identity and is shown read-only.
 */
export const EditProfileScreen: React.FC = () => {
  const { goBack, canGoBack, switchTab } = useAppNavigation();
  const me = useUserStore((s) => s.me);
  const updateMe = useUserStore((s) => s.updateMe);

  const [name, setName] = useState(me?.name ?? '');
  const [email, setEmail] = useState(me?.email ?? '');
  const [avatarUrl, setAvatarUrl] = useState(me?.avatarUrl ?? '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const back = () => (canGoBack ? goBack() : switchTab('Account'));
  const digits = (me?.phone ?? '').replace(/\D/g, '').slice(-10);

  const pickAvatar = async () => {
    if (uploading || saving) return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError(t('editProfile.photoDenied'));
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (picked.canceled || !picked.assets.length) return;

      const asset = picked.assets[0];
      const mime = (asset.mimeType ?? 'image/jpeg').toLowerCase();
      const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
      setUploading(true);
      setError(null);
      try {
        const uploaded = await uploadApi.file({ uri: asset.uri, name: asset.fileName ?? `avatar.${ext}`, type: mime }, 'avatar');
        setAvatarUrl(uploaded.url);
      } finally {
        setUploading(false);
      }
    } catch (err) {
      setError(errorMessage(err, t('editProfile.photoError')));
    }
  };

  const save = async () => {
    if (saving || uploading) return;
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    let invalid = false;

    if (cleanName.length < 2) {
      setNameError(t('editProfile.nameRequired'));
      invalid = true;
    } else {
      setNameError(null);
    }
    if (cleanEmail && !EMAIL_RE.test(cleanEmail)) {
      setEmailError(t('editProfile.emailInvalid'));
      invalid = true;
    } else {
      setEmailError(null);
    }
    if (invalid) return;

    setSaving(true);
    setError(null);
    try {
      await updateMe({
        name: cleanName,
        email: cleanEmail || undefined,
        avatarUrl: avatarUrl || undefined,
      });
      back();
    } catch (err) {
      setError(errorMessage(err, t('editProfile.saveError')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen header={<AppBar title={t('editProfile.title')} onBack={back} backLabel={t('common.back')} />}>
      <View style={styles.photoBlock}>
        <Pressable
          onPress={pickAvatar}
          disabled={uploading || saving}
          accessibilityRole="button"
          accessibilityLabel={t('editProfile.a11yAvatar')}
          style={styles.avatarPress}
        >
          <Avatar source={avatarUrl || undefined} name={name || me?.phone || ''} size={104} />
          <View style={styles.cameraBadge}>
            <Icon name="camera" size={18} color={Colors.white} />
          </View>
          {uploading ? (
            <View style={styles.uploadOverlay}>
              <ActivityIndicator color={Colors.cream} accessibilityLabel={t('editProfile.changePhoto')} />
            </View>
          ) : null}
        </Pressable>
        <Button
          title={t('editProfile.changePhoto')}
          variant="ghost"
          size="sm"
          loading={uploading}
          disabled={saving}
          onPress={pickAvatar}
        />
        <KText variant="caption" center>{t('editProfile.photoHint')}</KText>
      </View>

      <View style={styles.form}>
        <Input
          label={t('editProfile.nameLabel')}
          placeholder={t('editProfile.namePlaceholder')}
          value={name}
          onChangeText={(v) => { setName(v); setNameError(null); }}
          autoCapitalize="words"
          autoComplete="name"
          returnKeyType="next"
          error={nameError}
          maxLength={80}
        />
        <Input
          label={t('editProfile.emailLabel')}
          placeholder={t('editProfile.emailPlaceholder')}
          hint={t('editProfile.emailHint')}
          value={email}
          onChangeText={(v) => { setEmail(v); setEmailError(null); }}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          returnKeyType="done"
          error={emailError}
          maxLength={120}
        />
        <Field label={t('editProfile.phoneLabel')} hint={t('editProfile.phoneHint')}>
          <KText variant="bodyLg">{digits ? `+91 ${formatPhone(digits)}` : (me?.phone ?? '')}</KText>
        </Field>
      </View>

      {error ? (
        <KText variant="bodySm" color="roseInk" style={styles.error} accessibilityLiveRegion="polite">{error}</KText>
      ) : null}

      <Button
        title={saving ? t('editProfile.saving') : t('editProfile.save')}
        block
        loading={saving}
        disabled={uploading}
        onPress={save}
        style={styles.save}
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  photoBlock: { alignItems: 'center', gap: 6, paddingTop: 8 },
  avatarPress: { marginBottom: 4 },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.terracotta,
    borderWidth: 2,
    borderColor: Colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 52,
    backgroundColor: 'rgba(43,23,16,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: { marginTop: 20, gap: 14 },
  error: { marginTop: 12 },
  save: { marginTop: 20, marginBottom: 8 },
});
