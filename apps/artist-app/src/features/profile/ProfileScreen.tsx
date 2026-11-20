/**
 * A13 Profile and payout details. Public bio, art form, languages and years
 * of practice (view and edit), masked bank / UPI details, the app language
 * (English only for now), the Kala Katha builder, and log out.
 */
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import {
  AppBar,
  Avatar,
  Badge,
  Button,
  Card,
  Icon,
  IconButton,
  Input,
  KText,
  MoneyChip,
  RowLink,
  Screen,
} from '../../../../../shared/src/ui';
import { artistApi, type PayoutMethod } from '../../../../../shared/src/api';
import { useAppNavigation } from '../../navigation';
import { isMeVerified, useArtistAuthStore } from '../../store';
import { t } from '../../i18n';
import { Notice, confirmAsk, errorMessage, useRemote } from '../orders/kit';
import { PayoutMethodSheet } from './PayoutMethodSheet';

const place = (p?: { village?: string | null; district?: string | null; state?: string | null } | null) =>
  [p?.village?.replace(/ village$/i, ''), p?.district, p?.state].filter(Boolean).join(', ');

export const ProfileScreen: React.FC = () => {
  const { navigate, reset, canGoBack, goBack } = useAppNavigation();
  const me = useArtistAuthStore((s) => s.me);
  const updateMe = useArtistAuthStore((s) => s.updateMe);
  const refreshMe = useArtistAuthStore((s) => s.refreshMe);
  const logout = useArtistAuthStore((s) => s.logout);
  const profile = me?.artistProfile;
  const verified = isMeVerified(me);

  const methodsRemote = useRemote(() => artistApi.payoutMethods(), []);
  const story = useRemote(() => artistApi.story(), []);

  const [editing, setEditing] = useState(false);
  const [bio, setBio] = useState('');
  const [style, setStyle] = useState('');
  const [languages, setLanguages] = useState('');
  const [since, setSince] = useState('');
  const [yearError, setYearError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const startEdit = () => {
    setBio(profile?.bio ?? '');
    setStyle(profile?.artFormStyle ?? '');
    setLanguages((profile?.languages ?? []).join(', '));
    setSince(profile?.practisingSince ? String(profile.practisingSince) : '');
    setYearError(null);
    setNotice(null);
    setEditing(true);
  };

  const save = async () => {
    const year = since.trim() ? Number(since) : null;
    if (year !== null && (!Number.isInteger(year) || year < 1940 || year > new Date().getFullYear())) {
      setYearError(t('profile.errYear'));
      return;
    }
    setSaving(true);
    try {
      await updateMe({
        artistProfile: {
          bio: bio.trim(),
          artFormStyle: style.trim() || undefined,
          languages: languages.split(',').map((s) => s.trim()).filter(Boolean),
          practisingSince: year ?? undefined,
        },
      });
      setEditing(false);
      setNotice({ tone: 'good', text: t('profile.saved') });
    } catch (err) {
      setNotice({ tone: 'bad', text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const methods: PayoutMethod[] = methodsRemote.data ?? profile?.payoutMethods ?? [];

  const manageMethod = (m: PayoutMethod) => {
    if (m.isDefault) return;
    const run = async (fn: () => Promise<PayoutMethod[]>) => {
      try {
        methodsRemote.setData(await fn());
        // Keep the session profile in step: Verification reads payoutMethods from it.
        refreshMe();
      } catch (err) {
        setNotice({ tone: 'bad', text: errorMessage(err) });
      }
    };
    Alert.alert(m.label, undefined, [
      { text: t('profile.makeDefault'), onPress: () => run(() => artistApi.setDefaultPayoutMethod(m.id)) },
      {
        text: t('profile.remove'),
        style: 'destructive',
        onPress: () =>
          Alert.alert(t('profile.removeConfirm', { label: m.label }), undefined, [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('profile.remove'), style: 'destructive', onPress: () => run(() => artistApi.deletePayoutMethod(m.id)) },
          ]),
      },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const confirmLogout = async () => {
    if (!(await confirmAsk(t('profile.logoutConfirm'), t('profile.logoutBody'), t('profile.logout'), true))) return;
    logout();
    reset('Login');
  };

  const sinceYear = profile?.practisingSince;
  const artForm = [profile?.artForm, profile?.artFormStyle].filter(Boolean).join(', ');

  return (
    <Screen
      header={
        <AppBar
          large
          title={t('profile.title')}
          onBack={canGoBack ? goBack : undefined}
          backLabel={t('common.back')}
          right={
            editing ? (
              <IconButton icon="x" label={t('common.cancel')} size={48} onPress={() => setEditing(false)} />
            ) : (
              <IconButton icon="edit" label={t('profile.edit')} size={48} onPress={startEdit} />
            )
          }
        />
      }
      contentStyle={{ gap: 14 }}
    >
      <Card flat>
        <View style={styles.idRow}>
          <Avatar source={me?.avatarUrl} name={me?.name ?? ''} size={68} verified={verified} />
          <View style={{ flex: 1, gap: 4 }}>
            <KText variant="h2" style={{ fontSize: 21, lineHeight: 26 }}>
              {me?.name ?? ''}
            </KText>
            {place(profile) ? <KText variant="caption">{place(profile)}</KText> : null}
            {verified ? (
              <Badge tone="verified" icon="shield" label={t('common.verified')} small />
            ) : (
              <Badge tone="pending" icon="clock" label={t('profile.verificationPending')} small />
            )}
          </View>
        </View>
      </Card>

      {notice ? <Notice tone={notice.tone} text={notice.text} /> : null}

      {editing ? (
        <View>
          <Input label={t('profile.bio')} value={bio} onChangeText={setBio} multiline maxLength={400} placeholder={t('profile.bioPlaceholder')} />
          <Input label={t('profile.artFormStyle')} value={style} onChangeText={setStyle} maxLength={60} />
          <Input label={t('profile.languages')} value={languages} onChangeText={setLanguages} hint={t('profile.languagesHint')} />
          <Input
            label={t('profile.practisingSince')}
            value={since}
            onChangeText={(v) => {
              setSince(v.replace(/\D/g, '').slice(0, 4));
              setYearError(null);
            }}
            keyboardType="number-pad"
            maxLength={4}
            error={yearError}
          />
          <Button title={t('profile.saveProfile')} size="lg" block loading={saving} onPress={save} />
        </View>
      ) : (
        <View>
          <KText variant="label">{t('profile.bio')}</KText>
          <KText variant="bodyLg" style={{ marginTop: 4, marginBottom: 6 }}>
            {profile?.bio || t('profile.notSet')}
          </KText>
          <InfoRow label={t('profile.artForm')} value={artForm || t('profile.notSet')} />
          <InfoRow label={t('profile.languages')} value={profile?.languages?.length ? profile.languages.join(', ') : t('profile.notSet')} />
          <InfoRow label={t('profile.practising')} value={sinceYear ? t('profile.since', { year: sinceYear }) : t('profile.notSet')} />
        </View>
      )}

      <KText variant="h2" accessibilityRole="header" style={{ marginTop: 6 }}>
        {t('profile.payoutDetails')}
      </KText>
      <View style={{ gap: 10 }}>
        {methods.map((m) => (
          <RowLink
            key={m.id}
            icon={m.type === 'bank' ? 'bank' : 'wallet'}
            title={m.type === 'bank' ? t('profile.bank') : t('profile.upi')}
            subtitle={m.isDefault ? `${m.label} · ${t('profile.defaultChip')}` : m.label}
            onPress={m.isDefault ? undefined : () => manageMethod(m)}
            style={styles.method}
            right={
              m.verified ? (
                <MoneyChip state="paid" icon="check" label={t('profile.verifiedChip')} />
              ) : (
                <MoneyChip state="requested" icon="clock" label={t('profile.reviewChip')} />
              )
            }
          />
        ))}
        <Button title={t('profile.addPayout')} icon="plus" variant="secondary" block onPress={() => setSheet(true)} />
      </View>

      <View style={{ gap: 6, marginTop: 6 }}>
        <KText variant="label">{t('profile.appLanguage')}</KText>
        <View style={styles.language} accessible accessibilityLabel={`${t('profile.appLanguage')}: ${t('profile.english')}`}>
          <Icon name="globe" size={20} color={Colors.maroon} />
          <KText variant="bodyLg" color="ink" style={{ flex: 1 }}>
            {t('profile.english')}
          </KText>
          <Icon name="check" size={20} color={Colors.forest} />
        </View>
        <KText variant="caption">{t('profile.languageNote')}</KText>
      </View>

      <Card flat padding={0}>
        <RowLink
          icon="book"
          title={t('profile.editStory')}
          subtitle={story.data ? t('profile.storySub', { percent: story.data.progressPercent }) : undefined}
          onPress={() => navigate('StoryBuilder')}
        />
        <RowLink icon="star" title={t('profile.reviews')} onPress={() => navigate('RateReview')} />
        <RowLink icon="receipt" title={t('profile.payouts')} onPress={() => navigate('PayoutHistory')} />
        <RowLink icon="shield" title={t('profile.verification')} onPress={() => navigate('Verification')} />
        <RowLink icon="help" title={t('profile.help')} onPress={() => navigate('HelpSupport')} last />
      </Card>

      <Button title={t('profile.logout')} icon="logout" variant="ghost" block onPress={confirmLogout} />

      <PayoutMethodSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        onSaved={(list) => {
          methodsRemote.setData(list);
          setSheet(false);
          setNotice({ tone: 'good', text: t('profile.payoutSaved') });
          refreshMe();
        }}
      />
    </Screen>
  );
};

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={styles.info}>
    <KText variant="body" color="muted">
      {label}
    </KText>
    <KText variant="body" weight={700} color="ink" style={{ flexShrink: 1, textAlign: 'right' }}>
      {value}
    </KText>
  </View>
);

const styles = StyleSheet.create({
  idRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  info: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 44,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Colors.line,
  },
  method: { borderWidth: 1.5, borderColor: Colors.line, borderRadius: Radius.md, backgroundColor: Colors.paper },
  language: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: Colors.inputBorder,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
  },
});
