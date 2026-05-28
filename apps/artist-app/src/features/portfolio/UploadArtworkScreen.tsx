import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Alert, SafeAreaView } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { usePortfolioStore } from '../../store';
import { useAppNavigation } from '../../navigation';

export const UploadArtworkScreen: React.FC = () => {
  const { goBack, navigate } = useAppNavigation();
  const addArtwork = usePortfolioStore((state: any) => state.addArtwork);

  const [title, setTitle] = useState('');
  const [medium, setMedium] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [price, setPrice] = useState('');
  const [shippingIncluded, setShippingIncluded] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const handleUpload = () => {
    // Form validations
    const newErrors: { [key: string]: string } = {};
    if (!title) newErrors.title = 'Artwork title is required.';
    if (!medium) newErrors.medium = 'Medium description is required.';
    if (!dimensions) newErrors.dimensions = 'Dimensions spec is required.';
    if (!price || isNaN(Number(price)) || Number(price) <= 0) {
      newErrors.price = 'Valid numeric price is required.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    setTimeout(() => {
      addArtwork({
        title,
        medium,
        dimensions,
        price: Number(price),
        status: 'live', // Instantly active
        image: 'https://images.unsplash.com/photo-1579783922594-0b68f440675b?w=600&auto=format&fit=crop&q=80', // Fallback beautiful art preview
        description: `An organic authentic handicraft masterpiece representing ${title} handcrafted by Sunita Devi using traditional materials in the typical KalaSetu style.`,
        category: 'Folk Art',
        authentic: true,
        inStock: true
      });
      setLoading(false);
      Alert.alert('Success', 'Your artwork has been successfully uploaded to the KalaSetu market!', [
        { text: 'Great', onPress: () => navigate('Dashboard') }
      ]);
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
          <Text style={styles.headerTitle}>Upload Artwork</Text>
          <View style={styles.headerEmpty} />
        </View>
      </SafeAreaView>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Media Frame Placeholder */}
        <TouchableOpacity style={styles.mediaFrame} activeOpacity={0.85}>
          <Text style={styles.mediaFrameIcon}>📸</Text>
          <Text style={styles.mediaFrameTitle}>Add Artwork Image</Text>
          <Text style={styles.mediaFrameSubtitle}>Tap to browse gallery or capture</Text>
        </TouchableOpacity>

        {/* Form Controls */}
        <View style={styles.formCard}>
          <Input
            label="ARTWORK TITLE"
            placeholder="e.g., Sundarbans Sunset"
            value={title}
            onChangeText={(val: string) => { setTitle(val); setErrors({ ...errors, title: '' }); }}
            error={errors.title}
          />

          <Input
            label="MEDIUM"
            placeholder="e.g., Oil on Canvas, Bronze Casting"
            value={medium}
            onChangeText={(val: string) => { setMedium(val); setErrors({ ...errors, medium: '' }); }}
            error={errors.medium}
          />

          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <Input
                label="DIMENSIONS (INCHES)"
                placeholder="e.g., 24 x 36 x 1"
                value={dimensions}
                onChangeText={(val: string) => { setDimensions(val); setErrors({ ...errors, dimensions: '' }); }}
                error={errors.dimensions}
              />
            </View>
            <View style={styles.halfField}>
              <Input
                label="PRICE (₹)"
                placeholder="0.00"
                keyboardType="numeric"
                value={price}
                onChangeText={(val: string) => { setPrice(val.replace(/[^0-9]/g, '')); setErrors({ ...errors, price: '' }); }}
                error={errors.price}
              />
            </View>
          </View>

          {/* Toggle Switch */}
          <View style={styles.toggleRow}>
            <View style={styles.toggleTextGroup}>
              <Text style={styles.toggleTitle}>Shipping included</Text>
              <Text style={styles.toggleSubtitle}>Toggle if you'll bear shipping costs</Text>
            </View>
            <Switch
              value={shippingIncluded}
              onValueChange={setShippingIncluded}
              trackColor={{ false: Colors.border, true: Colors.primary }}
              thumbColor={Colors.white}
              ios_backgroundColor={Colors.border}
            />
          </View>

          <Button
            title={loading ? 'Submitting...' : 'Submit Artwork for Review'}
            onPress={handleUpload}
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
    paddingBottom: Spacing.xxl,
  },
  mediaFrame: {
    height: 180,
    backgroundColor: Colors.white,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.primary,
    borderRadius: Spacing.borderRadiusLg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  mediaFrameIcon: {
    fontSize: 32,
    marginBottom: Spacing.sm,
  },
  mediaFrameTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body + 2,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  mediaFrameSubtitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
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
  rowFields: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfField: {
    width: '48%',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: Spacing.md,
    borderTopWidth: 1,
    borderColor: Colors.border,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  toggleTextGroup: {
    flex: 0.8,
  },
  toggleTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  toggleSubtitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  submitBtn: {
    marginTop: Spacing.md,
  }
});
