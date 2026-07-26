import React from 'react';
import { View, Text, StyleSheet, ScrollView, Image, TouchableOpacity, SafeAreaView } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { useOrderStore, useUserStore } from '../../store';
import { useAppNavigation } from '../../navigation';

export const OrdersListScreen: React.FC = () => {
  const { navigate } = useAppNavigation();
  const orders = useOrderStore(state => state.orders);
  const logout = useUserStore(state => state.logout);

  return (
    <View style={styles.container}>
      {/* Header */}
      <SafeAreaView style={styles.safeHeader}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My Orders</Text>
        </View>
      </SafeAreaView>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {orders.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📦</Text>
            <Text style={styles.emptyTitle}>No Orders Yet</Text>
            <Text style={styles.emptyDesc}>When you purchase a masterpiece, it will appear here.</Text>
            <TouchableOpacity style={styles.exploreBtn} onPress={() => navigate('Discover')} activeOpacity={0.8}>
              <Text style={styles.exploreBtnText}>Explore Artworks</Text>
            </TouchableOpacity>
          </View>
        ) : (
          orders.map((order, idx) => (
            <TouchableOpacity 
              key={idx} 
              style={styles.orderCard}
              onPress={() => navigate('TrackOrder', { orderId: order.id })}
              activeOpacity={0.9}
            >
              <Image source={{ uri: order.artworkImage }} style={styles.orderImage} resizeMode="contain" />
              <View style={styles.orderInfo}>
                <Text style={styles.orderNum}>#{order.orderNumber}</Text>
                <Text numberOfLines={1} style={styles.orderTitle}>{order.artworkTitle}</Text>
                <View style={styles.row}>
                  <Text style={styles.orderDate}>{order.date}</Text>
                  <Text style={styles.orderPrice}>₹{order.price.toLocaleString('en-IN')}</Text>
                </View>
                <Text style={styles.orderStatus}>Status: {order.status}</Text>
              </View>
              <Text style={styles.arrowIcon}>▶</Text>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Bottom Nav Simulation */}
      <View style={styles.bottomTab}>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigate('Home')} activeOpacity={0.7}>
          <Text style={styles.tabIcon}>🏠</Text>
          <Text style={styles.tabLabel}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigate('Discover')} activeOpacity={0.7}>
          <Text style={styles.tabIcon}>🔍</Text>
          <Text style={styles.tabLabel}>Discover</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} activeOpacity={0.7}>
          <Text style={[styles.tabIcon, styles.activeTabIcon]}>📦</Text>
          <Text style={[styles.tabLabel, styles.activeTabLabel]}>Orders</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={logout} activeOpacity={0.7}>
          <Text style={styles.tabIcon}>🚪</Text>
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
  safeHeader: {
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderColor: Colors.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.md,
    height: 56,
  },
  headerTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  scrollContent: {
    padding: Spacing.xl,
    paddingBottom: 95,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: Spacing.lg,
  },
  emptyTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.sm,
  },
  emptyDesc: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  exploreBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: Spacing.borderRadiusMd,
  },
  exploreBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.white,
  },
  orderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 2,
  },
  orderImage: {
    width: 60,
    height: 60,
    borderRadius: Spacing.borderRadiusMd,
    backgroundColor: Colors.inputBg,
  },
  orderInfo: {
    flex: 1,
    marginLeft: Spacing.md,
    justifyContent: 'center',
  },
  orderNum: {
    fontFamily: Typography.families.sans,
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: Colors.textMuted,
    letterSpacing: 1,
    marginBottom: 2,
  },
  orderTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  orderDate: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    color: Colors.textSecondary,
  },
  orderPrice: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  orderStatus: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    color: Colors.textSecondary,
    textTransform: 'capitalize',
  },
  arrowIcon: {
    fontSize: 12,
    color: Colors.textMuted,
    marginRight: Spacing.xs,
    marginLeft: Spacing.sm,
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
