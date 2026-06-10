import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Dimensions } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Badge } from '../../components/Badge';
import { usePortfolioStore, useArtistOrderStore, useArtistAuthStore, useFinanceStore } from '../../store';
import { useAppNavigation } from '../../navigation';

const { width } = Dimensions.get('window');

export const DashboardScreen: React.FC = () => {
  const artistName = useArtistAuthStore((state: any) => state.artistName);
  const logout = useArtistAuthStore((state: any) => state.logout);
  
  const { artworks, stats } = usePortfolioStore();
  const orders = useArtistOrderStore((state: any) => state.orders);
  const { balance, pendingBalance } = useFinanceStore();
  
  const { navigate, reset } = useAppNavigation();

  const activeOrders = orders.filter((ord: any) => ord.status !== 'delivered');

  const handleLogout = () => {
    logout();
    reset('Login');
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerBrand}>KalaSetu</Text>
          <Text style={styles.headerBrandSub}>Artist Portal</Text>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity style={styles.headerBtn} activeOpacity={0.8}>
            <Text style={styles.headerBtnIcon}>🔔</Text>
            <View style={styles.notificationDot} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.headerBtn, { marginLeft: Spacing.sm }]} onPress={handleLogout} activeOpacity={0.8}>
            <Text style={styles.headerBtnIcon}>🚪</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        {/* 1. TOP HIGHLIGHTED EARNINGS CARD */}
        <View style={styles.earningsContainer}>
          <View style={styles.earningsCard}>
            <View style={styles.earningsTopRow}>
              <View>
                <Text style={styles.earningsLabel}>LIFETIME EARNINGS</Text>
                <Text style={styles.earningsValue}>₹{stats.earnings.toLocaleString('en-IN')}</Text>
              </View>
              <TouchableOpacity 
                style={styles.detailsBtn} 
                onPress={() => navigate('EarningsPayouts')}
                activeOpacity={0.8}
              >
                <Text style={styles.detailsBtnText}>View Ledger ➔</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.earningsDivider} />

            <View style={styles.earningsBottomRow}>
              <View style={styles.earningsSubCol}>
                <Text style={styles.earningsSubLabel}>Available Balance</Text>
                <Text style={styles.earningsSubValue}>₹{balance.toLocaleString('en-IN')}</Text>
              </View>
              <View style={styles.earningsVerticalDivider} />
              <View style={styles.earningsSubCol}>
                <Text style={styles.earningsSubLabel}>Pending Payouts</Text>
                <Text style={[styles.earningsSubValue, { color: Colors.primary }]}>
                  ₹{pendingBalance.toLocaleString('en-IN')}
                </Text>
              </View>
            </View>
            
            <View style={styles.payoutNoticeCard}>
              <Text style={styles.payoutNoticeText}>
                ℹ️ Payouts are credited weekly every Monday (7 days after delivery).
              </Text>
            </View>
          </View>
        </View>

        {/* 2. ARTIST PROFILE CARD */}
        <View style={styles.sectionContainer}>
          <View style={styles.profileCard}>
            <View style={styles.profileHeader}>
              <View style={styles.avatarWrapper}>
                <Image 
                  source={{ uri: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80' }} 
                  style={styles.avatar} 
                />
                <View style={styles.onlineIndicator} />
              </View>
              <View style={styles.profileInfo}>
                <Text style={styles.artistName}>{artistName}</Text>
                <Text style={styles.artistTitle}>Master Folk Artisan</Text>
                
                <View style={styles.statsRow}>
                  <View style={styles.statBlock}>
                    <Text style={styles.statNumber}>{stats.listingsCount}</Text>
                    <Text style={styles.statLabel}>Listings</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statBlock}>
                    <Text style={styles.statNumber}>★ 4.9</Text>
                    <Text style={styles.statLabel}>Rating</Text>
                  </View>
                </View>
              </View>
            </View>

            <Text style={styles.bioText}>
              Traditional Madhubani artisan with 15+ years experience. Dedicated to preserving ancient Mithila painting styles and translating heritage folklore into premium modern canvas collections.
            </Text>

            {/* Profile Tags */}
            <View style={styles.profileTagsContainer}>
              <View style={styles.profileTag}>
                <Text style={styles.profileTagText}>📍 Madhubani, Bihar</Text>
              </View>
              <View style={styles.profileTag}>
                <Text style={styles.profileTagText}>🗣️ Hindi, Maithili</Text>
              </View>
              <View style={styles.profileTag}>
                <Text style={styles.profileTagText}>🎨 Folk, Traditional</Text>
              </View>
            </View>
          </View>
        </View>

        {/* 3. MY ARTWORKS HORIZONTAL SLIDING CAROUSEL */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>My Artworks</Text>
            <TouchableOpacity onPress={() => navigate('ArtworkGallery')} activeOpacity={0.7}>
              <Text style={styles.viewAllText}>View All ➔</Text>
            </TouchableOpacity>
          </View>

          <ScrollView 
            horizontal 
            pagingEnabled={false}
            showsHorizontalScrollIndicator={false}
            snapToInterval={width - 50 + Spacing.md}
            decelerationRate="fast"
            contentContainerStyle={styles.carouselContainer}
          >
            {artworks.slice(0, 6).map((art: any) => (
              <View key={art.id} style={styles.carouselCard}>
                <Image source={{ uri: art.image }} style={styles.carouselImage} />
                
                {/* Transparent Description Glassy Overlay */}
                <View style={styles.glassyOverlay}>
                  <View style={styles.overlayTextRow}>
                    <Text numberOfLines={1} style={styles.overlayTitle}>{art.title}</Text>
                    <Text style={styles.overlayPrice}>₹{art.price.toLocaleString('en-IN')}</Text>
                  </View>
                  <View style={styles.overlayMetaRow}>
                    <Text style={styles.overlayCategory}>{art.category} • {art.dimensions}</Text>
                    <View style={styles.certBadge}>
                      <Text style={styles.certBadgeText}>🛡️ KS-Certified Authentic</Text>
                    </View>
                  </View>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* 4. ACTIONS / BUTTON LAYOUT ON HOME PAGE */}
        <View style={[styles.sectionContainer, { paddingHorizontal: Spacing.xl }]}>
          <Text style={styles.sectionTitle}>Manage Studio</Text>
          
          <View style={styles.actionsGrid}>
            {/* My Orders Button */}
            <TouchableOpacity 
              style={styles.actionCard}
              onPress={() => navigate('MyOrders')}
              activeOpacity={0.9}
            >
              <View style={styles.actionIconContainer}>
                <Text style={styles.actionIcon}>📦</Text>
                {activeOrders.length > 0 && (
                  <View style={styles.actionBadge}>
                    <Text style={styles.actionBadgeText}>{activeOrders.length}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.actionTitle}>My Orders</Text>
              <Text style={styles.actionSubtitle}>{activeOrders.length} active shipments</Text>
            </TouchableOpacity>

            {/* Upload New Artwork Button */}
            <TouchableOpacity 
              style={[styles.actionCard, { backgroundColor: Colors.primaryLight, borderColor: Colors.primary }]}
              onPress={() => navigate('UploadArtwork')}
              activeOpacity={0.9}
            >
              <View style={[styles.actionIconContainer, { backgroundColor: Colors.primary }]}>
                <Text style={[styles.actionIcon, { color: Colors.white }]}>➕</Text>
              </View>
              <Text style={[styles.actionTitle, { color: Colors.secondary }]}>Upload Artwork</Text>
              <Text style={styles.actionSubtitle}>Add new craft listing</Text>
            </TouchableOpacity>

            {/* Earnings Button */}
            <TouchableOpacity 
              style={styles.actionCard}
              onPress={() => navigate('EarningsPayouts')}
              activeOpacity={0.9}
            >
              <View style={styles.actionIconContainer}>
                <Text style={styles.actionIcon}>💼</Text>
              </View>
              <Text style={styles.actionTitle}>Earnings & Ledger</Text>
              <Text style={styles.actionSubtitle}>Manage payouts & sales</Text>
            </TouchableOpacity>

            {/* Help & Support Button */}
            <TouchableOpacity 
              style={styles.actionCard}
              onPress={() => navigate('HelpSupport')}
              activeOpacity={0.9}
            >
              <View style={styles.actionIconContainer}>
                <Text style={styles.actionIcon}>💬</Text>
              </View>
              <Text style={styles.actionTitle}>Help & Support</Text>
              <Text style={styles.actionSubtitle}>Contact KalaSetu admin</Text>
            </TouchableOpacity>
          </View>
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
  scrollContent: {
    paddingBottom: 40,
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
  headerBrand: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h2,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  headerBrandSub: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  headerBtnIcon: {
    fontSize: 18,
  },
  notificationDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: Colors.primary,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  earningsContainer: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  earningsCard: {
    backgroundColor: Colors.secondary,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  earningsTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  earningsLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    fontWeight: Typography.weights.bold,
    color: Colors.textMuted,
    letterSpacing: 1,
  },
  earningsValue: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.logo - 2,
    fontWeight: Typography.weights.bold,
    color: Colors.white,
    marginTop: Spacing.xs,
  },
  detailsBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Spacing.borderRadiusRound,
  },
  detailsBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  earningsDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginVertical: Spacing.md + 2,
  },
  earningsBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  earningsSubCol: {
    flex: 1,
  },
  earningsSubLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textMuted,
  },
  earningsSubValue: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.white,
    marginTop: 2,
  },
  earningsVerticalDivider: {
    width: 1,
    height: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginHorizontal: Spacing.md,
  },
  payoutNoticeCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: Spacing.borderRadiusSm,
    padding: Spacing.sm,
    marginTop: Spacing.md,
  },
  payoutNoticeText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: '#D1CDCA',
    lineHeight: 14,
  },
  sectionContainer: {
    marginBottom: Spacing.xxl,
  },
  profileCard: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    marginHorizontal: Spacing.xl,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 2,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: Colors.inputBg,
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: Colors.success,
    borderWidth: 2,
    borderColor: Colors.white,
  },
  profileInfo: {
    marginLeft: Spacing.lg,
    flex: 1,
  },
  artistName: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h2,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  artistTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  statBlock: {
    alignItems: 'center',
    paddingRight: Spacing.md,
  },
  statNumber: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  statLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    color: Colors.textMuted,
    marginTop: 1,
  },
  statDivider: {
    width: 1,
    height: 20,
    backgroundColor: Colors.border,
    marginRight: Spacing.md,
  },
  bioText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: Spacing.md,
  },
  profileTagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  profileTag: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusSm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    marginRight: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  profileTagText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.semibold,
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
  viewAllText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  carouselContainer: {
    paddingLeft: Spacing.xl,
    paddingRight: Spacing.md,
  },
  carouselCard: {
    width: width - 50,
    height: 240,
    borderRadius: Spacing.borderRadiusLg,
    marginRight: Spacing.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
    position: 'relative',
  },
  carouselImage: {
    width: '100%',
    height: '100%',
    backgroundColor: Colors.inputBg,
  },
  glassyOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(28, 27, 31, 0.78)', // High density dark glass-morphism style overlay
    padding: Spacing.md + 2,
    borderTopLeftRadius: Spacing.borderRadiusMd,
    borderTopRightRadius: Spacing.borderRadiusMd,
  },
  overlayTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  overlayTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body + 2,
    fontWeight: Typography.weights.bold,
    color: Colors.white,
    flex: 0.7,
  },
  overlayPrice: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body + 2,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  overlayMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  overlayCategory: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: '#D1CDCA',
  },
  certBadge: {
    backgroundColor: 'rgba(14, 138, 94, 0.3)',
    borderColor: Colors.success,
    borderWidth: 0.5,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Spacing.borderRadiusSm,
  },
  certBadgeText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    color: '#86E3C0',
    fontWeight: Typography.weights.bold,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: Spacing.md,
  },
  actionCard: {
    width: '48%',
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.md + 2,
    marginBottom: Spacing.md,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.01,
    shadowRadius: 4,
    elevation: 1.5,
  },
  actionIconContainer: {
    width: 44,
    height: 44,
    borderRadius: Spacing.borderRadiusMd,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    position: 'relative',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actionIcon: {
    fontSize: 20,
    color: Colors.secondary,
  },
  actionBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: Colors.danger,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBadgeText: {
    color: Colors.white,
    fontSize: 10,
    fontWeight: 'bold',
  },
  actionTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: 2,
  },
  actionSubtitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
  }
});
