import React, { useState } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, ScrollView } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { useUserStore } from '../../store';
import { useAppNavigation } from '../../navigation';

export const AuthScreen: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>('login');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const login = useUserStore(state => state.login);
  const register = useUserStore(state => state.register);
  const { reset } = useAppNavigation();

  const handleAuth = async () => {
    if (activeTab === 'signup' && !name.trim()) {
      setError('Please enter your full name.');
      return;
    }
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
    if (activeTab === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      if (activeTab === 'signup') {
        await register(phone, password, name);
      } else {
        await login(phone, password);
      }
      setLoading(false);
      reset('Home');
    } catch (err: any) {
      setLoading(false);
      setError(err.message || 'Authentication failed. Check backend server connection.');
    }
  };


  return (
    <ScrollView contentContainerStyle={styles.scrollContainer} style={styles.container}>
      <View style={styles.logoContainer}>
        {/* Decorative brush pen stroke icon */}
        <View style={styles.brushIcon}>
          <Text style={styles.brushText}>🎨</Text>
        </View>
        <Text style={styles.logoTitle}>KalaSetu</Text>
        <Text style={styles.logoSubtitle}>THE BRIDGE OF ART</Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabContainer}>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'login' && styles.activeTab]}
          onPress={() => { setActiveTab('login'); setError(''); }}
        >
          <Text style={[styles.tabText, activeTab === 'login' && styles.activeTabText]}>Login</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'signup' && styles.activeTab]}
          onPress={() => { setActiveTab('signup'); setError(''); }}
        >
          <Text style={[styles.tabText, activeTab === 'signup' && styles.activeTabText]}>Sign Up</Text>
        </TouchableOpacity>
      </View>

      {/* Form Card */}
      <View style={styles.formCard}>
        {activeTab === 'signup' && (
          <Input
            label="FULL NAME"
            placeholder="Enter your full name"
            value={name}
            onChangeText={setName}
          />
        )}

        <Input
          label="PHONE NUMBER"
          placeholder="Enter mobile number"
          keyboardType="phone-pad"
          maxLength={10}
          value={phone}
          onChangeText={(val) => {
            setPhone(val.replace(/[^0-9]/g, ''));
            setError('');
          }}
        />

        <Input
          label="PASSWORD"
          placeholder={activeTab === 'signup' ? "Create a password (min 6 chars)" : "Enter password"}
          secureTextEntry
          value={password}
          onChangeText={(val) => {
            setPassword(val);
            setError('');
          }}
        />

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {activeTab === 'login' && (
          <TouchableOpacity style={styles.forgotButton}>
            <Text style={styles.forgotText}>Forgot Password?</Text>
          </TouchableOpacity>
        )}

        <Button
          title={loading ? "Connecting..." : (activeTab === 'signup' ? "Create Account" : "Sign In")}
          onPress={handleAuth}
          loading={loading}
          style={styles.submitBtn}
        />
      </View>

      {/* Social Login Separator */}
      <View style={styles.separatorContainer}>
        <View style={styles.line} />
        <Text style={styles.separatorText}>OR CONNECT WITH</Text>
        <View style={styles.line} />
      </View>

      {/* Social Buttons */}
      <View style={styles.socialContainer}>
        <TouchableOpacity style={styles.socialBtn} activeOpacity={0.8}>
          <Text style={styles.socialIcon}>🌐</Text>
          <Text style={styles.socialBtnText}>Google</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.socialBtn} activeOpacity={0.8}>
          <Text style={styles.socialIcon}>👤</Text>
          <Text style={styles.socialBtnText}>Facebook</Text>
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
    flexDirection: 'row',
    backgroundColor: Colors.border,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderRadius: Spacing.borderRadiusSm * 1.5,
  },
  activeTab: {
    backgroundColor: Colors.white,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  activeTabText: {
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
  separatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Spacing.xxl,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  separatorText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    fontWeight: Typography.weights.bold,
    color: Colors.textMuted,
    marginHorizontal: Spacing.md,
    letterSpacing: 1,
  },
  socialContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  socialBtn: {
    flex: 0.48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusMd,
    paddingVertical: Spacing.md,
  },
  socialIcon: {
    fontSize: Typography.sizes.h3,
    marginRight: Spacing.sm,
  },
  socialBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  }
});
