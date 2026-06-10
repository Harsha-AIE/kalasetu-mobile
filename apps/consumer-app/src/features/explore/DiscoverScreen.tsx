import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Alert, Dimensions, Modal } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { MOCK_ARTWORKS, MOCK_REVIEWS } from '../../../../../shared/src/utils/mockData';
import { useCartStore, useUserStore } from '../../store';
import { useAppNavigation } from '../../navigation';

const { width } = Dimensions.get('window');

type DiscoverTab = 'Artist' | 'Artwork' | 'Rating' | 'Satisfaction';

// Pre-seeded Artists metadata
const MOCK_ARTISTS = [
  {
    id: 'artist-1',
    name: 'Sunita Devi',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
    location: 'Madhubani, Bihar',
    specialty: 'Madhubani & Mithila Painting',
    rating: 4.9,
    listings: 18,
    sales: 124,
    bio: 'Preserving ancient Mithila painting styles and translating tribal stories into organic pigments on handmade sheets.'
  },
  {
    id: 'artist-2',
    name: 'Rajesh Kumar',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
    location: 'Puri, Odisha',
    specialty: 'Pattachitra & Palm Leaf Engraving',
    rating: 4.8,
    listings: 12,
    sales: 98,
    bio: 'Dedicated to classical temple art traditions using organic stone colors and shell powders on treated cotton fabric.'
  },
  {
    id: 'artist-3',
    name: 'Anita Verma',
    avatar: 'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=150&auto=format&fit=crop&q=80',
    location: 'Jaipur, Rajasthan',
    specialty: 'Miniature painting & Gold Relief',
    rating: 4.7,
    listings: 15,
    sales: 84,
    bio: 'Specialist in 16th-century Rajput durbar style miniature artwork using single-hair brushes.'
  }
];

