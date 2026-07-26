import React, { useState } from 'react';
import { View, Text, StyleSheet, Image, ScrollView, TouchableOpacity, SafeAreaView, Share, Alert, Modal, TextInput } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { useCartStore, useExploreStore } from '../../store';
import { useAppNavigation } from '../../navigation';



export const DetailsScreen: React.FC = () => {
  const { params, goBack, navigate } = useAppNavigation();
  const [isLiked, setIsLiked] = useState(false);
  const [loadingCart, setLoadingCart] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  
  // Customization states
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [selectedCustomOptions, setSelectedCustomOptions] = useState<string[]>([]);
  const [customNotes, setCustomNotes] = useState('');
  
  // Cart options modal state
  const [showAddedModal, setShowAddedModal] = useState(false);
  
  const addToCart = useCartStore(state => state.addToCart);
  const { artworks } = useExploreStore();
  
  const artworkId = params?.artworkId;
  const foundArtwork = artworks.find(art => art.id === artworkId) || artworks[0];
  const artwork = foundArtwork || {
    id: '',
    title: 'Artwork Unavailable',
    artistId: '',
    artistName: 'Unknown Artist',
    medium: 'Unknown',
    dimensions: 'Unknown',
    price: 0,
    status: 'live' as const,
    image: 'https://images.unsplash.com/photo-1579783922594-0b68f440675b?w=600',
    description: 'This artwork is no longer available.',
    category: 'Art',
    authentic: false,
    inStock: false
  };

  const galleryImages = (artwork.images && artwork.images.length > 0) ? artwork.images : [artwork.image];

  const artist = {
    name: artwork.artistName,
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    rating: artwork.rating || 0,
    location: 'India',
    specialty: artwork.category,
    bio: `Artist specializing in ${artwork.category} artworks.`
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Check out this beautiful Indian masterpiece: "${artwork.title}" by ${artwork.artistName} on KalaSetu!`,
      });
    } catch (e) {
      console.log('Error sharing artwork', e);
    }
  };

  const handleAddToCart = () => {
    setLoadingCart(true);
    setTimeout(() => {
      addToCart(artwork);
      setLoadingCart(false);
      setShowAddedModal(true);
    }, 400);
  };

  const handleBuyNow = () => {
    addToCart(artwork);
    navigate('Cart');
  };

  // Toggle quick customization tags
  const toggleCustomOption = (option: string) => {
    if (selectedCustomOptions.includes(option)) {
      setSelectedCustomOptions(prev => prev.filter(o => o !== option));
    } else {
      setSelectedCustomOptions(prev => [...prev, option]);
    }
  };

  // Submit custom request simulation
  const handleSendCustomRequest = () => {
    if (selectedCustomOptions.length === 0 && !customNotes.trim()) {
      Alert.alert('Details Required', 'Please select at least one customization option or enter custom notes.');
      return;
    }
    
    setShowCustomModal(false);
    Alert.alert(
      'Custom Request Submitted!',
      `Your custom specifications have been securely sent to ${artist.name}. The artist will review the details and contact you via your registered mobile number within 24 hours to finalize details and confirm the final custom price.`,
      [{ text: 'Great!' }]
    );
    // Reset form
    setSelectedCustomOptions([]);
    setCustomNotes('');
  };

  // Dynamic customization pricing indicator
  const customFeePercentage = selectedCustomOptions.length * 5; // 5% per selected option
  const estimatedCustomPrice = artwork.price + (artwork.price * customFeePercentage) / 100;

  return (
    <View style={styles.container}>
      {/* Navigation Header */}
      <SafeAreaView style={styles.safeHeader}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={goBack} activeOpacity={0.8}>
            <Text style={styles.headerIcon}>◀</Text>
          </TouchableOpacity>
          <Text numberOfLines={1} style={styles.headerTitle}>Masterpiece Details</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.headerBtn} onPress={handleShare} activeOpacity={0.8}>
              <Text style={styles.headerIcon}>📤</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.headerBtn, isLiked && styles.likedBtn]} 
              onPress={() => setIsLiked(!isLiked)} 
              activeOpacity={0.8}
            >
              <Text style={[styles.headerIcon, isLiked && styles.likedIcon]}>{isLiked ? '❤️' : '🖤'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Main Artwork Image Carousel */}
        <View style={{ position: 'relative', width: '100%', height: 340, backgroundColor: Colors.inputBg }}>
          <Image source={{ uri: galleryImages[activeImageIndex] || artwork.image }} style={styles.mainImage} resizeMode="contain" />
          
          {galleryImages.length > 1 && (
            <>
              {/* Left Arrow */}
              <TouchableOpacity
                onPress={() => setActiveImageIndex((prev) => (prev > 0 ? prev - 1 : galleryImages.length - 1))}
                style={{ position: 'absolute', left: 12, top: '45%', backgroundColor: 'rgba(0,0,0,0.5)', width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ color: Colors.white, fontSize: 16, fontWeight: 'bold' }}>◀</Text>
              </TouchableOpacity>

              {/* Right Arrow */}
              <TouchableOpacity
                onPress={() => setActiveImageIndex((prev) => (prev < galleryImages.length - 1 ? prev + 1 : 0))}
                style={{ position: 'absolute', right: 12, top: '45%', backgroundColor: 'rgba(0,0,0,0.5)', width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ color: Colors.white, fontSize: 16, fontWeight: 'bold' }}>▶</Text>
              </TouchableOpacity>

              {/* Counter Pill */}
              <View style={{ position: 'absolute', bottom: 12, right: 12, backgroundColor: 'rgba(0,0,0,0.7)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
                <Text style={{ color: Colors.white, fontSize: 11, fontWeight: 'bold' }}>📷 {activeImageIndex + 1} / {galleryImages.length}</Text>
              </View>
            </>
          )}
        </View>

        {/* Thumbnail Selector Bar if multiple images */}
        {galleryImages.length > 1 && (
          <View style={{ backgroundColor: Colors.white, paddingVertical: Spacing.sm, paddingHorizontal: Spacing.xl, borderBottomWidth: 1, borderColor: Colors.border }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {galleryImages.map((imgUrl, idx) => {
                const isSelected = idx === activeImageIndex;
                return (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => setActiveImageIndex(idx)}
                    activeOpacity={0.8}
                    style={{ marginRight: 10, borderWidth: 2, borderColor: isSelected ? Colors.primary : Colors.border, borderRadius: Spacing.borderRadiusSm, overflow: 'hidden' }}
                  >
                    <Image source={{ uri: imgUrl }} style={{ width: 54, height: 54 }} resizeMode="cover" />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Info Wrapper */}
        <View style={styles.infoWrapper}>
          {/* Badges */}
          <View style={styles.badgeRow}>
            {artwork.authentic && (
              <Badge text="CERTIFIED AUTHENTIC" type="success" style={styles.badgeItem} />
            )}
            <Badge text={`${artwork.category}`} type="primary" style={styles.badgeItem} />
          </View>

          {/* Title & Artist */}
          <Text style={styles.titleText}>{artwork.title}</Text>
          <Text style={styles.artistText}>by {artwork.artistName}</Text>

          {/* Key Specs Card Grid */}
          <View style={styles.specsGrid}>
            <View style={styles.specCard}>
              <Text style={styles.specLabel}>MEDIUM</Text>
              <Text style={styles.specValue}>{artwork.medium}</Text>
            </View>
            <View style={styles.specCard}>
              <Text style={styles.specLabel}>DIMENSIONS</Text>
              <Text style={styles.specValue}>{artwork.dimensions}</Text>
            </View>
          </View>

          {/* Price Tag */}
          <View style={styles.priceRow}>
            <View>
              <Text style={styles.priceLabel}>List Selling Price (Incl. GST)</Text>
              <Text style={styles.priceText}>₹{artwork.price.toLocaleString('en-IN')}</Text>
            </View>
            <View style={styles.stockStatus}>
              <View style={styles.stockDot} />
              <Text style={styles.stockText}>IN STOCK</Text>
              <Text style={styles.deliveryText}>Free Secure Packaging & Delivery</Text>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Customization Promo Card */}
          <View style={styles.customCtaCard}>
            <Text style={styles.customCtaTitle}>🎨 Need a Customized Version?</Text>
            <Text style={styles.customCtaBody}>
              You can request a custom version of this artwork directly from {artist.name}. Choose custom sizes, framing, or custom colors.
            </Text>
            <TouchableOpacity 
              style={styles.customCtaBtn} 
              onPress={() => setShowCustomModal(true)}
              activeOpacity={0.8}
            >
              <Text style={styles.customCtaBtnText}>Request Custom Version</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          {/* Description Section */}
          <Text style={styles.sectionHeading}>ABOUT THIS PIECE</Text>
          <Text style={styles.descriptionBody}>{artwork.description}</Text>

          {/* Detailed Artist Info Card */}
          <Text style={styles.sectionHeading}>MEET THE ARTISAN</Text>
          <View style={styles.artistDetailsCard}>
            <View style={styles.artistHeaderRow}>
              <Image source={{ uri: artist.avatar }} style={styles.artistAvatar} />
              <View style={styles.artistMetaInfo}>
                <Text style={styles.artistNameTitle}>{artist.name}</Text>
                <Text style={styles.artistSpecialtyText}>{artist.specialty}</Text>
                <Text style={styles.artistLocationText}>📍 {artist.location}</Text>
              </View>
              <View style={styles.artistRatingBadge}>
                <Text style={styles.artistRatingVal}>★ {artist.rating}</Text>
                <Text style={styles.artistRatingLabel}>Rating</Text>
              </View>
            </View>
            <Text style={styles.artistBioText}>{artist.bio}</Text>
          </View>

          {/* Customer Reviews Section */}
          <Text style={styles.sectionHeading}>COLLECTOR RATINGS & REVIEWS</Text>
          {[
            { id: 'r1', user: 'Verified Collector', comment: 'Spectacular quality! Arrived safely in museum packaging.', createdAt: 'Jun 22, 2026' }
          ].map(review => (
            <View key={review.id} style={styles.reviewItem}>
              <View style={styles.reviewHeader}>
                <View>
                  <Text style={styles.reviewUserText}>{review.user}</Text>
                  <Text style={styles.reviewVerifyText}>✓ Verified Purchase</Text>
                </View>
                <Text style={styles.reviewStars}>★ ★ ★ ★ ★</Text>
              </View>
              <Text style={styles.reviewComment}>{review.comment}</Text>
              <Text style={styles.reviewDate}>{review.createdAt}</Text>
            </View>
          ))}
          
          {/* Packaging Quality Assurance */}
          <View style={styles.qaCard}>
            <Text style={styles.qaTitle}>📦 Museum-Grade Secure Packaging</Text>
            <Text style={styles.qaBody}>
              Every KalaSetu piece is packaged with acid-free tissue wrap, shockproof bubble layers, and custom wooden crates to preserve traditional canvases safely.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom Actions */}
      <View style={styles.bottomBar}>
        <Button
          title="Add to Cart"
          variant="outline"
          loading={loadingCart}
          onPress={handleAddToCart}
          style={styles.addCartBtn}
        />
        <Button
          title="Buy Now ➜"
          onPress={handleBuyNow}
          style={styles.buyNowBtn}
        />
      </View>

      {/* Cart Item Added Options Modal */}
      <Modal
        visible={showAddedModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowAddedModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTick}>🛒</Text>
            <Text style={styles.modalTitleAlert}>Added to Cart</Text>
            <Text style={styles.modalItemName}>"{artwork.title}" has been added to your shopping bag.</Text>
            
            <View style={styles.modalButtonContainer}>
              <TouchableOpacity 
                style={styles.keepShoppingBtn} 
                onPress={() => setShowAddedModal(false)}
              >
                <Text style={styles.keepShoppingText}>Keep Shopping</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.goCartBtn} 
                onPress={() => { setShowAddedModal(false); navigate('Cart'); }}
              >
                <Text style={styles.goCartText}>Go to Cart ➔</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Customization Details Modal */}
      <Modal
        visible={showCustomModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowCustomModal(false)}
      >
        <View style={styles.customModalOverlay}>
          <View style={styles.customModalContent}>
            <View style={styles.customModalHeader}>
              <Text style={styles.customModalTitle}>Request Custom Art</Text>
              <TouchableOpacity onPress={() => setShowCustomModal(false)}>
                <Text style={styles.closeModalIcon}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.customModalScroll}>
              <Text style={styles.customSectionLabel}>PREDEFINED CUSTOMIZATION OPTIONS</Text>
              <Text style={styles.customSectionHelper}>Select options you wish the artist to accommodate:</Text>
              
              <View style={styles.customOptionsContainer}>
                {[
                  { id: 'size', label: '📏 Custom Dimensions (e.g. Larger Canvas)' },
                  { id: 'palette', label: '🎨 Custom Color Palette' },
                  { id: 'frame', label: '🖼️ Handcrafted Teakwood Frame' },
                  { id: 'text', label: '✍️ Add Custom Dedication/Name' },
                  { id: 'gift', label: '🎁 Gift Wrapping & Greeting Note' }
                ].map(opt => {
                  const isSelected = selectedCustomOptions.includes(opt.id);
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[styles.customOptionBtn, isSelected && styles.customOptionBtnActive]}
                      onPress={() => toggleCustomOption(opt.id)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.customOptionText, isSelected && styles.customOptionTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.customSectionLabel}>CUSTOM REQUEST NOTES</Text>
              <TextInput
                placeholder="Describe your design requests (e.g. 'I would like the Tree of Life painting on a dark blue background with gold borders. Please make the frame 24 x 36 inches.')"
                placeholderTextColor={Colors.textMuted}
                multiline
                numberOfLines={4}
                style={styles.customNotesInput}
                value={customNotes}
                onChangeText={setCustomNotes}
              />

              {/* Dynamic Price Estimate */}
              <View style={styles.priceEstimateBox}>
                <Text style={styles.estimateTitle}>Estimating Price Quote</Text>
                <View style={styles.estimateRow}>
                  <Text style={styles.estimateLabel}>Original Base Price:</Text>
                  <Text style={styles.estimateVal}>₹{artwork.price.toLocaleString('en-IN')}</Text>
                </View>
                {selectedCustomOptions.length > 0 && (
                  <View style={styles.estimateRow}>
                    <Text style={styles.estimateLabel}>Custom Work Charge (+{customFeePercentage}%):</Text>
                    <Text style={styles.estimateVal}>+ ₹{((artwork.price * customFeePercentage) / 100).toLocaleString('en-IN')}</Text>
                  </View>
                )}
                <View style={[styles.estimateRow, styles.estimateTotalRow]}>
                  <Text style={styles.estimateTotalLabel}>Estimated Total Price:</Text>
                  <Text style={styles.estimateTotalVal}>₹{estimatedCustomPrice.toLocaleString('en-IN')}</Text>
                </View>
                <Text style={styles.estimateDisclaimer}>
                  * Note: The final custom invoice price will be calculated and shared by the artist based on physical material requirements.
                </Text>
              </View>

              <TouchableOpacity 
                style={styles.submitCustomBtn}
                onPress={handleSendCustomRequest}
                activeOpacity={0.85}
              >
                <Text style={styles.submitCustomBtnText}>Send Custom Request to {artist.name}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  safeHeader: {
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderColor: Colors.border,
    zIndex: 10,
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
    flex: 1,
    textAlign: 'center',
    marginHorizontal: Spacing.md,
  },
  headerActions: {
    flexDirection: 'row',
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.sm,
  },
  likedBtn: {
    backgroundColor: Colors.primaryLight,
  },
  headerIcon: {
    fontSize: 16,
    color: Colors.secondary,
  },
  likedIcon: {
    color: Colors.primary,
  },
  scrollContent: {
    paddingBottom: 110,
  },
  mainImage: {
    width: '100%',
    height: 340,
    backgroundColor: Colors.inputBg,
  },
  infoWrapper: {
    padding: Spacing.xl,
  },
  badgeRow: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },
  badgeItem: {
    marginRight: Spacing.sm,
  },
  titleText: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h1,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    lineHeight: Typography.lineHeights.h1,
    marginBottom: Spacing.xs,
  },
  artistText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h3,
    color: Colors.textSecondary,
    marginBottom: Spacing.xl,
  },
  specsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
  },
  specCard: {
    width: '48%',
    backgroundColor: Colors.background,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  specLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    fontWeight: Typography.weights.bold,
    color: Colors.textMuted,
    letterSpacing: 1,
    marginBottom: Spacing.xs,
  },
  specValue: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  priceLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  priceText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h1 - 2,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  stockStatus: {
    alignItems: 'flex-end',
  },
  stockDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.success,
    marginBottom: 4,
  },
  stockText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.bold,
    color: Colors.success,
  },
  deliveryText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    color: Colors.textSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.xl,
  },
  customCtaCard: {
    backgroundColor: '#FAF7F2',
    borderWidth: 1,
    borderColor: '#E8DED2',
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
  },
  customCtaTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body + 2,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.xs,
  },
  customCtaBody: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: Spacing.md,
  },
  customCtaBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Spacing.borderRadiusMd,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  customCtaBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.white,
  },
  sectionHeading: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    letterSpacing: 1.5,
    marginBottom: Spacing.md,
  },
  descriptionBody: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.body,
    marginBottom: Spacing.xl,
  },
  artistDetailsCard: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    marginBottom: Spacing.xl,
    backgroundColor: Colors.background,
  },
  artistHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  artistAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  artistMetaInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  artistNameTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  artistSpecialtyText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.primary,
  },
  artistLocationText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  artistRatingBadge: {
    alignItems: 'center',
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusMd,
    borderWidth: 0.5,
    borderColor: Colors.border,
  },
  artistRatingVal: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.goldStar,
  },
  artistRatingLabel: {
    fontFamily: Typography.families.sans,
    fontSize: 8,
    color: Colors.textMuted,
  },
  artistBioText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  reviewItem: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  reviewUserText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  reviewVerifyText: {
    fontSize: 9,
    color: Colors.success,
    fontWeight: 'bold',
  },
  reviewStars: {
    color: Colors.goldStar,
    fontSize: 12,
  },
  reviewComment: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  reviewDate: {
    fontSize: 8,
    color: Colors.textMuted,
    alignSelf: 'flex-end',
    marginTop: 4,
  },
  qaCard: {
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(226, 142, 52, 0.2)',
    marginTop: Spacing.xl,
  },
  qaTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.primaryDark,
    marginBottom: Spacing.xs,
  },
  qaBody: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.bodySm,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 84,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderColor: Colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.sm,
  },
  addCartBtn: {
    flex: 0.45,
    height: 50,
  },
  buyNowBtn: {
    flex: 0.52,
    height: 50,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '80%',
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    alignItems: 'center',
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 8,
  },
  modalTick: {
    fontSize: 48,
    marginBottom: Spacing.md,
  },
  modalTitleAlert: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.xs,
  },
  modalItemName: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  modalButtonContainer: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
  },
  keepShoppingBtn: {
    flex: 0.47,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusMd,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  keepShoppingText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.bold,
  },
  goCartBtn: {
    flex: 0.47,
    backgroundColor: Colors.primary,
    borderRadius: Spacing.borderRadiusMd,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  goCartText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.white,
    fontWeight: Typography.weights.bold,
  },
  customModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  customModalContent: {
    height: '85%',
    backgroundColor: Colors.white,
    borderTopLeftRadius: Spacing.borderRadiusLg,
    borderTopRightRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
  },
  customModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingBottom: Spacing.md,
    marginBottom: Spacing.md,
  },
  customModalTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h2,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  closeModalIcon: {
    fontSize: 22,
    color: Colors.textSecondary,
  },
  customModalScroll: {
    paddingBottom: 40,
  },
  customSectionLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    letterSpacing: 1,
    marginTop: Spacing.md,
    marginBottom: 4,
  },
  customSectionHelper: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  customOptionsContainer: {
    flexDirection: 'column',
    marginBottom: Spacing.lg,
  },
  customOptionBtn: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Spacing.borderRadiusMd,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    marginBottom: Spacing.sm,
  },
  customOptionBtnActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  customOptionText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    color: Colors.textPrimary,
  },
  customOptionTextActive: {
    fontWeight: Typography.weights.bold,
    color: Colors.primaryDark,
  },
  customNotesInput: {
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.md,
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textPrimary,
    backgroundColor: Colors.background,
    height: 100,
    textAlignVertical: 'top',
    marginBottom: Spacing.xl,
  },
  priceEstimateBox: {
    backgroundColor: '#F5FAF8',
    borderColor: '#D3E6DF',
    borderWidth: 1.5,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    marginBottom: Spacing.xl,
  },
  estimateTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.success,
    marginBottom: Spacing.md,
  },
  estimateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  estimateLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
  },
  estimateVal: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textPrimary,
    fontWeight: Typography.weights.semibold,
  },
  estimateTotalRow: {
    borderTopWidth: 1,
    borderTopColor: '#D3E6DF',
    paddingTop: Spacing.md,
    marginTop: Spacing.xs,
  },
  estimateTotalLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  estimateTotalVal: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h2,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  estimateDisclaimer: {
    fontSize: 9,
    fontStyle: 'italic',
    color: Colors.textMuted,
    lineHeight: 13,
    marginTop: Spacing.md,
  },
  submitCustomBtn: {
    backgroundColor: Colors.secondary,
    borderRadius: Spacing.borderRadiusLg,
    paddingVertical: Spacing.md + 2,
    alignItems: 'center',
  },
  submitCustomBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.white,
  }
});
