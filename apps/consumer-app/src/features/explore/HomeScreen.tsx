import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Image, Dimensions } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { MOCK_ARTWORKS } from '../../../../../shared/src/utils/mockData';
import { useCartStore, useUserStore } from '../../store';
import { useAppNavigation } from '../../navigation';

const { width } = Dimensions.get('window');

export const HomeScreen: React.FC = () => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | 'Traditional' | 'Contemporary' | 'Folk Art' | 'Digital Art'>('All');
  
  const user = useUserStore(state => state.user);
  const logout = useUserStore(state => state.logout);
  const cartItems = useCartStore(state => state.items);
  const { navigate, reset } = useAppNavigation();

  // Categories metadata
  const categories = [
    { name: 'All', icon: '🎨' },
    { name: 'Traditional', icon: '🔱' },
    { name: 'Contemporary', icon: '✒️' },
    { name: 'Folk Art', icon: '🦚' },
    { name: 'Digital Art', icon: '💻' }
  ] as const;

  // Filter logic
  const filteredArtworks = MOCK_ARTWORKS.filter(art => {
    const matchesSearch = art.title.toLowerCase().includes(search.toLowerCase()) || 
                          art.artistName.toLowerCase().includes(search.toLowerCase());
    const matchesCat = selectedCategory === 'All' || art.category === selectedCategory;
    return matchesSearch && matchesCat && art.status === 'live';
  });

  const featuredArtworks = MOCK_ARTWORKS.filter(art => art.price >= 15000 && art.status === 'live');
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const handleLogout = () => {
    logout();
    reset('Login');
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
            <Text style={styles.usernameText}>{user?.name || 'Guest User'}</Text>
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
          <TouchableOpacity style={styles.filterBtn} activeOpacity={0.8}>
            <Text style={styles.filterIcon}>⚙️</Text>
          </TouchableOpacity>
        </View>

        {/* Featured Slider */}
        {selectedCategory === 'All' && search === '' && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Featured Artwork</Text>
              <TouchableOpacity activeOpacity={0.7}>
                <Text style={styles.viewAllText}>View All</Text>
              </TouchableOpacity>
            </View>
            
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              snapToInterval={width * 0.76 + Spacing.md}
              decelerationRate="fast"
              contentContainerStyle={styles.featuredScroll}
            >
              {featuredArtworks.map(art => (
                <TouchableOpacity 
                  key={art.id} 
                  style={styles.featuredCard}
                  onPress={() => navigate('Details', { artworkId: art.id })}
                  activeOpacity={0.9}
                >
                  <Image source={{ uri: art.image }} style={styles.featuredImage} />
                  <View style={styles.featuredInfo}>
                    <Text style={styles.featuredTitle}>{art.title}</Text>
                    <Text style={styles.featuredArtist}>{art.artistName}</Text>
                    <Text style={styles.featuredPrice}>₹{art.price.toLocaleString('en-IN')}</Text>
                  </View>
                  <View style={styles.heartBtn}>
                    <Text style={styles.heartIcon}>❤️</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Categories Grid */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Shop by Category</Text>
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
          <Text style={styles.sectionTitle}>Curated for You</Text>
          <View style={styles.masonryGrid}>
            {filteredArtworks.length === 0 ? (
              <View style={styles.emptyFeed}>
                <Text style={styles.emptyFeedText}>No artworks found in this category.</Text>
              </View>
            ) : (
              filteredArtworks.map(art => (
                <TouchableOpacity 
                  key={art.id} 
                  style={styles.gridCard}
                  onPress={() => navigate('Details', { artworkId: art.id })}
                  activeOpacity={0.9}
                >
                  <Image source={{ uri: art.image }} style={styles.gridImage} />
                  <View style={styles.gridInfo}>
                    <Text numberOfLines={1} style={styles.gridTitle}>{art.title}</Text>
                    <Text style={styles.gridArtist}>{art.artistName}</Text>
                    <Text style={styles.gridPrice}>₹{art.price.toLocaleString('en-IN')}</Text>
                  </View>
                  {art.authentic && (
                    <View style={styles.authenticBadge}>
                      <Text style={styles.authenticBadgeText}>★ AUTHENTIC</Text>
                    </View>
                  )}
                </TouchableOpacity>
              ))
            )}
          </View>
        </View>
      </ScrollView>

      {/* Tab Navigation Simulator */}
      <View style={styles.bottomTab}>
        <TouchableOpacity style={styles.tabItem} activeOpacity={0.7}>
          <Text style={[styles.tabIcon, styles.activeTabIcon]}>🏠</Text>
          <Text style={[styles.tabLabel, styles.activeTabLabel]}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} activeOpacity={0.7}>
          <Text style={styles.tabIcon}>🔍</Text>
          <Text style={styles.tabLabel}>Discover</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} activeOpacity={0.7}>
          <Text style={styles.tabIcon}>💚</Text>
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
  filterBtn: {
    width: 52,
    height: 52,
    borderRadius: Spacing.borderRadiusMd,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
  },
  filterIcon: {
    fontSize: 18,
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
    paddingHorizontal: Spacing.xl,
    marginBottom: Spacing.md,
  },
  viewAllText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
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
  featuredInfo: {
    padding: Spacing.lg,
  },
  featuredTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.xs,
  },
  featuredArtist: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  featuredPrice: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  heartBtn: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 20,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartIcon: {
    fontSize: 14,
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
  gridInfo: {
    padding: Spacing.md,
  },
  gridTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.xs,
  },
  gridArtist: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  gridPrice: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  authenticBadge: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    backgroundColor: 'rgba(14, 138, 94, 0.9)',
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
  activeTabIcon: {},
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
  }
});