export const DiscoverScreen: React.FC = () => {
  const { navigate, reset } = useAppNavigation();
  const logout = useUserStore(state => state.logout);
  const addToCart = useCartStore(state => state.addToCart);
  const cartItems = useCartStore(state => state.items);

  const [activeTab, setActiveTab] = useState<DiscoverTab>('Artwork');
  const [addedItemName, setAddedItemName] = useState<string | null>(null);

  // Generate enriched random pickup list
  const trendingArtworks = MOCK_ARTWORKS.filter((_, idx) => idx % 3 === 0);
  const newlyUploaded = MOCK_ARTWORKS.filter((_, idx) => idx % 4 === 1);
  const topRated = MOCK_ARTWORKS.filter((_, idx) => idx % 2 === 0);

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const handleAddToCart = (artwork: any) => {
    addToCart(artwork);
    setAddedItemName(artwork.title);
  };

  const handleLogout = () => {
    logout();
    reset('Login');
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Discover</Text>
          <Text style={styles.headerSubtitle}>Curated picks, artists & community ratings</Text>
        </View>

        <TouchableOpacity 
          style={styles.cartBtn} 
          onPress={() => navigate('Cart')}
          activeOpacity={0.8}
        >
          <Text style={styles.cartIcon}>🛒</Text>
          {cartCount > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{cartCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Subtabs for discover feeds */}
      <View style={styles.tabContainer}>
        {(['Artist', 'Artwork', 'Rating', 'Satisfaction'] as DiscoverTab[]).map(tab => {
          const isActive = activeTab === tab;
          let label: string = tab;
          if (tab === 'Satisfaction') label = 'Satisfaction 🛡️';
          return (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, isActive && styles.activeTab]}
              onPress={() => setActiveTab(tab)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, isActive && styles.activeTabText]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        {/* TAB 1: ARTIST LIST */}
        {activeTab === 'Artist' && (
          <View style={styles.tabSection}>
            <Text style={styles.sectionHeading}>Featured Master Artisans</Text>
            {MOCK_ARTISTS.map(artist => (
              <View key={artist.id} style={styles.artistCard}>
                <View style={styles.artistRow}>
                  <Image source={{ uri: artist.avatar }} style={styles.artistAvatar} />
                  <View style={styles.artistInfo}>
                    <Text style={styles.artistName}>{artist.name}</Text>
                    <Text style={styles.artistSpecialty}>{artist.specialty}</Text>
                    <Text style={styles.artistLoc}>📍 {artist.location}</Text>
                  </View>
                  <View style={styles.artistStats}>
                    <Text style={styles.artistRating}>★ {artist.rating}</Text>
                    <Text style={styles.artistSales}>{artist.sales} sales</Text>
                  </View>
                </View>
                <Text style={styles.artistBio}>{artist.bio}</Text>
                
                <TouchableOpacity 
                  style={styles.artistWorkBtn}
                  onPress={() => navigate('Home')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.artistWorkBtnText}>View Gallery Listings ({artist.listings})</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {/* TAB 2: ARTWORK LIST */}
        {activeTab === 'Artwork' && (
          <View style={styles.tabSection}>
            {/* Newly Uploaded */}
            <Text style={styles.sectionHeading}>✨ Newly Uploaded Masterpieces</Text>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalScroll}
              decelerationRate="fast"
            >
              {newlyUploaded.map(art => (
                <View key={art.id} style={styles.artCard}>
                  <TouchableOpacity onPress={() => navigate('Details', { artworkId: art.id })} activeOpacity={0.9}>
                    <Image source={{ uri: art.image }} style={styles.artImage} />
                  </TouchableOpacity>
                  <View style={styles.artInfo}>
                    <Text numberOfLines={1} style={styles.artTitle}>{art.title}</Text>
                    <Text style={styles.artArtist}>{art.artistName}</Text>
                    
                    <View style={styles.priceAddRow}>
                      <Text style={styles.artPrice}>₹{art.price.toLocaleString('en-IN')}</Text>
                      <TouchableOpacity 
                        style={styles.quickAddBtn}
                        onPress={() => handleAddToCart(art)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.quickAddText}>+ 🛒</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))}
            </ScrollView>

            {/* Trending */}
            <Text style={[styles.sectionHeading, { marginTop: Spacing.xl }]}>🔥 Trending Artworks</Text>
            <View style={styles.verticalGrid}>
              {trendingArtworks.map(art => (
                <View key={art.id} style={styles.gridCard}>
                  <TouchableOpacity onPress={() => navigate('Details', { artworkId: art.id })} activeOpacity={0.9}>
                    <Image source={{ uri: art.image }} style={styles.gridImage} />
                  </TouchableOpacity>
                  <View style={styles.gridInfo}>
                    <Text numberOfLines={1} style={styles.gridTitle}>{art.title}</Text>
                    <Text style={styles.gridArtist}>{art.artistName}</Text>
                    <View style={styles.priceAddRow}>
                      <Text style={styles.gridPrice}>₹{art.price.toLocaleString('en-IN')}</Text>
                      <TouchableOpacity 
                        style={styles.gridAddBtn}
                        onPress={() => handleAddToCart(art)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.gridAddText}>+ Cart</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* TAB 3: RATINGS & REVIEWS */}
        {activeTab === 'Rating' && (
          <View style={styles.tabSection}>
            <Text style={styles.sectionHeading}>Highest Collector Reviews</Text>
            {topRated.slice(0, 5).map(art => {
              // Create mock review text
              const review = MOCK_REVIEWS[0];
              return (
                <View key={art.id} style={styles.reviewCard}>
                  <View style={styles.reviewArtHeader}>
                    <Image source={{ uri: art.image }} style={styles.reviewArtImg} />
                    <View style={styles.reviewArtMeta}>
                      <Text style={styles.reviewArtTitle}>{art.title}</Text>
                      <Text style={styles.reviewArtistName}>by {art.artistName}</Text>
                      <Text style={styles.stars}>★ ★ ★ ★ ★ <Text style={styles.starNum}>5.0</Text></Text>
                    </View>
                  </View>
                  
                  <View style={styles.reviewBubble}>
                    <Text style={styles.reviewUser}>Verified Collector • Arjun Sharma</Text>
                    <Text style={styles.reviewText}>{review.comment}</Text>
                    <Text style={styles.reviewDate}>{review.createdAt}</Text>
                  </View>

                  <View style={styles.reviewActions}>
                    <Text style={styles.reviewPrice}>₹{art.price.toLocaleString('en-IN')}</Text>
                    <TouchableOpacity 
                      style={styles.buyReviewBtn}
                      onPress={() => navigate('Details', { artworkId: art.id })}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.buyReviewBtnText}>View Masterpiece ➔</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* TAB 4: SATISFACTION & GUARANTEES */}
        {activeTab === 'Satisfaction' && (
          <View style={styles.tabSection}>
            <View style={styles.satisfactionHero}>
              <Text style={styles.satHeroTitle}>🛡️ KalaSetu Authenticity Promise</Text>
              <Text style={styles.satHeroText}>
                We guarantee 100% genuine traditional artworks sourced directly from rural heritage artisans. Each piece undergoes quality checks and receives an physical security seal.
              </Text>
            </View>

            <View style={styles.qaPoint}>
              <Text style={styles.qaPointIcon}>🔬</Text>
              <View style={styles.qaPointContent}>
                <Text style={styles.qaPointTitle}>Material Verification</Text>
                <Text style={styles.qaPointText}>Organic colors made of leaves, seeds, and charcoal are chemically checked to ensure no artificial chemical sprays are used.</Text>
              </View>
            </View>

            <View style={styles.qaPoint}>
              <Text style={styles.qaPointIcon}>📜</Text>
              <View style={styles.qaPointContent}>
                <Text style={styles.qaPointTitle}>Physical Certificates</Text>
                <Text style={styles.qaPointText}>Every listing is shipped with an authenticity card signed by the master artisan containing a unique blockchain ledger serial code.</Text>
              </View>
            </View>

            <View style={styles.qaPoint}>
              <Text style={styles.qaPointIcon}>🤝</Text>
              <View style={styles.qaPointContent}>
                <Text style={styles.qaPointTitle}>Direct Artist Payouts</Text>
                <Text style={styles.qaPointText}>95% of consumer funds flow directly to artists. KalaSetu takes a flat 1.5% processing fee and 3.5% logistics handle to make art self-sustainable.</Text>
              </View>
            </View>

            <View style={styles.satisfactionQuoteCard}>
              <Text style={styles.quoteTitle}>What Collectors Say</Text>
              <Text style={styles.quoteBody}>
                "The authenticity transcript gives us complete confidence. Knowing my payment supports Sunita Devi directly makes the art feel truly special."
              </Text>
              <Text style={styles.quoteAuthor}>— Priya Iyer, Bengaluru</Text>
            </View>
          </View>
        )}

      </ScrollView>

      {/* Item Added Success Modal options popup */}
      <Modal
        visible={addedItemName !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setAddedItemName(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTick}>🛒</Text>
            <Text style={styles.modalTitleAlert}>Item Added to Cart</Text>
            <Text style={styles.modalItemName}>"{addedItemName}" has been successfully added.</Text>
            
            <View style={styles.modalButtonContainer}>
              <TouchableOpacity 
                style={styles.keepShoppingBtn} 
                onPress={() => setAddedItemName(null)}
              >
                <Text style={styles.keepShoppingText}>Keep Exploring</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.goCartBtn} 
                onPress={() => { setAddedItemName(null); navigate('Cart'); }}
              >
                <Text style={styles.goCartText}>Go to Cart ➔</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Tab Navigation Simulator */}
      <View style={styles.bottomTab}>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigate('Home')} activeOpacity={0.7}>
          <Text style={styles.tabIcon}>🏠</Text>
          <Text style={styles.tabLabel}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} activeOpacity={0.7}>
          <Text style={[styles.tabIcon, styles.activeTabIcon]}>🔍</Text>
          <Text style={[styles.tabLabel, styles.activeTabLabel]}>Discover</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} activeOpacity={0.7}>
          <Text style={styles.tabIcon}>Saved</Text>
          <Text style={styles.tabLabel}>Saved</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={handleLogout} activeOpacity={0.7}>
          <Text style={styles.tabIcon}>👤</Text>
          <Text style={styles.tabLabel}>Logout</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xxl + 10,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderColor: Colors.border,
  },
  headerTitleContainer: {
    flexDirection: 'column',
  },
  headerTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h2,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  headerSubtitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  cartBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartIcon: {
    fontSize: 20,
  },
  cartBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: Colors.primary,
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadgeText: {
    fontFamily: Typography.families.sans,
    color: Colors.white,
    fontSize: 10,
    fontWeight: Typography.weights.bold,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xs,
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  activeTab: {
    borderBottomWidth: 3,
    borderColor: Colors.primary,
  },
  tabText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  activeTabText: {
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  scrollContent: {
    paddingBottom: 90,
  },
  tabSection: {
    padding: Spacing.xl,
  },
  sectionHeading: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.md,
  },
  artistCard: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  artistRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  artistAvatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: Colors.inputBg,
  },
  artistInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  artistName: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  artistSpecialty: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.primary,
  },
  artistLoc: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  artistStats: {
    alignItems: 'flex-end',
  },
  artistRating: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.goldStar,
  },
  artistSales: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  artistBio: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginTop: Spacing.md,
    marginBottom: Spacing.md,
  },
  artistWorkBtn: {
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: Spacing.borderRadiusMd,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
  },
  artistWorkBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  horizontalScroll: {
    paddingRight: Spacing.xl,
  },
  artCard: {
    width: 170,
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: Spacing.md,
    overflow: 'hidden',
  },
  artImage: {
    width: '100%',
    height: 120,
    backgroundColor: Colors.inputBg,
  },
  artInfo: {
    padding: Spacing.md,
  },
  artTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  artArtist: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  priceAddRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  artPrice: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  quickAddBtn: {
    backgroundColor: Colors.primary,
    width: 34,
    height: 26,
    borderRadius: Spacing.borderRadiusSm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddText: {
    color: Colors.white,
    fontSize: 10,
    fontWeight: 'bold',
  },
  verticalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  gridCard: {
    width: '48%',
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.lg,
    overflow: 'hidden',
  },
  gridImage: {
    width: '100%',
    height: 120,
    backgroundColor: Colors.inputBg,
  },
  gridInfo: {
    padding: Spacing.md,
  },
  gridTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  gridArtist: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  gridPrice: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  gridAddBtn: {
    backgroundColor: Colors.secondary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Spacing.borderRadiusSm,
  },
  gridAddText: {
    color: Colors.white,
    fontSize: 9,
    fontWeight: 'bold',
  },
  reviewCard: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  reviewArtHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reviewArtImg: {
    width: 60,
    height: 60,
    borderRadius: Spacing.borderRadiusMd,
    backgroundColor: Colors.inputBg,
  },
  reviewArtMeta: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  reviewArtTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  reviewArtistName: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  stars: {
    color: Colors.goldStar,
    fontSize: 12,
  },
  starNum: {
    color: Colors.textSecondary,
    fontWeight: 'normal',
    fontSize: 10,
  },
  reviewBubble: {
    backgroundColor: Colors.background,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.md,
    marginTop: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  reviewUser: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  reviewText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  reviewDate: {
    fontFamily: Typography.families.sans,
    fontSize: 8,
    color: Colors.textMuted,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  reviewActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.md,
    borderTopWidth: 0.5,
    borderTopColor: Colors.border,
    paddingTop: Spacing.md,
  },
  reviewPrice: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  buyReviewBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Spacing.borderRadiusMd,
  },
  buyReviewBtnText: {
    color: Colors.white,
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.bold,
  },
  satisfactionHero: {
    backgroundColor: '#EEF6F2',
    borderColor: '#C8E6D5',
    borderWidth: 1,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    marginBottom: Spacing.xl,
  },
  satHeroTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body + 2,
    fontWeight: Typography.weights.bold,
    color: Colors.success,
    marginBottom: Spacing.sm,
  },
  satHeroText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: '#0E8A5E',
    lineHeight: 20,
  },
  qaPoint: {
    flexDirection: 'row',
    marginBottom: Spacing.lg,
  },
  qaPointIcon: {
    fontSize: 24,
    marginRight: Spacing.md,
    marginTop: 2,
  },
  qaPointContent: {
    flex: 1,
  },
  qaPointTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: 2,
  },
  qaPointText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  satisfactionQuoteCard: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    marginTop: Spacing.md,
  },
  quoteTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.sm,
  },
  quoteBody: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    lineHeight: 18,
  },
  quoteAuthor: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.sm,
    textAlign: 'right',
  },
  bottomTab: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 70,
    backgroundColor: Colors.white,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: Colors.border,
    paddingBottom: Spacing.xs,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  tabIcon: {
    fontSize: 20,
    color: Colors.textMuted,
  },
  activeTabIcon: {
    color: Colors.primary,
  },
  tabLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    color: Colors.textMuted,
    marginTop: 2,
    fontWeight: Typography.weights.medium,
  },
  activeTabLabel: {
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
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
  }
});
