import React, { useState } from 'react';
import { View, Text, StyleSheet, Image, ScrollView, TouchableOpacity, SafeAreaView, Share, Alert } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { MOCK_ARTWORKS } from '../../../../../shared/src/utils/mockData';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { useCartStore } from '../../store';
import { useAppNavigation } from '../../navigation';

export const DetailsScreen: React.FC = () => {
  const { params, goBack, navigate } = useAppNavigation();
  const [isLiked, setIsLiked] = useState(false);
  const [loadingCart, setLoadingCart] = useState(false);
  
  const addToCart = useCartStore(state => state.addToCart);
  
  const artworkId = params?.artworkId || 'art-2';
  const artwork = MOCK_ARTWORKS.find(art => art.id === artworkId) || MOCK_ARTWORKS[1];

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
      Alert.alert('Cart Updated', `"${artwork.title}" has been added to your cart!`, [
        { text: 'Keep Shopping' },
        { text: 'View Cart', onPress: () => navigate('Cart') }
      ]);
    }, 400);
  };

  const handleBuyNow = () => {
    addToCart(artwork);
    navigate('Cart');
  };

  return (
    <View style={styles.container}>
      {/* Navigation Header */}
      <SafeAreaView style={styles.safeHeader}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={goBack} activeOpacity={0.8}>
            <Text style={styles.headerIcon}>◀</Text>
          </TouchableOpacity>
          <Text numberOfLines={1} style={styles.headerTitle}>Artwork Details</Text>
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
        {/* Main Artwork Image */}
        <Image source={{ uri: artwork.image }} style={styles.mainImage} />

        {/* Info Wrapper */}
        <View style={styles.infoWrapper}>
          {/* Badges */}
          <View style={styles.badgeRow}>
            {artwork.authentic && (
              <Badge text="AUTHENTIC" type="success" style={styles.badgeItem} />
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
              <Text style={styles.priceLabel}>Original Artwork</Text>
              <Text style={styles.priceText}>₹{artwork.price.toLocaleString('en-IN')}</Text>
            </View>
            <View style={styles.stockStatus}>
              <View style={styles.stockDot} />
              <Text style={styles.stockText}>IN STOCK</Text>
              <Text style={styles.deliveryText}>Free Pan-India Delivery</Text>
            </View>
          </View>

          {/* Description Section */}
          <View style={styles.divider} />
          <Text style={styles.sectionHeading}>ABOUT THIS PIECE</Text>
          <Text style={styles.descriptionBody}>{artwork.description}</Text>
          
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
  qaCard: {
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(226, 142, 52, 0.2)',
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
  }
});
