import React, { useEffect, useRef, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { font } from '../../../../../shared/src/theme/typography';
import { formatPhone } from '../../../../../shared/src/utils/format';
import { toImageSource } from '../../../../../shared/src/utils/images';
import type { AppLanguage } from '../../../../../shared/src/api';
import {
  Button,
  Field,
  Icon,
  Input,
  KText,
  OTPInput,
  PhoneInput,
  Screen,
  StepLine,
  TrustStrip,
} from '../../../../../shared/src/ui';
import { useAppNavigation } from '../../navigation';
import { useArtistAuthStore } from '../../store';
import { t } from '../../i18n';
import { errorText } from '../dashboard/useRemote';
import { LanguageTiles } from './LanguageTiles';

type Stage = 'phone' | 'otp' | 'name';

const OTP_LENGTH = 6;

/** A1 Login: language tiles (visual), phone, OTP, then a name step for new artists. */
export const AuthScreen: React.FC = () => {
  const { reset } = useAppNavigation();
  const requestOtp = useArtistAuthStore((s) => s.requestOtp);
  const verifyOtp = useArtistAuthStore((s) => s.verifyOtp);
  const updateMe = useArtistAuthStore((s) => s.updateMe);

  const [stage, setStage] = useState<Stage>('phone');
  const [language, setLanguage] = useState<AppLanguage>('en');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [testMode, setTestMode] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const verifying = useRef(false);

  // Resend countdown.
  useEffect(() => {
    if (resendIn <= 0) return;
    const id = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendIn]);

  // Login always lands on Dashboard; the navigation guard sends unverified artists to Verification.
  const finish = () => reset('Dashboard');

  const sendOtp = async (isResend = false) => {
    if (phone.length !== 10) {
      setError(t('login.invalidPhone'));
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await requestOtp(phone);
      setTestMode(res.mode === 'test');
      setResendIn(res.resendInSeconds || 30);
      setOtp('');
      setStage('otp');
      if (isResend) setNotice(t('login.otpResent'));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const submitOtp = async (code = otp) => {
    if (code.length !== OTP_LENGTH) {
      setError(t('login.invalidOtp'));
      return;
    }
    if (verifying.current) return;
    verifying.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await verifyOtp(phone, code);
      if (res.needsName) {
        setStage('name');
      } else {
        finish();
      }
    } catch (err) {
      setError(errorText(err));
      setOtp('');
    } finally {
      verifying.current = false;
      setBusy(false);
    }
  };

  const saveName = async () => {
    const clean = name.trim();
    if (!clean) {
      setError(t('login.nameRequired'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await updateMe({ name: clean });
      finish();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const stepIndex = stage === 'name' ? 3 : stage === 'otp' ? 2 : phone.length > 0 ? 1 : 0;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen contentStyle={styles.content}>
        <View style={styles.brand}>
          <Image source={toImageSource('mock:logo')} style={styles.logo} resizeMode="contain" accessibilityLabel="KalaSetu" />
          <Text style={styles.eyebrow}>{t('login.eyebrow')}</Text>
        </View>

        <StepLine
          steps={[t('login.stepLanguage'), t('login.stepPhone'), t('login.stepOtp')]}
          current={stepIndex}
          style={styles.steps}
        />

        {stage === 'phone' ? (
          <>
            <KText variant="display" style={styles.title} accessibilityRole="header">{t('login.title')}</KText>
            <KText variant="bodySm" color="muted" style={{ fontSize: 15 }}>{t('login.chooseLanguage')}</KText>
            <View style={styles.block}>
              <LanguageTiles value={language} onChange={setLanguage} />
              {language !== 'en' ? (
                <View style={styles.langNote}>
                  <Icon name="globe" size={18} color={Colors.skyInk} />
                  <Text style={styles.langNoteText}>{t('login.languageNote')}</Text>
                </View>
              ) : null}
            </View>

            <PhoneInput
              label={t('login.phoneLabel')}
              value={phone}
              onChangeText={(v) => {
                setPhone(v.replace(/\D/g, '').slice(0, 10));
                if (error) setError(null);
              }}
              error={error}
              placeholder="98765 43210"
              returnKeyType="done"
              onSubmitEditing={() => sendOtp()}
              containerStyle={styles.phoneField}
              style={styles.phoneText}
            />
            <Button
              title={t('login.sendOtp')}
              size="lg"
              block
              loading={busy}
              disabled={phone.length !== 10}
              onPress={() => sendOtp()}
              iconRight="chev-r"
            />
          </>
        ) : null}

        {stage === 'otp' ? (
          <>
            <KText variant="display" style={styles.title} accessibilityRole="header">{t('login.otpTitle')}</KText>
            <View style={styles.sentRow}>
              <KText variant="body" style={{ flex: 1 }}>{t('login.otpSent', { phone: formatPhone(phone) })}</KText>
              <Pressable
                onPress={() => {
                  setStage('phone');
                  setOtp('');
                  setError(null);
                  setNotice(null);
                }}
                accessibilityRole="button"
                style={styles.linkBtn}
              >
                <Text style={styles.link}>{t('login.changeNumber')}</Text>
              </Pressable>
            </View>

            <Field label={t('login.otpLabel')} error={error} style={styles.block}>
              <OTPInput
                value={otp}
                big
                autoFocus
                error={!!error}
                length={OTP_LENGTH}
                onChange={(v) => {
                  setOtp(v);
                  if (error) setError(null);
                }}
                onComplete={(v) => submitOtp(v)}
              />
            </Field>

            {testMode ? <TrustStrip icon="key" text={t('login.testModeHint')} style={styles.gapBelow} /> : null}
            {notice ? <KText variant="caption" style={styles.gapBelow}>{notice}</KText> : null}

            <Button
              title={t('login.continue')}
              size="lg"
              block
              loading={busy}
              disabled={otp.length !== OTP_LENGTH}
              onPress={() => submitOtp()}
            />
            <View style={styles.resendRow}>
              {resendIn > 0 ? (
                <KText variant="caption">{t('login.resendIn', { seconds: resendIn })}</KText>
              ) : (
                <Button title={t('login.resend')} variant="ghost" icon="refresh" onPress={() => sendOtp(true)} disabled={busy} />
              )}
            </View>
          </>
        ) : null}

        {stage === 'name' ? (
          <>
            <KText variant="display" style={styles.title} accessibilityRole="header">{t('login.nameTitle')}</KText>
            <KText variant="body" color="muted">{t('login.nameBody')}</KText>
            <Input
              label={t('login.nameLabel')}
              value={name}
              onChangeText={(v) => {
                setName(v);
                if (error) setError(null);
              }}
              error={error}
              placeholder={t('login.namePlaceholder')}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={saveName}
              containerStyle={styles.block}
              style={styles.phoneText}
            />
            <Button title={t('login.saveName')} size="lg" block loading={busy} onPress={saveName} />
          </>
        ) : null}

        <View style={styles.privacy}>
          <Icon name="lock" size={16} color={Colors.muted} />
          <KText variant="caption" center>{t('login.privacy')}</KText>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  content: { paddingTop: 8, paddingBottom: 32 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60 },
  logo: { width: 68, height: 40, borderRadius: 8 },
  eyebrow: { ...font('sans', 600), fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase', color: Colors.terracottaDeep },
  steps: { marginTop: 8 },
  title: { fontSize: 26, marginTop: 20, marginBottom: 4 },
  block: { marginTop: 12 },
  langNote: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    marginTop: 10,
    padding: 10,
    borderRadius: Radius.md,
    backgroundColor: Colors.skyTint,
  },
  langNoteText: { ...font('sans', 500), fontSize: 14, lineHeight: 19, color: Colors.skyInk, flex: 1 },
  phoneField: { marginTop: 20 },
  phoneText: { fontSize: 19, minHeight: 52 },
  sentRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  linkBtn: { minHeight: 48, justifyContent: 'center' },
  link: { ...font('sans', 600), fontSize: 15, color: Colors.terracottaDeep, textDecorationLine: 'underline' },
  gapBelow: { marginBottom: 12 },
  resendRow: { alignItems: 'center', minHeight: 48, justifyContent: 'center', marginTop: 8 },
  privacy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 24 },
});
