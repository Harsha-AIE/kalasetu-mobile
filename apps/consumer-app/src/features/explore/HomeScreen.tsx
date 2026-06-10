import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Image, Dimensions, Modal, SafeAreaView } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { MOCK_ARTWORKS } from '../../../../../shared/src/utils/mockData';
import { useCartStore, useUserStore } from '../../store';
import { useAppNavigation } from '../../navigation';

const { width } = Dimensions.get('window');

// Enrich mock artworks in consumer side to include rating and sales numbers
const ENRICHED_ARTWORKS = MOCK_ARTWORKS.map((art, idx) => {
  const rating = 4.5 + (idx % 5) * 0.1; // 4.5, 4.6, 4.7, 4.8, 4.9
  const sales = 5 + (idx * 4) % 35; // 5 to 39 sales
  return {
    ...art,
    rating,
    sales
  };
});

export const HomeScreen: React.FC = () => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [addedItemName, setAddedItemName] = useState<string | null>(null);
  
  const user = useUserStore(state => state.user);
  const logout = useUserStore(state => state.logout);
  const cartItems = useCartStore(state => state.items);
  const addToCart = useCartStore(state => state.addToCart);
  const { navigate, reset } = useAppNavigation();

  // Dynamic Categories list fetched from existing artwork portfolio database
  const uniqueCategories = Array.from(new Set(ENRICHED_ARTWORKS.map(art => art.category)));
  const categories = [
    { name: 'All', icon: '🎨' },
    ...uniqueCategories.map(cat => {
      let icon = '🖌️';
      if (cat === 'Traditional') icon = '🔱';
      if (cat === 'Contemporary') icon = '✒️';
      if (cat === 'Folk Art') icon = '🦚';
      if (cat === 'Digital Art') icon = '💻';
      if (cat === 'Mural') icon = '🧱';
      if (cat === 'Abstract') icon = '🌀';
      return { name: cat, icon };
    })
  ];

  // Filtering based on search and category
  const filteredArtworks = ENRICHED_ARTWORKS.filter(art => {
    const matchesSearch = art.title.toLowerCase().includes(search.toLowerCase()) || 
                          art.artistName.toLowerCase().includes(search.toLowerCase());
    const matchesCat = selectedCategory === 'All' || art.category === selectedCategory;
    return matchesSearch && matchesCat && art.status === 'live';
  });

  // Algorithm: filter for artworks with rating >= 4.7 and sales >= 12
  const featuredArtworks = ENRICHED_ARTWORKS.filter(art => art.rating >= 4.7 && art.sales >= 12 && art.status === 'live');
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const handleLogout = () => {
    logout();
    reset('Login');
  };

  const handleAddToCart = (artwork: any) => {
    addToCart(artwork);
    setAddedItemName(artwork.title);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.userSection}>
          <Image 
            source={{ uri: user?.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80' }} 
            style={styles.avatar} 
          />
          <View style={styles.userInfo}>
            <Text style={styles.greetingText}>Namaste,</Text>
            <Text style={styles.usernameText}>{user?.name || 'Arjun Sharma'}</Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity 
            style={styles.headerBtn} 
            onPress={() => navigate('Cart')}
            activeOpacity={0.8}
          >
            <Text style={styles.headerBtnIcon}>🛒</Text>
            {cartCount > 0 && (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{cartCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Search */}
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Text style={styles.searchIcon}>🔍</Text>
            <TextInput
              placeholder="Search for Indian masterpieces"
              placeholderTextColor={Colors.textMuted}
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
            />
          </View>
        </View>

        {/* Featured Slider - Rating/Sales Algorithm */}
        {selectedCategory === 'All' && search === '' && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Featured Artworks</Text>
                <Text style={styles.sectionSubtitle}>🔥 Top Rated & High Sales Collectors Choice</Text>
              </View>
            </View>
            
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              snapToInterval={width * 0.76 + Spacing.md}
              decelerationRate="fast"
              contentContainerStyle={styles.featuredScroll}
            >
              {featuredArtworks.map(art => (
                <View key={art.id} style={styles.featuredCard}>
                  <TouchableOpacity onPress={() => navigate('Details', { artworkId: art.id })} activeOpacity={0.9}>
                    <Image source={{ uri: art.image }} style={styles.featuredImage} />
                  </TouchableOpacity>
                  
                  {/* Badges */}
                  <View style={styles.featuredBadgeRow}>
                    <View style={styles.ratingBadge}>
                      <Text style={styles.badgeText}>★ {art.rating.toFixed(1)}</Text>
                    </View>
                    <View style={styles.salesBadge}>
                      <Text style={styles.badgeText}>{art.sales} sold</Text>
                    </View>
                  </View>

                  <View style={styles.featuredInfo}>
                    <Text style={styles.featuredTitle}>{art.title}</Text>
                    <Text style={styles.featuredArtist}>by {art.artistName}</Text>
                    
                    <View style={styles.featuredFooter}>
                      <Text style={styles.featuredPrice}>₹{art.price.toLocaleString('en-IN')}</Text>
                      <TouchableOpacity 
                        style={styles.featuredAddBtn}
                        onPress={() => handleAddToCart(art)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.featuredAddBtnText}>+ Add to Cart</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Categories Grid */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionHeading}>Shop by Category</Text>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesScroll}
          >
            {categories.map(cat => {
              const isActive = selectedCategory === cat.name;
              return (
                <TouchableOpacity
                  key={cat.name}
                  style={[styles.categoryCircleCard, isActive && styles.activeCategoryCard]}
                  onPress={() => setSelectedCategory(cat.name)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.circleIcon, isActive && styles.activeCircleIcon]}>
                    <Text style={styles.catEmoji}>{cat.icon}</Text>
                  </View>
                  <Text style={[styles.categoryText, isActive && styles.activeCategoryText]}>
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Curated Grid */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionHeading}>Curated Explore Feed</Text>
          <View style={styles.masonryGrid}>
            {filteredArtworks.length === 0 ? (
              <View style={styles.emptyFeed}>
                <Text style={styles.emptyFeedText}>No artworks found in this category.</Text>
              </View>
            ) : (
              filteredArtworks.map(art => (
                <View key={art.id} style={styles.gridCard}>
                  <TouchableOpacity 
                    onPress={() => navigate('Details', { artworkId: art.id })}
                    activeOpacity={0.9}
                  >
                    <Image source={{ uri: art.image }} style={styles.gridImage} />
                  </TouchableOpacity>

                  {art.authentic && (
                    <View style={styles.authenticBadge}>
                      <Text style={styles.authenticBadgeText}>★ CERTIFIED</Text>
                    </View>
                  )}

                  <View style={styles.gridInfo}>
                    <Text numberOfLines={1} style={styles.gridTitle}>{art.title}</Text>
                    <Text style={styles.gridArtist}>{art.artistName}</Text>
                    
                    <View style={styles.ratingRow}>
                      <Text style={styles.gridRating}>★ {art.rating.toFixed(1)}</Text>
                      <Text style={styles.gridSales}>({art.sales} sold)</Text>
                    </View>

                    <View style={styles.gridFooter}>
                      <Text style={styles.gridPrice}>₹{art.price.toLocaleString('en-IN')}</Text>
                      <TouchableOpacity 
                        style={styles.gridCartBtn}
                        onPress={() => handleAddToCart(art)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.gridCartBtnText}>+ 🛒</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>

      {/* Success Modal options popup */}
      <Modal
        visible={addedItemName !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setAddedItemName(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTick}>🛒</Text>
            <Text style={styles.modalTitleAlert}>Added to Cart</Text>
            <Text style={styles.modalItemName}>"{addedItemName}" has been added to your shopping bag.</Text>
            
            <View style={styles.modalButtonContainer}>
              <TouchableOpacity 
                style={styles.keepShoppingBtn} 
                onPress={() => setAddedItemName(null)}
              >
                <Text style={styles.keepShoppingText}>Keep Shopping</Text>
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
        <TouchableOpacity style={styles.tabItem} activeOpacity={0.7}>
          <Text style={[styles.tabIcon, styles.activeTabIcon]}>🏠</Text>
          <Text style={[styles.tabLabel, styles.activeTabLabel]}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigate('Discover')} activeOpacity={0.7}>
          <Text style={styles.tabIcon}>🔍</Text>
          <Text style={styles.tabLabel}>Discover</Text>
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
  scrollContent: {
    paddingBottom: 90,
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
  userSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: Spacing.md,
  },
  userInfo: {
    justifyContent: 'center',
  },
  greetingText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
  },
  usernameText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  headerActions: {
    flexDirection: 'row',
  },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtnIcon: {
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
  searchContainer: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.xl,
    marginTop: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusMd,
    paddingHorizontal: Spacing.md,
    height: 52,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchIcon: {
    fontSize: 16,
    marginRight: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    color: Colors.textPrimary,
  },
  sectionContainer: {
    marginBottom: Spacing.xxl,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h2,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  sectionSubtitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  sectionHeading: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h2,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    paddingHorizontal: Spacing.xl,
    marginBottom: Spacing.md,
  },
  featuredScroll: {
    paddingLeft: Spacing.xl,
    paddingRight: Spacing.md,
  },
  featuredCard: {
    width: width * 0.76,
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    marginRight: Spacing.md,
    overflow: 'hidden',
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  featuredImage: {
    width: '100%',
    height: 180,
    backgroundColor: Colors.inputBg,
  },
  featuredBadgeRow: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    flexDirection: 'row',
  },
  ratingBadge: {
    backgroundColor: 'rgba(235, 163, 62, 0.95)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Spacing.borderRadiusSm,
    marginRight: Spacing.xs,
  },
  salesBadge: {
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Spacing.borderRadiusSm,
  },
  badgeText: {
    color: Colors.white,
    fontSize: 9,
    fontWeight: 'bold',
    fontFamily: Typography.families.sans,
  },
  featuredInfo: {
    padding: Spacing.lg,
  },
  featuredTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: 2,
  },
  featuredArtist: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  featuredFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  featuredPrice: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  featuredAddBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Spacing.borderRadiusMd,
  },
  featuredAddBtnText: {
    color: Colors.white,
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    fontWeight: Typography.weights.bold,
  },
  categoriesScroll: {
    paddingLeft: Spacing.xl,
    paddingRight: Spacing.md,
  },
  categoryCircleCard: {
    alignItems: 'center',
    marginRight: Spacing.xl,
    width: 80,
  },
  circleIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  activeCategoryCard: {},
  activeCircleIcon: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  catEmoji: {
    fontSize: 22,
  },
  categoryText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
    textAlign: 'center',
  },
  activeCategoryText: {
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  masonryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
  },
  gridCard: {
    width: '48%',
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    marginBottom: Spacing.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 2,
  },
  gridImage: {
    width: '100%',
    height: 140,
    backgroundColor: Colors.inputBg,
  },
  authenticBadge: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    backgroundColor: 'rgba(14, 138, 94, 0.95)',
    borderRadius: Spacing.borderRadiusSm,
    paddingHorizontal: Spacing.xs * 1.5,
    paddingVertical: 2,
  },
  authenticBadgeText: {
    fontFamily: Typography.families.sans,
    fontSize: 8,
    fontWeight: Typography.weights.bold,
    color: Colors.white,
  },
  gridInfo: {
    padding: Spacing.md,
  },
  gridTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: 2,
  },
  gridArtist: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  gridRating: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    color: Colors.goldStar,
    fontWeight: Typography.weights.bold,
  },
  gridSales: {
    fontFamily: Typography.families.sans,
    fontSize: 9,
    color: Colors.textMuted,
    marginLeft: 3,
  },
  gridFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  gridPrice: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  gridCartBtn: {
    backgroundColor: Colors.secondary,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridCartBtnText: {
    color: Colors.white,
    fontSize: 12,
  },
  emptyFeed: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxl,
  },
  emptyFeedText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    color: Colors.textSecondary,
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
