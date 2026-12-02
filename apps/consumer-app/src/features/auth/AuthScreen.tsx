import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../../../../shared/src/theme/colors';
import { font } from '../../../../../shared/src/theme/typography';
import { Button, Field, Input, KText, OTPInput, PhoneInput, TrustStrip } from '../../../../../shared/src/ui';
import { formatPhone } from '../../../../../shared/src/utils/format';
import { useAppNavigation } from '../../navigation';
import { t } from '../../i18n';
import { useCatalogStore, useUserStore } from '../../store';
import { errorMessage } from '../orders/orderHelpers';
import { LanguageChips } from './LanguageChips';
import { LoginHero } from './LoginHero';
import { mmss, useCountdown } from './useCountdown';

type Step = 'phone' | 'otp' | 'name';

/**
 * C1 Welcome and login. Phone + OTP (test mode accepts 123456), then a name
 * step for new accounts. Language chips are shown, English only for now.
 */
export const AuthScreen: React.FC = () => {
  const { reset } = useAppNavigation();
  const insets = useSafeAreaInsets();
  const requestOtp = useUserStore((s) => s.requestOtp);
  const verifyOtp = useUserStore((s) => s.verifyOtp);
  const updateMe = useUserStore((s) => s.updateMe);
  const settingsOtpMode = useCatalogStore((s) => s.settings?.otpMode);

  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [mode, setMode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resend = useCountdown();

  const testMode = (mode ?? settingsOtpMode) === 'test';

  const sendOtp = async () => {
    if (!/^\d{10}$/.test(phone)) {
      setError(t('login.invalidPhone'));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await requestOtp(phone);
      setMode(res.mode);
      resend.start(res.resendInSeconds || 30);
      setCode('');
      setStep('otp');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value = code) => {
    if (value.length !== 6) {
      setError(t('login.invalidOtp'));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await verifyOtp(phone, value);
      if (res.needsName) {
        setStep('name');
      } else {
        reset('Home');
      }
    } catch (err) {
      setError(errorMessage(err));
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  const saveName = async () => {
    const clean = name.trim();
    if (clean.length < 2) {
      setError(t('login.invalidName'));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await updateMe({ name: clean, appLanguage: 'en' });
      reset('Home');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const changeNumber = () => {
    setStep('phone');
    setCode('');
    setError(null);
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <LoginHero />

        {step === 'name' ? (
          <View style={styles.block}>
            <KText variant="h1" accessibilityRole="header">{t('login.nameTitle')}</KText>
            <KText variant="caption" style={styles.gap4}>{t('login.nameBody')}</KText>
            <Input
              label={t('login.nameLabel')}
              placeholder={t('login.namePlaceholder')}
              value={name}
              onChangeText={(v) => { setName(v); setError(null); }}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="done"
              onSubmitEditing={saveName}
              error={error}
              autoFocus
              containerStyle={styles.gap16}
            />
            <Button title={t('login.nameSave')} block loading={busy} onPress={saveName} />
          </View>
        ) : (
          <>
            <LanguageChips />

            <View style={styles.block}>
              <PhoneInput
                label={t('login.phoneLabel')}
                placeholder={t('login.phonePlaceholder')}
                value={phone}
                onChangeText={(v) => { setPhone(v.replace(/\D/g, '').slice(-10)); setError(null); }}
                editable={step === 'phone' && !busy}
                error={step === 'phone' ? error : null}
                returnKeyType="send"
                onSubmitEditing={sendOtp}
                accessibilityLabel={t('login.phoneLabel')}
                right={
                  step === 'otp' ? (
                    <Pressable onPress={changeNumber} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('login.changeNumber')} style={styles.change}>
                      <Text style={styles.changeText}>{t('login.change')}</Text>
                    </Pressable>
                  ) : undefined
                }
              />
            </View>

            {step === 'otp' ? (
              <Field
                label={t('login.otpLabel')}
                error={error}
                hint={
                  resend.left > 0
                    ? `${t('login.otpSent', { phone: formatPhone(phone) })} · ${t('login.resendIn', { time: mmss(resend.left) })}`
                    : t('login.otpSent', { phone: formatPhone(phone) })
                }
                style={styles.otpField}
              >
                <OTPInput value={code} onChange={(v) => { setCode(v); setError(null); }} onComplete={verify} error={!!error} autoFocus />
              </Field>
            ) : null}

            {step === 'otp' && resend.left === 0 ? (
              <Button title={t('login.resend')} variant="ghost" size="sm" onPress={sendOtp} disabled={busy} />
            ) : null}
            {step === 'otp' && testMode ? (
              <KText variant="caption" color="amberInk" style={styles.gap4}>{t('login.testModeHint')}</KText>
            ) : null}

            <Button
              title={step === 'phone' ? t('login.sendOtp') : t('login.verify')}
              block
              loading={busy}
              onPress={step === 'phone' ? sendOtp : () => verify()}
              style={styles.gap12}
            />
          </>
        )}

        <TrustStrip title={`${t('raksha.name')}.`} text={t('raksha.login')} style={styles.gap16} />
        <KText variant="caption" center style={styles.gap12}>{t('login.terms')}</KText>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.cream },
  content: { paddingHorizontal: 16, paddingBottom: 24 },
  block: { marginTop: 16 },
  otpField: { marginBottom: 4 },
  change: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  changeText: { ...font('sans', 600), fontSize: 14.5, color: Colors.terracottaDeep },
  gap4: { marginTop: 4 },
  gap12: { marginTop: 12 },
  gap16: { marginTop: 16 },
});
