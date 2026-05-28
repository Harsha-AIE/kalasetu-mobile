import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, SafeAreaView } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { useSupportStore } from '../../store';
import { useAppNavigation } from '../../navigation';

export const HelpSupportScreen: React.FC = () => {
  const { goBack, navigate } = useAppNavigation();
  const addTicket = useSupportStore((state: any) => state.addTicket);

  const [issueType, setIssueType] = useState('Payment Issue');
  const [description, setDescription] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const issueCategories = [
    'Payment Issue',
    'Order Collection Delay',
    'Artwork Listing Issue',
    'Account Credentials Reset',
    'Others'
  ];

  const handleSubmit = () => {
    if (!description) {
      setError('Please describe your issue in detail.');
      return;
    }

    setError('');
    setLoading(true);

    setTimeout(() => {
      addTicket(issueType, description);
      setLoading(false);
      Alert.alert(
        'Ticket Created', 
        'Our KalaSetu Artisan Relations support team has received your query. We usually respond within 24 hours.',
        [
          { text: 'Okay', onPress: () => navigate('Dashboard') }
        ]
      );
    }, 1200);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <SafeAreaView style={styles.safeHeader}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={goBack} activeOpacity={0.8}>
            <Text style={styles.headerIcon}>◀</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Help & Support</Text>
          <View style={styles.headerEmpty} />
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.formCard}>
          {/* Issue Type Select */}
          <Text style={styles.label}>SELECT ISSUE TYPE</Text>
          <TouchableOpacity 
            style={styles.dropdownBtn}
            onPress={() => setShowDropdown(!showDropdown)}
            activeOpacity={0.8}
          >
            <Text style={styles.dropdownBtnText}>{issueType}</Text>
            <Text style={styles.arrowIcon}>{showDropdown ? '▲' : '▼'}</Text>
          </TouchableOpacity>

          {showDropdown && (
            <View style={styles.dropdownList}>
              {issueCategories.map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={styles.dropdownItem}
                  onPress={() => {
                    setIssueType(cat);
                    setShowDropdown(false);
                  }}
                >
                  <Text style={[styles.dropdownItemText, issueType === cat && styles.dropdownActiveItem]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Description Text Box */}
          <View style={styles.descWrapper}>
            <Input
              label="DESCRIPTION"
              placeholder="Describe the issue in detail. Our team usually responds within 24 hours."
              multiline
              numberOfLines={6}
              style={styles.textArea}
              value={description}
              onChangeText={(val: string) => { setDescription(val); setError(''); }}
              error={error}
            />
          </View>

          {/* Attachment Box */}
          <Text style={styles.label}>ATTACH EVIDENCE</Text>
          <TouchableOpacity style={styles.attachBtn} activeOpacity={0.85}>
            <Text style={styles.attachIcon}>📸</Text>
            <Text style={styles.attachTitle}>Upload Images</Text>
            <Text style={styles.attachSubtitle}>PNG, JPG up to 5MB</Text>
          </TouchableOpacity>

          <Button
            title={loading ? 'Submitting...' : 'Submit Request'}
            onPress={handleSubmit}
            loading={loading}
            style={styles.submitBtn}
          />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  safeHeader: {
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderColor: Colors.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.md,
    height: 56,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  headerIcon: {
    fontSize: 16,
    color: Colors.secondary,
  },
  headerEmpty: {
    width: 36,
  },
  scrollContent: {
    padding: Spacing.xl,
  },
  formCard: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 2,
  },
  label: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
    textTransform: 'uppercase',
  },
  dropdownBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.inputBg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusMd,
    paddingHorizontal: Spacing.md,
    height: 52,
    marginBottom: Spacing.md,
  },
  dropdownBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    color: Colors.textPrimary,
  },
  arrowIcon: {
    fontSize: 10,
    color: Colors.textSecondary,
  },
  dropdownList: {
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusMd,
    marginTop: -Spacing.sm,
    marginBottom: Spacing.md,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
    borderColor: Colors.border,
  },
  dropdownItemText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    color: Colors.textSecondary,
  },
  dropdownActiveItem: {
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  descWrapper: {
    marginTop: Spacing.xs,
  },
  textArea: {
    height: 120,
    textAlignVertical: 'top',
    paddingVertical: Spacing.sm,
  },
  attachBtn: {
    height: 150,
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.primary,
    borderRadius: Spacing.borderRadiusLg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  attachIcon: {
    fontSize: 28,
    marginBottom: Spacing.xs,
  },
  attachTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  attachSubtitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  submitBtn: {
    width: '100%',
  }
});
