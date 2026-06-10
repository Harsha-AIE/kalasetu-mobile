import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Alert, SafeAreaView, TextInput } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { usePortfolioStore } from '../../store';
import { useAppNavigation } from '../../navigation';

const MEDIUM_OPTIONS = ['Acrylic', 'Oils', 'Watercolour', 'Charcoal', 'Mixed Media', 'Other'];
const CATEGORY_OPTIONS = ['Abstract', 'Folk Art', 'Portraits', 'Contemporary', 'Traditional', 'Digital Art', 'Mural', 'Suggest New Category...'];

export const UploadArtworkScreen: React.FC = () => {
  const { goBack, navigate } = useAppNavigation();
  const { addArtwork, suggestedCategories, suggestCategory } = usePortfolioStore();

  // Standard fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedMedium, setSelectedMedium] = useState('Acrylic');
  const [customMedium, setCustomMedium] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [material, setMaterial] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Folk Art');
  const [shippingIncluded, setShippingIncluded] = useState(true);
  
  // GST Pricing fields
  const [myPrice, setMyPrice] = useState(''); // Artist base price
  const [gstAmount, setGstAmount] = useState(0);
  const [sellingPrice, setSellingPrice] = useState(0);

  // New Category Suggestion fields
  const [newCatName, setNewCatName] = useState('');
  const [newCatReqs, setNewCatReqs] = useState('');
  const [showCatSuggestionModal, setShowCatSuggestionModal] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const handlePriceChange = (val: string) => {
    const numericVal = Number(val.replace(/[^0-9]/g, ''));
    if (!val || isNaN(numericVal)) {
      setMyPrice('');
      setGstAmount(0);
      setSellingPrice(0);
      return;
    }
    setMyPrice(numericVal.toString());
    const gst = Math.round(numericVal * 0.05);
    setGstAmount(gst);
    setSellingPrice(numericVal + gst);
    setErrors({ ...errors, price: '' });
  };

  const handleSuggestCategorySubmit = () => {
    if (!newCatName.trim()) {
      Alert.alert('Error', 'Please provide a category name.');
      return;
    }
    if (!newCatReqs.trim()) {
      Alert.alert('Error', 'Please provide requirements/description.');
      return;
    }

    suggestCategory(newCatName, newCatReqs);
    Alert.alert(
      'Requested',
      `Your category suggestion "${newCatName}" has been submitted. It is pending admin approval and will appear in your selector once approved!`,
      [{ text: 'OK' }]
    );
    setSelectedCategory('Folk Art'); // Reset back to default
    setNewCatName('');
    setNewCatReqs('');
    setShowCatSuggestionModal(false);
  };

  const handleUpload = () => {
    const newErrors: { [key: string]: string } = {};
    if (!title) newErrors.title = 'Artwork title is required.';
    if (!dimensions) newErrors.dimensions = 'Dimensions spec is required.';
    if (!material) newErrors.material = 'Material is required.';
    if (!myPrice || Number(myPrice) <= 0) {
      newErrors.price = 'Valid base price is required.';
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
        medium: selectedMedium === 'Other' ? customMedium || 'Mixed Media' : selectedMedium,
        dimensions,
        price: sellingPrice, // Save calculated final selling price containing GST
        status: 'live',
        image: 'https://images.unsplash.com/photo-1579783922594-0b68f440675b?w=600&auto=format&fit=crop&q=80',
        description: description || `An organic authentic handicraft masterpiece representing "${title}" handcrafted by Sunita Devi using traditional materials in the typical KalaSetu style.`,
        category: selectedCategory,
        authentic: true,
        inStock: true
      });
      setLoading(false);
      Alert.alert('Success', `Your artwork has been successfully listed at ₹${sellingPrice.toLocaleString('en-IN')} (including 5% GST)!`, [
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
        
        {/* Image upload preview and guidelines */}
        <View style={styles.mediaCard}>
          <TouchableOpacity style={styles.mediaFrame} activeOpacity={0.85}>
            <Text style={styles.mediaFrameIcon}>📸</Text>
            <Text style={styles.mediaFrameTitle}>Upload Artwork Image</Text>
            <Text style={styles.mediaFrameSubtitle}>Tap to browse gallery or capture</Text>
          </TouchableOpacity>

          <View style={styles.guidelinesCard}>
            <Text style={styles.guidelinesTitle}>📸 Image Guidelines (High Quality)</Text>
            <Text style={styles.guidelinesItem}>• Formats: JPG, PNG, WEBP only</Text>
            <Text style={styles.guidelinesItem}>• Quality: High resolution (Min 2000 x 2000px)</Text>
            <Text style={styles.guidelinesItem}>• Composition: Well-lit, centered, crop borders</Text>
          </View>
        </View>

        {/* Form Fields Card */}
        <View style={styles.formCard}>
          <Input
            label="ARTWORK TITLE / NAME (LISTING)"
            placeholder="e.g., Tree of Life in Monsoon"
            value={title}
            onChangeText={(val: string) => { setTitle(val); setErrors({ ...errors, title: '' }); }}
            error={errors.title}
          />

          <View style={styles.labelContainer}>
            <Text style={styles.fieldLabel}>ART DESCRIPTION (OPTIONAL)</Text>
          </View>
          <TextInput
            style={styles.textArea}
            multiline
            numberOfLines={4}
            placeholder="Describe the story, history or craft details of this piece..."
            placeholderTextColor={Colors.textMuted}
            value={description}
            onChangeText={setDescription}
          />

          {/* Medium Custom Selector */}
          <Text style={styles.fieldLabel}>SELECT MEDIUM</Text>
          <View style={styles.pillContainer}>
            {MEDIUM_OPTIONS.map(med => {
              const isSel = selectedMedium === med;
              return (
                <TouchableOpacity
                  key={med}
                  style={[styles.pill, isSel && styles.pillActive]}
                  onPress={() => setSelectedMedium(med)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.pillText, isSel && styles.pillTextActive]}>{med}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {selectedMedium === 'Other' && (
            <Input
              label="SPECIFY MEDIUM"
              placeholder="e.g., Sand on Canvas, Silk Thread Embroidery"
              value={customMedium}
              onChangeText={setCustomMedium}
            />
          )}

          {/* Material & Dimensions Row */}
          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <Input
                label="MATERIAL USED"
                placeholder="e.g., Khadi sheet"
                value={material}
                onChangeText={(val: string) => { setMaterial(val); setErrors({ ...errors, material: '' }); }}
                error={errors.material}
              />
            </View>
            <View style={styles.halfField}>
              <Input
                label="DIMENSIONS"
                placeholder="e.g., 20 x 24 inches"
                value={dimensions}
                onChangeText={(val: string) => { setDimensions(val); setErrors({ ...errors, dimensions: '' }); }}
                error={errors.dimensions}
              />
            </View>
          </View>

          {/* Category Picker and Dynamic Suggestion Form */}
          <Text style={styles.fieldLabel}>CATEGORY</Text>
          <View style={styles.pillContainer}>
            {CATEGORY_OPTIONS.map(cat => {
              const isSel = selectedCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[styles.pill, isSel && styles.pillActive]}
                  onPress={() => {
                    if (cat === 'Suggest New Category...') {
                      setShowCatSuggestionModal(true);
                    } else {
                      setSelectedCategory(cat);
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.pillText, isSel && styles.pillTextActive]}>{cat}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Category Suggestions List Display */}
          {suggestedCategories.length > 0 && (
            <View style={styles.suggestedListCard}>
              <Text style={styles.suggestedListTitle}>Requested Categories Status</Text>
              {suggestedCategories.map(sc => (
                <View key={sc.id} style={styles.suggestedListItem}>
                  <Text style={styles.suggestedItemName}>{sc.name}</Text>
                  <Badge 
                    text={sc.status === 'pending' ? 'Pending Admin Approval' : sc.status} 
                    type={sc.status === 'approved' ? 'success' : sc.status === 'pending' ? 'warning' : 'danger'}
                    style={styles.suggestedBadge}
                  />
                </View>
              ))}
            </View>
          )}

          {/* DYNAMIC GST CALCULATOR CARD */}
          <View style={styles.calculatorCard}>
            <Text style={styles.calculatorTitle}>💰 GST Calculator (Fixed 5%)</Text>
            
            <View style={styles.calculatorInputRow}>
              <View style={styles.calculatorInputCol}>
                <Text style={styles.calculatorInputLabel}>MY PRICE (Base payout)</Text>
                <TextInput
                  style={[styles.calculatorInput, errors.price ? styles.calculatorInputError : null]}
                  placeholder="₹ 0"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="numeric"
                  value={myPrice}
                  onChangeText={handlePriceChange}
                />
                {errors.price && <Text style={styles.errorText}>{errors.price}</Text>}
              </View>
            </View>

            <View style={styles.calcRow}>
              <Text style={styles.calcLabel}>Fixed GST Rate</Text>
              <Text style={styles.calcValue}>5 %</Text>
            </View>
            <View style={styles.calcRow}>
              <Text style={styles.calcLabel}>GST Calculated Amount</Text>
              <Text style={styles.calcValue}>+ ₹{gstAmount.toLocaleString('en-IN')}</Text>
            </View>

            <View style={styles.calcDivider} />

            <View style={styles.calcRowTotal}>
              <Text style={styles.calcLabelTotal}>LIST SELLING PRICE</Text>
              <Text style={styles.calcValueTotal}>₹{sellingPrice.toLocaleString('en-IN')}</Text>
            </View>
            <Text style={styles.calcNote}>
              * Consumers will pay the List Selling Price. You will receive exactly your base price.
            </Text>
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

      {/* Suggest Category Inline Overlay Block */}
      {showCatSuggestionModal && (
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalBoxTitle}>Suggest New Art Category</Text>
            
            <View style={styles.modalInputGroup}>
              <Text style={styles.modalInputLabel}>Proposed Category Name</Text>
              <TextInput
                style={styles.modalTextEntry}
                placeholder="e.g., Gond Art, Madhubani Mural"
                placeholderTextColor={Colors.textMuted}
                value={newCatName}
                onChangeText={setNewCatName}
              />
            </View>

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalInputLabel}>Category Requirements (Materials, rules)</Text>
              <TextInput
                style={[styles.modalTextEntry, { height: 70 }]}
                multiline
                numberOfLines={3}
                placeholder="Describe what defines this category..."
                placeholderTextColor={Colors.textMuted}
                value={newCatReqs}
                onChangeText={setNewCatReqs}
              />
            </View>

            <Text style={styles.modalAlertText}>
              ⚠️ Admin approval is required. Once requested, the administrator will review details and approve/reject it within 24-48 hours.
            </Text>

            <View style={styles.modalBtnRow}>
              <TouchableOpacity 
                style={styles.modalCancelBtn}
                onPress={() => { setShowCatSuggestionModal(false); setSelectedCategory('Folk Art'); }}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.modalSubmitBtn}
                onPress={handleSuggestCategorySubmit}
              >
                <Text style={styles.modalSubmitBtnText}>Submit Request</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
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
    paddingBottom: Spacing.xxl + 40,
  },
  mediaCard: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  mediaFrame: {
    height: 160,
    backgroundColor: Colors.inputBg,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.primary,
    borderRadius: Spacing.borderRadiusLg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaFrameIcon: {
    fontSize: 32,
    marginBottom: Spacing.xs,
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
  guidelinesCard: {
    marginTop: Spacing.md,
    padding: Spacing.sm,
    backgroundColor: '#FCFAF7',
    borderRadius: Spacing.borderRadiusMd,
  },
  guidelinesTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.xs,
  },
  guidelinesItem: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm - 1,
    color: Colors.textSecondary,
    marginBottom: 2,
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
  labelContainer: {
    marginBottom: Spacing.xs,
    marginTop: Spacing.md,
  },
  fieldLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  textArea: {
    backgroundColor: Colors.inputBg,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.md,
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    color: Colors.textPrimary,
    textAlignVertical: 'top',
    height: 100,
    marginBottom: Spacing.md,
  },
  pillContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: Spacing.md,
  },
  pill: {
    backgroundColor: Colors.inputBg,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusRound,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 1,
    marginRight: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  pillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  pillText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  pillTextActive: {
    color: Colors.white,
    fontWeight: Typography.weights.bold,
  },
  rowFields: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfField: {
    width: '48%',
  },
  suggestedListCard: {
    backgroundColor: Colors.background,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  suggestedListTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  suggestedListItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.border,
  },
  suggestedItemName: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    color: Colors.textPrimary,
    fontWeight: Typography.weights.semibold,
  },
  suggestedBadge: {
    paddingVertical: 1,
    paddingHorizontal: Spacing.sm,
  },
  calculatorCard: {
    backgroundColor: Colors.inputBg,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    marginVertical: Spacing.lg,
  },
  calculatorTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body + 2,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.md,
  },
  calculatorInputRow: {
    marginBottom: Spacing.lg,
  },
  calculatorInputCol: {
    flex: 1,
  },
  calculatorInputLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  calculatorInput: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusMd,
    paddingHorizontal: Spacing.md,
    height: 48,
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  calculatorInputError: {
    borderColor: Colors.danger,
  },
  errorText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.danger,
    marginTop: 4,
  },
  calcRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
  },
  calcLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
  },
  calcValue: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  calcDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.md,
  },
  calcRowTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
  },
  calcLabelTotal: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  calcValueTotal: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h2,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  calcNote: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    color: Colors.textMuted,
    marginTop: Spacing.sm,
    lineHeight: 14,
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
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xxl,
  },
  modalBox: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    width: '100%',
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  modalBoxTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.lg,
    textAlign: 'center',
  },
  modalInputGroup: {
    marginBottom: Spacing.md,
  },
  modalInputLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  modalTextEntry: {
    backgroundColor: Colors.inputBg,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusMd,
    paddingHorizontal: Spacing.md,
    height: 40,
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    color: Colors.textPrimary,
  },
  modalAlertText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    lineHeight: 16,
    marginBottom: Spacing.lg,
  },
  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalCancelBtn: {
    flex: 0.45,
    height: 40,
    borderRadius: Spacing.borderRadiusMd,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.bold,
  },
  modalSubmitBtn: {
    flex: 0.45,
    height: 40,
    borderRadius: Spacing.borderRadiusMd,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubmitBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    color: Colors.white,
    fontWeight: Typography.weights.bold,
  }
});
