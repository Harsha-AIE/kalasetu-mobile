import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { useArtistAuthStore } from '../../store';
import { useAppNavigation } from '../../navigation';

export const AuthScreen: React.FC = () => {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  
  const login = useArtistAuthStore((state: any) => state.login);
  const { reset } = useAppNavigation();

  const handleAuth = () => {
    if (!phone) {
      setError('Please enter your mobile number.');
      return;
    }
    if (phone.length < 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setError('');
    login(phone);
    reset('Dashboard');
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer} style={styles.container}>
      <View style={styles.logoContainer}>
        <View style={styles.brushIcon}>
          <Text style={styles.brushText}>🎨</Text>
        </View>
        <Text style={styles.logoTitle}>KalaSetu</Text>
        <Text style={styles.logoSubtitle}>ARTIST WORKSPACE</Text>
      </View>

      <View style={styles.tabContainer}>
        <View style={styles.activeTab}>
          <Text style={styles.activeTabText}>Artist Sign In</Text>
        </View>
      </View>

      <View style={styles.formCard}>
        <Input
          label="PHONE NUMBER"
          placeholder="Enter mobile number"
          keyboardType="phone-pad"
          maxLength={10}
          value={phone}
          onChangeText={(val: string) => {
            setPhone(val.replace(/[^0-9]/g, ''));
            setError('');
          }}
        />

        <Input
          label="PASSWORD"
          placeholder="Enter password"
          secureTextEntry
          value={password}
          onChangeText={(val: string) => {
            setPassword(val);
            setError('');
          }}
        />

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <TouchableOpacity style={styles.forgotButton}>
          <Text style={styles.forgotText}>Forgot Password?</Text>
        </TouchableOpacity>

        <Button
          title="Continue"
          onPress={handleAuth}
          style={styles.submitBtn}
        />
      </View>

      <View style={styles.supportNote}>
        <Text style={styles.supportNoteText}>
          Need help registering as an authenticated artisan? 
        </Text>
        <TouchableOpacity>
          <Text style={styles.supportLinkText}> Contact KalaSetu Support</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContainer: {
    padding: Spacing.xl,
    justifyContent: 'center',
    minHeight: '100%',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: Spacing.xxl,
    marginTop: Spacing.lg,
  },
  brushIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  brushText: {
    fontSize: 32,
  },
  logoTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.logo,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  logoSubtitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    fontWeight: Typography.weights.semibold,
    color: Colors.textMuted,
    letterSpacing: 2,
    marginTop: Spacing.xs,
  },
  tabContainer: {
    backgroundColor: Colors.border,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  activeTab: {
    backgroundColor: Colors.white,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderRadius: Spacing.borderRadiusSm * 1.5,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  activeTabText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  formCard: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 3,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  forgotButton: {
    alignSelf: 'flex-end',
    marginBottom: Spacing.lg,
  },
  forgotText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    textDecorationLine: 'underline',
  },
  submitBtn: {
    marginTop: Spacing.xs,
  },
  errorText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.danger,
    marginBottom: Spacing.sm,
  },
  supportNote: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: Spacing.xxl,
  },
  supportNoteText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
  },
  supportLinkText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  }
});
