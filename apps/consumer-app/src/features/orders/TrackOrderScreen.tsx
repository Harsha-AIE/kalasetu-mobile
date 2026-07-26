import React from 'react';
import { View, Text, StyleSheet, ScrollView, Image, TouchableOpacity, SafeAreaView, Linking } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { useOrderStore, useUserStore } from '../../store';
import { useAppNavigation } from '../../navigation';

export const TrackOrderScreen: React.FC = () => {
  const { params, navigate, goBack } = useAppNavigation();
  const orders = useOrderStore(state => state.orders);
  const logout = useUserStore(state => state.logout);

  const orderId = params?.orderId;
  const order = orders.find(ord => ord.id === orderId) || orders[0];

  const handleSupport = () => {
    if (order) Linking.openURL('mailto:support@kalasetu.org?subject=Support Request for Order ' + order.orderNumber);
  };

  if (!order) {
    return (
      <View style={styles.container}>
        <SafeAreaView style={styles.safeHeader}>
          <View style={styles.header}>
            <TouchableOpacity style={styles.backBtn} onPress={() => goBack()} activeOpacity={0.8}>
              <Text style={styles.headerIcon}>◀</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Order Not Found</Text>
            <View style={styles.headerEmpty} />
          </View>
        </SafeAreaView>
        <View style={[styles.scrollContent, { alignItems: 'center', justifyContent: 'center', flex: 1 }]}>
          <Text style={{ fontFamily: Typography.families.sans, fontSize: Typography.sizes.body, color: Colors.textMuted }}>
            We couldn't find this order.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <SafeAreaView style={styles.safeHeader}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => goBack()} activeOpacity={0.8}>
            <Text style={styles.headerIcon}>◀</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Order Status</Text>
          <View style={styles.headerEmpty} />
        </View>
      </SafeAreaView>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Order Details Banner */}
        <View style={styles.infoBanner}>
          <Text style={styles.bannerSubtitle}>ORDER ID</Text>
          <Text style={styles.bannerTitle}>#{order.orderNumber}</Text>
          <Text style={styles.bannerDate}>Placed on {order.date}</Text>
        </View>

        {/* Vertical Timeline Stepper */}
        <View style={styles.timelineCard}>
          <Text style={styles.timelineHeading}>Delivery Timeline</Text>
          
          {order.trackingTimeline.map((step: any, index: number) => {
            const isLast = index === order.trackingTimeline.length - 1;
            const isCompleted = step.completed;
            const isActive = order.status === step.status;

            return (
              <View key={step.status} style={styles.timelineRow}>
                {/* Visual Line and Indicator dot */}
                <View style={styles.visualColumn}>
                  <View 
                    style={[
                      styles.dot, 
                      isCompleted && styles.dotCompleted,
                      isActive && styles.dotActive
                    ]}
                  >
                    {isCompleted ? (
                      <Text style={styles.checkMark}>✓</Text>
                    ) : (
                      <View style={styles.innerDotMuted} />
                    )}
                  </View>
                  {!isLast && (
                    <View 
                      style={[
                        styles.line, 
                        isCompleted && styles.lineCompleted
                      ]} 
                    />
                  )}
                </View>

                {/* Content Column */}
                <View style={styles.contentColumn}>
                  <Text 
                    style={[
                      styles.stepLabel, 
                      isCompleted && styles.stepLabelCompleted,
                      isActive && styles.stepLabelActive
                    ]}
                  >
                    {step.label}
                  </Text>
                  {step.timestamp ? (
                    <Text style={styles.stepTimestamp}>{step.timestamp}</Text>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>

        {/* Item Preview Card */}
        <TouchableOpacity 
          style={styles.itemCard}
          onPress={() => navigate('Details', { artworkId: order.artworkId })}
          activeOpacity={0.9}
        >
          <Image source={{ uri: order.artworkImage }} style={styles.itemImage} />
          <View style={styles.itemInfo}>
            <Text style={styles.itemLabel}>ARTWORK DETAIL</Text>
            <Text numberOfLines={1} style={styles.itemTitle}>{order.artworkTitle}</Text>
            <Text style={styles.itemArtist}>by {order.artistName}</Text>
          </View>
          <Text style={styles.arrowIcon}>▶</Text>
        </TouchableOpacity>

        {/* Help Action Button */}
        <TouchableOpacity style={styles.supportBtn} onPress={handleSupport} activeOpacity={0.8}>
          <Text style={styles.supportBtnText}>💬 Need Help with this Order?</Text>
        </TouchableOpacity>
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
        <TouchableOpacity style={styles.tabItem} onPress={() => navigate('OrdersList')} activeOpacity={0.7}>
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
    paddingBottom: 95,
  },
  infoBanner: {
    alignItems: 'center',
    marginVertical: Spacing.lg,
  },
  bannerSubtitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    fontWeight: Typography.weights.bold,
    color: Colors.textMuted,
    letterSpacing: 2,
    marginBottom: 4,
  },
  bannerTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.logo - 4,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  bannerDate: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  timelineCard: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 2,
  },
  timelineHeading: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.xl,
  },
  timelineRow: {
    flexDirection: 'row',
    minHeight: 68,
  },
  visualColumn: {
    alignItems: 'center',
    marginRight: Spacing.lg,
    width: 24,
  },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.background,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  dotCompleted: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  dotActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  checkMark: {
    fontFamily: Typography.families.sans,
    fontSize: 12,
    fontWeight: Typography.weights.bold,
    color: Colors.white,
  },
  innerDotMuted: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.textMuted,
  },
  line: {
    width: 2.5,
    flex: 1,
    backgroundColor: Colors.border,
    marginTop: -2,
    marginBottom: -2,
    zIndex: 1,
  },
  lineCompleted: {
    backgroundColor: Colors.primary,
  },
  contentColumn: {
    flex: 1,
    paddingTop: 2,
  },
  stepLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.medium,
    color: Colors.textMuted,
  },
  stepLabelCompleted: {
    color: Colors.textPrimary,
    fontWeight: Typography.weights.semibold,
  },
  stepLabelActive: {
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  stepTimestamp: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginTop: 4,
    lineHeight: Typography.lineHeights.bodySm,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.md,
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 2,
  },
  itemImage: {
    width: 56,
    height: 56,
    borderRadius: Spacing.borderRadiusMd,
    backgroundColor: Colors.inputBg,
  },
  itemInfo: {
    flex: 1,
    marginLeft: Spacing.md,
    justifyContent: 'center',
  },
  itemLabel: {
    fontFamily: Typography.families.sans,
    fontSize: 8,
    fontWeight: Typography.weights.bold,
    color: Colors.textMuted,
    letterSpacing: 1,
    marginBottom: 2,
  },
  itemTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  itemArtist: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
  },
  arrowIcon: {
    fontSize: 12,
    color: Colors.textMuted,
    marginRight: Spacing.xs,
  },
  supportBtn: {
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: Spacing.borderRadiusMd,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  supportBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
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
