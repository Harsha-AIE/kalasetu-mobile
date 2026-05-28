import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Badge } from '../../components/Badge';
import { usePortfolioStore, useArtistOrderStore, useArtistAuthStore } from '../../store';
import { useAppNavigation } from '../../navigation';

export const DashboardScreen: React.FC = () => {
  const artistName = useArtistAuthStore((state: any) => state.artistName);
  const logout = useArtistAuthStore((state: any) => state.logout);
  
  const { artworks, stats } = usePortfolioStore();
  const orders = useArtistOrderStore((state: any) => state.orders);
  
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
        <View style={styles.artistSection}>
          <Image 
            source={{ uri: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100&auto=format&fit=crop&q=80' }} 
            style={styles.avatar} 
          />
          <View style={styles.artistInfo}>
            <Text style={styles.greetingText}>Namaste, {artistName}!</Text>
            <Text style={styles.welcomeSubtitle}>Welcome back to your studio.</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.headerBtn} activeOpacity={0.8}>
          <Text style={styles.headerBtnIcon}>🔔</Text>
          <View style={styles.notificationDot} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Quick Stats Grid */}
        <View style={styles.statsContainer}>
          <TouchableOpacity 
            style={styles.statCard} 
            onPress={() => navigate('EarningsPayouts')}
            activeOpacity={0.8}
          >
            <Text style={styles.statLabel}>Earnings</Text>
            <Text style={styles.statValue}>₹{(stats.earnings / 1000).toFixed(0)}k</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.statCard} 
            onPress={() => navigate('MyOrders')}
            activeOpacity={0.8}
          >
            <Text style={styles.statLabel}>Pending</Text>
            <Text style={[styles.statValue, { color: Colors.primary }]}>
              {stats.pendingCount.toString().padStart(2, '0')}
            </Text>
          </TouchableOpacity>

          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Listings</Text>
            <Text style={styles.statValue}>{stats.listingsCount}</Text>
          </View>
        </View>

        {/* Upload Button Call-To-Action */}
        <TouchableOpacity 
          style={styles.uploadCta} 
          onPress={() => navigate('UploadArtwork')}
          activeOpacity={0.9}
        >
          <Text style={styles.uploadCtaIcon}>➕</Text>
          <Text style={styles.uploadCtaText}>Upload New Artwork</Text>
        </TouchableOpacity>

        {/* Recent Orders List */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Orders</Text>
            <TouchableOpacity onPress={() => navigate('MyOrders')} activeOpacity={0.7}>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>

          {activeOrders.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No pending orders currently.</Text>
            </View>
          ) : (
            activeOrders.map((order: any) => (
              <TouchableOpacity 
                key={order.id} 
                style={styles.orderCard}
                onPress={() => navigate('MyOrders')}
                activeOpacity={0.8}
              >
                <Image source={{ uri: order.artworkImage }} style={styles.orderImage} />
                <View style={styles.orderInfo}>
                  <Text numberOfLines={1} style={styles.orderTitle}>{order.artworkTitle}</Text>
                  <Text style={styles.orderDate}>{order.date}</Text>
                </View>
                <View style={styles.orderRight}>
                  <Text style={styles.orderPrice}>₹{order.price.toLocaleString('en-IN')}</Text>
                  <Badge 
                    text={order.status === 'placed' ? 'Pending Collection' : order.status} 
                    type={order.status === 'placed' ? 'warning' : 'info'} 
                    style={styles.statusBadge}
                  />
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* My Artworks Gallery */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>My Artworks</Text>
            <TouchableOpacity style={styles.manageBtn} activeOpacity={0.7}>
              <Text style={styles.manageBtnText}>Manage</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.artworksGrid}>
            {artworks.map((art: any) => (
              <View key={art.id} style={styles.gridCard}>
                <Image source={{ uri: art.image }} style={styles.gridImage} />
                <View style={styles.gridInfo}>
                  <Text numberOfLines={1} style={styles.gridTitle}>{art.title}</Text>
                  <Text style={styles.gridViews}>{art.viewsDaily || 24} Views Today</Text>
                </View>
                <Badge 
                  text={art.status} 
                  type={art.status === 'live' ? 'success' : art.status === 'draft' ? 'muted' : 'warning'} 
                  style={styles.gridBadge}
                />
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Bottom Nav Simulation */}
      <View style={styles.bottomTab}>
        <TouchableOpacity style={styles.tabItem} activeOpacity={0.7}>
          <Text style={[styles.tabIcon, styles.activeTabIcon]}>📊</Text>
          <Text style={[styles.tabLabel, styles.activeTabLabel]}>Dashboard</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigate('MyOrders')} activeOpacity={0.7}>
          <Text style={styles.tabIcon}>📦</Text>
          <Text style={styles.tabLabel}>Orders</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigate('EarningsPayouts')} activeOpacity={0.7}>
          <Text style={styles.tabIcon}>💼</Text>
          <Text style={styles.tabLabel}>Finance</Text>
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
  artistSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: Spacing.md,
  },
  artistInfo: {
    justifyContent: 'center',
  },
  greetingText: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body + 2,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  welcomeSubtitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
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
  notificationDot: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: Colors.primary,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    marginTop: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  statCard: {
    width: '30%',
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  statLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.xs,
  },
  statValue: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h2,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  uploadCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: Spacing.borderRadiusLg,
    marginHorizontal: Spacing.xl,
    paddingVertical: Spacing.md + 2,
    marginBottom: Spacing.xxl,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  uploadCtaIcon: {
    fontSize: 16,
    color: Colors.white,
    marginRight: Spacing.sm,
  },
  uploadCtaText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.white,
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
  viewAllText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  manageBtn: {
    backgroundColor: Colors.inputBg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.borderRadiusSm * 1.5,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  manageBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.semibold,
  },
  emptyCard: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.xl,
    marginHorizontal: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
  },
  orderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.md,
    marginHorizontal: Spacing.xl,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  orderImage: {
    width: 48,
    height: 48,
    borderRadius: Spacing.borderRadiusSm * 1.5,
    backgroundColor: Colors.inputBg,
  },
  orderInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  orderTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  orderDate: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  orderRight: {
    alignItems: 'flex-end',
  },
  orderPrice: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  statusBadge: {
    paddingVertical: 1,
    paddingHorizontal: Spacing.xs * 1.5,
  },
  artworksGrid: {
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
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.xs,
  },
  gridViews: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
  },
  gridBadge: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    paddingHorizontal: Spacing.xs * 1.5,
    paddingVertical: 2,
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
  }
});
