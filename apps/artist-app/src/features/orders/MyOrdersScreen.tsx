import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Alert, SafeAreaView } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Badge } from '../../components/Badge';
import { useArtistOrderStore } from '../../store';
import { useAppNavigation } from '../../navigation';

type OrderTab = 'Pending' | 'In Transit' | 'Completed';

export const MyOrdersScreen: React.FC = () => {
  const { goBack, navigate } = useAppNavigation();
  const { orders, updateOrderStatus } = useArtistOrderStore();
  const [activeTab, setActiveTab] = useState<OrderTab>('Pending');

  // Filter orders by tab
  const filteredOrders = orders.filter((ord: any) => {
    if (activeTab === 'Pending') {
      return ord.status === 'placed' || ord.status === 'collected';
    } else if (activeTab === 'In Transit') {
      return ord.status === 'transit' || ord.status === 'out_for_delivery';
    } else {
      return ord.status === 'delivered';
    }
  });

  const handleUpdateStatus = (orderId: string, currentStatus: string) => {
    let nextStatus: 'placed' | 'collected' | 'transit' | 'out_for_delivery' | 'delivered';
    let alertMsg = '';
    
    if (currentStatus === 'placed') {
      nextStatus = 'collected';
      alertMsg = 'Has the courier collected this artwork from your studio?';
    } else if (currentStatus === 'collected') {
      nextStatus = 'transit';
      alertMsg = 'Are you ready to dispatch this package to the regional hub?';
    } else if (currentStatus === 'transit') {
      nextStatus = 'out_for_delivery';
      alertMsg = 'Mark this order out for local delivery?';
    } else {
      nextStatus = 'delivered';
      alertMsg = 'Confirm this order is successfully delivered to the collector?';
    }

    Alert.alert('Update Order Status', alertMsg, [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Confirm', 
        onPress: () => {
          updateOrderStatus(orderId, nextStatus);
          Alert.alert('Status Updated', `Order status updated to: ${nextStatus.toUpperCase()}`);
        } 
      }
    ]);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <SafeAreaView style={styles.safeHeader}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigate('Dashboard')} activeOpacity={0.8}>
            <Text style={styles.headerIcon}>◀</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Orders</Text>
          <View style={styles.headerEmpty} />
        </View>
      </SafeAreaView>

      {/* Tabs */}
      <View style={styles.tabContainer}>
        {(['Pending', 'In Transit', 'Completed'] as OrderTab[]).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.activeTab]}
            onPress={() => setActiveTab(tab)}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {filteredOrders.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📦</Text>
            <Text style={styles.emptyTitle}>No orders in {activeTab}</Text>
            <Text style={styles.emptySubtitle}>You will be notified once collectors purchase your active listings.</Text>
          </View>
        ) : (
          filteredOrders.map((order: any) => {
            const hasAction = order.status !== 'delivered';
            const actionText = 
              order.status === 'placed' ? 'Ready for Collection' :
              order.status === 'collected' ? 'Dispatch Package' :
              order.status === 'transit' ? 'Out for Delivery' : 'Mark Delivered';

            return (
              <View key={order.id} style={styles.orderCard}>
                <View style={styles.cardHeader}>
                  <View>
                    <Text style={styles.orderNumber}>#{order.orderNumber}</Text>
                    <Text style={styles.orderDate}>{order.date}</Text>
                  </View>
                  <Text style={styles.orderPrice}>₹{order.price.toLocaleString('en-IN')}</Text>
                </View>

                <View style={styles.cardBody}>
                  <Image source={{ uri: order.artworkImage }} style={styles.artworkImage} />
                  <View style={styles.orderDetailText}>
                    <Text numberOfLines={1} style={styles.artworkTitle}>{order.artworkTitle}</Text>
                    <Text style={styles.artworkSpecs}>Original authentic Madhubani hand-canvased art</Text>
                    
                    <View style={styles.statusRow}>
                      <Text style={styles.statusLabel}>STATUS:</Text>
                      <Badge 
                        text={order.status === 'placed' ? 'pending collection' : order.status} 
                        type={
                          order.status === 'placed' ? 'warning' :
                          order.status === 'delivered' ? 'success' : 'info'
                        } 
                      />
                    </View>
                  </View>
                </View>

                <View style={styles.cardActions}>
                  <TouchableOpacity style={styles.detailsBtn} activeOpacity={0.8}>
                    <Text style={styles.detailsBtnText}>View Details</Text>
                  </TouchableOpacity>
                  
                  {hasAction && (
                    <TouchableOpacity 
                      style={styles.actionBtn} 
                      onPress={() => handleUpdateStatus(order.id, order.status)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.actionBtnText}>{actionText} ➔</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Bottom Nav Simulation */}
      <View style={styles.bottomTab}>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigate('Dashboard')} activeOpacity={0.7}>
          <Text style={styles.tabIcon}>📊</Text>
          <Text style={styles.tabLabel}>Dashboard</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} activeOpacity={0.7}>
          <Text style={[styles.tabIcon, styles.activeTabIcon]}>📦</Text>
          <Text style={[styles.tabLabel, styles.activeTabLabel]}>Orders</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigate('EarningsPayouts')} activeOpacity={0.7}>
          <Text style={styles.tabIcon}>💼</Text>
          <Text style={styles.tabLabel}>Finance</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigate('Dashboard')} activeOpacity={0.7}>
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
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  activeTabText: {
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  scrollContent: {
    padding: Spacing.xl,
    paddingBottom: 90,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxl * 1.5,
  },
  emptyIcon: {
    fontSize: 52,
    marginBottom: Spacing.md,
  },
  emptyTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.xs,
  },
  emptySubtitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: Typography.lineHeights.bodySm,
    paddingHorizontal: Spacing.xl,
  },
  orderCard: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.lg,
    padding: Spacing.xl,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: Colors.border,
    paddingBottom: Spacing.md,
    marginBottom: Spacing.md,
  },
  orderNumber: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  orderDate: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  orderPrice: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  cardBody: {
    flexDirection: 'row',
    marginBottom: Spacing.lg,
  },
  artworkImage: {
    width: 64,
    height: 64,
    borderRadius: Spacing.borderRadiusMd,
    backgroundColor: Colors.inputBg,
  },
  orderDetailText: {
    flex: 1,
    marginLeft: Spacing.md,
    justifyContent: 'space-between',
  },
  artworkTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  artworkSpecs: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  statusLabel: {
    fontFamily: Typography.families.sans,
    fontSize: 9,
    fontWeight: Typography.weights.bold,
    color: Colors.textMuted,
    marginRight: Spacing.sm,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderColor: Colors.border,
    paddingTop: Spacing.md,
  },
  detailsBtn: {
    flex: 0.45,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderRadius: Spacing.borderRadiusSm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  detailsBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  actionBtn: {
    flex: 0.52,
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Spacing.borderRadiusSm,
  },
  actionBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.bold,
    color: Colors.white,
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
