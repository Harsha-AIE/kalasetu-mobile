import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Alert, SafeAreaView, TextInput, Image, Platform, Modal } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { usePortfolioStore } from '../../store';
import { useAppNavigation } from '../../navigation';
import { uploadMediaFile } from '../../../../../shared/src/utils/api';

const MEDIUM_OPTIONS = ['Acrylic', 'Oils', 'Watercolour', 'Charcoal', 'Mixed Media', 'Other'];
const CATEGORY_OPTIONS = ['Abstract', 'Folk Art', 'Portraits', 'Contemporary', 'Traditional', 'Digital Art', 'Mural', 'Suggest New Category...'];

export const UploadArtworkScreen: React.FC = () => {
  const { goBack, navigate, params } = useAppNavigation();
  const { addArtwork, updateArtwork, suggestedCategories, suggestCategory } = usePortfolioStore();
  const artworkToEdit = params?.artwork;

  // Standard fields
  const [title, setTitle] = useState(artworkToEdit ? artworkToEdit.title : '');
  const [description, setDescription] = useState(artworkToEdit ? artworkToEdit.description : '');
  const [selectedMedium, setSelectedMedium] = useState(artworkToEdit ? (MEDIUM_OPTIONS.includes(artworkToEdit.medium) ? artworkToEdit.medium : 'Other') : 'Acrylic');
  const [customMedium, setCustomMedium] = useState(artworkToEdit ? (MEDIUM_OPTIONS.includes(artworkToEdit.medium) ? '' : artworkToEdit.medium) : '');
  const [dimensions, setDimensions] = useState(artworkToEdit ? artworkToEdit.dimensions : '');
  const [material, setMaterial] = useState(artworkToEdit ? (artworkToEdit.medium || 'Canvas') : '');
  const [selectedCategory, setSelectedCategory] = useState(artworkToEdit ? artworkToEdit.category : 'Folk Art');
  const [shippingIncluded, setShippingIncluded] = useState(true);
  
  // Image Upload State
  const [uploadedImageUrls, setUploadedImageUrls] = useState<string[]>(artworkToEdit ? (artworkToEdit.images || [artworkToEdit.image]) : []);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showPickerModal, setShowPickerModal] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);

  // GST Pricing fields
  const [myPrice, setMyPrice] = useState(artworkToEdit ? Math.round(artworkToEdit.price / 1.05).toString() : '');
  const [gstAmount, setGstAmount] = useState(artworkToEdit ? Math.round(artworkToEdit.price - (artworkToEdit.price / 1.05)) : 0);
  const [sellingPrice, setSellingPrice] = useState(artworkToEdit ? artworkToEdit.price : 0);

  // New Category Suggestion fields
  const [newCatName, setNewCatName] = useState('');
  const [newCatReqs, setNewCatReqs] = useState('');
  const [showCatSuggestionModal, setShowCatSuggestionModal] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const handlePickAndUploadImage = () => {
    setShowPickerModal(true);
    setShowUrlInput(false);
    setUrlInput('');
  };

  const handlePickFromGallery = async () => {
    try {
      setShowPickerModal(false);
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.multiple = true;
        input.onchange = async (e: any) => {
          const files: FileList = e.target.files;
          if (files && files.length > 0) {
            setUploadingImage(true);
            const newUrls: string[] = [];
            for (let i = 0; i < files.length; i++) {
              const r2Url = await uploadMediaFile(files[i]);
              newUrls.push(r2Url);
            }
            setUploadedImageUrls(prev => [...prev, ...newUrls]);
            setUploadingImage(false);
            setErrors(prev => ({ ...prev, image: '' }));
            Alert.alert('Uploaded', `${newUrls.length} image(s) successfully uploaded to Cloudflare R2!`);
          }
        };
        input.click();
        return;
      }

      // Native Expo ImagePicker for Android/iOS
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert('Permission Required', 'Permission to access gallery is required to upload artwork photos!');
        return;
      }

      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'] as any,
        allowsMultipleSelection: true,
        quality: 0.8,
      });

      if (!pickerResult.canceled && pickerResult.assets && pickerResult.assets.length > 0) {
        setUploadingImage(true);
        const newUrls: string[] = [];
        for (const asset of pickerResult.assets) {
          const fileName = asset.fileName || asset.uri.split('/').pop() || `art_${Date.now()}.jpg`;
          const mimeType = asset.mimeType || (fileName.endsWith('.png') ? 'image/png' : 'image/jpeg');
          const r2Url = await uploadMediaFile({
            uri: asset.uri,
            name: fileName,
            type: mimeType,
          } as any);
          newUrls.push(r2Url);
        }
        setUploadedImageUrls(prev => [...prev, ...newUrls]);
        setUploadingImage(false);
        setErrors(prev => ({ ...prev, image: '' }));
        Alert.alert('Success', `${newUrls.length} photo(s) uploaded to Cloudflare R2!`);
      }
    } catch (err: any) {
      setUploadingImage(false);
      Alert.alert('Upload Error', err.message || 'Failed to select or upload images.');
    }
  };

  const handleAddUrlSubmit = () => {
    if (!urlInput.trim()) {
      Alert.alert('Error', 'Please enter a valid image URL.');
      return;
    }
    setUploadedImageUrls(prev => [...prev, urlInput.trim()]);
    setUrlInput('');
    setShowUrlInput(false);
    setShowPickerModal(false);
    setErrors(prev => ({ ...prev, image: '' }));
  };

  const handleRemoveImage = (index: number) => {
    setUploadedImageUrls(prev => prev.filter((_, i) => i !== index));
  };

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

  const handleSuggestCategorySubmit = async () => {
    if (!newCatName.trim()) {
      Alert.alert('Error', 'Please provide a category name.');
      return;
    }
    if (!newCatReqs.trim()) {
      Alert.alert('Error', 'Please provide requirements/description.');
      return;
    }

    await suggestCategory(newCatName, newCatReqs);
    Alert.alert(
      'Requested',
      `Your category suggestion "${newCatName}" has been submitted. It is pending admin approval and will appear in your selector once approved!`,
      [{ text: 'OK' }]
    );
    setSelectedCategory('Folk Art');
    setNewCatName('');
    setNewCatReqs('');
    setShowCatSuggestionModal(false);
  };

  const handleUpload = async () => {
    const newErrors: { [key: string]: string } = {};
    if (!title) newErrors.title = 'Artwork title is required.';
    if (!dimensions) newErrors.dimensions = 'Dimensions spec is required.';
    if (!material) newErrors.material = 'Material is required.';
    if (uploadedImageUrls.length === 0) newErrors.image = 'Please upload at least one artwork image to R2 storage.';
    if (!myPrice || Number(myPrice) <= 0) {
      newErrors.price = 'Valid base price is required.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      const payload = {
        title,
        medium: selectedMedium === 'Other' ? customMedium || 'Mixed Media' : selectedMedium,
        dimensions,
        price: sellingPrice,
        status: artworkToEdit ? artworkToEdit.status : 'live',
        image: uploadedImageUrls[0],
        images: uploadedImageUrls,
        description: description || `An organic authentic handicraft masterpiece representing "${title}".`,
        category: selectedCategory,
        authentic: true,
        inStock: artworkToEdit ? artworkToEdit.inStock : true
      };

      if (artworkToEdit) {
        await updateArtwork(artworkToEdit.id, payload);
        setLoading(false);
        if (Platform.OS === 'web') {
          alert('Your artwork has been successfully updated!');
          navigate('ArtworkGallery');
        } else {
          Alert.alert('Success', 'Your artwork has been successfully updated!', [
            { text: 'Great', onPress: () => navigate('ArtworkGallery') }
          ]);
        }
      } else {
        await addArtwork(payload);
        setLoading(false);
        if (Platform.OS === 'web') {
          alert('Your artwork has been successfully published!');
          navigate('Dashboard');
        } else {
          Alert.alert('Success', 'Your artwork has been successfully published with real R2 storage!', [
            { text: 'Great', onPress: () => navigate('Dashboard') }
          ]);
        }
      }
    } catch (err: any) {
      setLoading(false);
      Alert.alert('Error', err.message || 'Failed to save artwork.');
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <SafeAreaView style={styles.safeHeader}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={goBack} activeOpacity={0.8}>
            <Text style={styles.headerIcon}>◀</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{artworkToEdit ? 'Edit Artwork' : 'Upload Artwork'}</Text>
          <View style={styles.headerEmpty} />
        </View>
      </SafeAreaView>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        {/* Image upload preview and guidelines */}
        <View style={styles.mediaCard}>
          <Text style={styles.fieldLabel}>ARTWORK IMAGES ({uploadedImageUrls.length} Uploaded)</Text>

          {uploadedImageUrls.length > 0 ? (
            <View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                {uploadedImageUrls.map((url, index) => (
                  <View key={index} style={{ marginRight: 12, position: 'relative', width: 120, height: 120 }}>
                    <Image source={{ uri: url }} style={{ width: 120, height: 120, borderRadius: Spacing.borderRadiusMd, borderWidth: 1, borderColor: Colors.border }} resizeMode="cover" />
                    <View style={{ position: 'absolute', top: 4, left: 4, backgroundColor: index === 0 ? Colors.primary : 'rgba(0,0,0,0.6)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                      <Text style={{ color: Colors.white, fontSize: 10, fontWeight: 'bold' }}>{index === 0 ? 'Main Photo' : `#${index + 1}`}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleRemoveImage(index)}
                      style={{ position: 'absolute', top: 4, right: 4, backgroundColor: Colors.danger, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Text style={{ color: Colors.white, fontSize: 12, fontWeight: 'bold' }}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
              
              <TouchableOpacity 
                style={[styles.mediaFrame, { height: 60, flexDirection: 'row', backgroundColor: '#FAF7F2', borderColor: Colors.primary }]} 
                activeOpacity={0.85}
                onPress={handlePickAndUploadImage}
              >
                {uploadingImage ? (
                  <Text style={styles.mediaFrameTitle}>Uploading to R2 Storage...</Text>
                ) : (
                  <Text style={styles.mediaFrameTitle}>+ Add More Images / Angles to R2</Text>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity 
              style={[styles.mediaFrame]} 
              activeOpacity={0.85}
              onPress={handlePickAndUploadImage}
            >
              {uploadingImage ? (
                <Text style={styles.mediaFrameTitle}>Uploading to R2 Storage...</Text>
              ) : (
                <>
                  <Text style={styles.mediaFrameIcon}>📸</Text>
                  <Text style={styles.mediaFrameTitle}>Upload Artwork Images to R2</Text>
                  <Text style={styles.mediaFrameSubtitle}>Tap to select multiple images/angles from your device</Text>
                </>
              )}
            </TouchableOpacity>
          )}

          {errors.image ? <Text style={[styles.errorText, { marginTop: 8, textAlign: 'center' }]}>{errors.image}</Text> : null}

          <View style={styles.guidelinesCard}>
            <Text style={styles.guidelinesTitle}>📸 Multi-Image Guidelines (Cloudflare R2 Direct)</Text>
            <Text style={styles.guidelinesItem}>• Upload as many images as you like (Front, Angles, Close-ups, Signature)!</Text>
            <Text style={styles.guidelinesItem}>• Formats: JPG, PNG, WEBP only</Text>
            <Text style={styles.guidelinesItem}>• Storage: Direct high-performance Cloudflare R2 storage</Text>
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
            title={loading ? 'Submitting...' : (artworkToEdit ? 'Update Artwork' : 'Submit Artwork for Review')}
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

      {/* Upload Options Modal for Mobile & Web */}
      {showPickerModal && (
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalBoxTitle}>📸 Add Artwork Image</Text>
            
            {!showUrlInput ? (
              <View style={{ gap: 12 }}>
                <TouchableOpacity
                  style={{ backgroundColor: Colors.primary, paddingVertical: 14, paddingHorizontal: 16, borderRadius: Spacing.borderRadiusMd, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}
                  onPress={handlePickFromGallery}
                  activeOpacity={0.85}
                >
                  <Text style={{ color: Colors.white, fontSize: 16, fontWeight: 'bold' }}>📱 Choose from Phone Gallery</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{ backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.border, paddingVertical: 14, paddingHorizontal: 16, borderRadius: Spacing.borderRadiusMd, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}
                  onPress={() => setShowUrlInput(true)}
                  activeOpacity={0.85}
                >
                  <Text style={{ color: Colors.textPrimary, fontSize: 15, fontWeight: 'bold' }}>🔗 Enter Web Image URL</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{ marginTop: 8, paddingVertical: 10, alignItems: 'center' }}
                  onPress={() => setShowPickerModal(false)}
                >
                  <Text style={{ color: Colors.textMuted, fontSize: 14, fontWeight: 'medium' }}>Cancel</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                <Text style={styles.modalInputLabel}>Enter Direct Image URL</Text>
                <TextInput
                  style={[styles.modalTextEntry, { height: 46, marginBottom: 12 }]}
                  placeholder="https://example.com/photo.jpg"
                  placeholderTextColor={Colors.textMuted}
                  value={urlInput}
                  onChangeText={setUrlInput}
                  autoCapitalize="none"
                />
                <View style={styles.modalBtnRow}>
                  <TouchableOpacity 
                    style={styles.modalCancelBtn}
                    onPress={() => setShowUrlInput(false)}
                  >
                    <Text style={styles.modalCancelBtnText}>Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={styles.modalSubmitBtn}
                    onPress={handleAddUrlSubmit}
                  >
                    <Text style={styles.modalSubmitBtnText}>Add Image</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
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
