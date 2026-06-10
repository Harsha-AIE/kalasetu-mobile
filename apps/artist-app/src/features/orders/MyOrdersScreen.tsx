import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Alert, SafeAreaView, Modal } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Badge } from '../../components/Badge';
import { useArtistOrderStore, usePortfolioStore } from '../../store';
import { useAppNavigation } from '../../navigation';

type OrderTab = 'Pending' | 'In Transit' | 'Completed';

export const MyOrdersScreen: React.FC = () => {
  const { goBack, navigate } = useAppNavigation();
  const { orders, updateOrderStatus } = useArtistOrderStore();
  const { artworks } = usePortfolioStore();
  const [activeTab, setActiveTab] = useState<OrderTab>('Pending');
  
  // State to hold the artwork that is currently being previewed in the modal
  const [previewArtwork, setPreviewArtwork] = useState<any | null>(null);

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

  // Find artwork details by title/id to show in preview modal when image is clicked
  const handleImageClick = (artworkTitle: string) => {
    // Attempt to match artwork in our portfolio store
    const matched = artworks.find(art => art.title.toLowerCase() === artworkTitle.toLowerCase());
    if (matched) {
      setPreviewArtwork(matched);
    } else {
      // Fallback fallback details if artwork was deleted or is mock-only
      setPreviewArtwork({
        title: artworkTitle,
        image: 'https://images.unsplash.com/photo-1580136579312-94651dfd596d?w=600&auto=format&fit=crop&q=80',
        price: 15000,
        medium: 'Handmade paper, Natural Pigments',
        dimensions: '22 x 30 inches',
        category: 'Folk Art',
        description: 'Original authentic Madhubani hand-canvased art representing folklore tree of life motifs with deep regional heritage.',
        authentic: true,
        inStock: true,
        artistName: 'Sunita Devi'
      });
    }
  };

  const handleUpdateStatus = (orderId: string, currentStatus: string) => {
    let nextStatus: 'placed' | 'collected' | 'transit' | 'out_for_delivery' | 'delivered';
    let alertMsg = '';
    
    if (currentStatus === 'placed') {
      nextStatus = 'collected';
      alertMsg = 'Confirm: Has the courier collected this artwork from your studio?';
    } else if (currentStatus === 'collected') {
      nextStatus = 'transit';
      alertMsg = 'Confirm: Are you ready to dispatch this package to the regional hub?';
    } else if (currentStatus === 'transit') {
      nextStatus = 'out_for_delivery';
      alertMsg = 'Confirm: Mark this order out for local courier delivery?';
    } else {
      nextStatus = 'delivered';
      alertMsg = 'Confirm: Has the order been successfully delivered to the customer?';
    }

    Alert.alert('Update Order Status', alertMsg, [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Confirm Update', 
        onPress: () => {
          updateOrderStatus(orderId, nextStatus);
          Alert.alert('Success', `Order status updated to: ${nextStatus.toUpperCase()}`);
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
          <Text style={styles.headerTitle}>Studio Orders</Text>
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
            <Text style={styles.emptySubtitle}>You will see new incoming shipments here once buyers place orders.</Text>
          </View>
        ) : (
          filteredOrders.map((order: any) => {
            const hasAction = order.status !== 'delivered';
            const actionText = 
              order.status === 'placed' ? 'Ready for Pick-up' :
              order.status === 'collected' ? 'Dispatch Package' :
              order.status === 'transit' ? 'Out for Delivery' : 'Mark Delivered';

            return (
              <View key={order.id} style={styles.orderCard}>
                
                {/* 1. Left side image and Right side heading and details */}
                <View style={styles.cardLayoutRow}>
                  <TouchableOpacity 
                    style={styles.imageBtn} 
                    onPress={() => handleImageClick(order.artworkTitle)}
                    activeOpacity={0.85}
                  >
                    <Image source={{ uri: order.artworkImage }} style={styles.artworkImage} />
                    <View style={styles.imageOverlayTag}>
                      <Text style={styles.imageOverlayTagText}>🔍 View Listing</Text>
                    </View>
                  </TouchableOpacity>
                  
                  <View style={styles.orderDetailsRight}>
                    <View style={styles.orderMetadataRow}>
                      <Text style={styles.orderNumber}>#{order.orderNumber}</Text>
                      <Text style={styles.orderDate}>{order.date}</Text>
                    </View>
                    <Text numberOfLines={2} style={styles.artworkTitle}>{order.artworkTitle}</Text>
                    <Text style={styles.orderPrice}>₹{order.price.toLocaleString('en-IN')}</Text>
                    
                    <View style={styles.statusRow}>
                      <Badge 
                        text={order.status === 'placed' ? 'Pending Collection' : order.status.replace('_', ' ')} 
                        type={
                          order.status === 'placed' ? 'warning' :
                          order.status === 'delivered' ? 'success' : 'info'
                        } 
                      />
                    </View>
                  </View>
                </View>

                {/* 2. Customer details in detailed */}
                <View style={styles.customerDetailsCard}>
                  <Text style={styles.sectionSubHeading}>👤 Collector Information</Text>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Full Name:</Text>
                    <Text style={styles.detailValue}>{order.shippingAddress?.fullName || 'Arjun Sharma'}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Contact Phone:</Text>
                    <Text style={styles.detailValue}>+91 98765 43210</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Delivery Address:</Text>
                    <Text style={[styles.detailValue, { flex: 1, textAlign: 'right', paddingLeft: Spacing.xl }]}>
                      {order.shippingAddress?.address}, {order.shippingAddress?.city} - {order.shippingAddress?.pincode}
                    </Text>
                  </View>
                </View>

                {/* 3. Delivery things & timeline status */}
                <View style={styles.deliveryStatusCard}>
                  <Text style={styles.sectionSubHeading}>🚚 Shipping & Delivery Details</Text>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Payment Method:</Text>
                    <Text style={styles.detailValue}>{order.paymentMethod || 'UPI'}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Courier Partner:</Text>
                    <Text style={styles.detailValue}>KalaSetu Express Logistics</Text>
                  </View>
                  
                  {/* Shipping Timeline step details */}
                  <View style={styles.timelineBox}>
                    <Text style={styles.timelineTitle}>Tracking Updates:</Text>
                    {order.trackingTimeline.map((step: any, index: number) => (
                      <View key={index} style={styles.timelineItem}>
                        <Text style={step.completed ? styles.timelineDotActive : styles.timelineDot}>
                          {step.completed ? '●' : '○'}
                        </Text>
                        <View style={styles.timelineContent}>
                          <Text style={step.completed ? styles.timelineLabelActive : styles.timelineLabel}>
                            {step.label}
                          </Text>
                          {step.timestamp ? (
                            <Text style={styles.timelineTimestamp}>{step.timestamp}</Text>
                          ) : null}
                        </View>
                      </View>
                    ))}
                  </View>
                </View>

                {/* Action buttons */}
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
            );
          })
        )}
      </ScrollView>

      {/* 4. Click image to open original listing details modal */}
      <Modal
        visible={previewArtwork !== null}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setPreviewArtwork(null)}
      >
        <View style={styles.modalOverlay}>
          {previewArtwork && (
            <SafeAreaView style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalHeaderTitle} numberOfLines={1}>Original Artwork Listing</Text>
                <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setPreviewArtwork(null)}>
                  <Text style={styles.modalCloseText}>✕ Close</Text>
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                <Image source={{ uri: previewArtwork.image }} style={styles.modalImage} />
                
                <View style={styles.modalDetails}>
                  <View style={styles.modalTitleRow}>
                    <Text style={styles.modalTitle}>{previewArtwork.title}</Text>
                    <Badge
                      text={previewArtwork.category}
                      type="info"
                      style={styles.modalBadge}
                    />
                  </View>

                  <Text style={styles.modalPrice}>₹{previewArtwork.price.toLocaleString('en-IN')}</Text>
                  
                  {/* Specifications Table */}
                  <View style={styles.metaTable}>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Medium</Text>
                      <Text style={styles.metaValue}>{previewArtwork.medium}</Text>
                    </View>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Dimensions</Text>
                      <Text style={styles.metaValue}>{previewArtwork.dimensions}</Text>
                    </View>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Artist Name</Text>
                      <Text style={styles.metaValue}>{previewArtwork.artistName}</Text>
                    </View>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Certificate Seal</Text>
                      <Text style={[styles.metaValue, { color: Colors.success }]}>
                        {previewArtwork.authentic ? '🛡️ KS-Certified Authentic' : 'Standard'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.descriptionHeading}>Artwork Description</Text>
                  <Text style={styles.modalDescription}>{previewArtwork.description}</Text>
                </View>
              </ScrollView>
            </SafeAreaView>
          )}
        </View>
      </Modal>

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
  cardLayoutRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.lg,
  },
  imageBtn: {
    position: 'relative',
    borderRadius: Spacing.borderRadiusMd,
    overflow: 'hidden',
  },
  artworkImage: {
    width: 90,
    height: 90,
    backgroundColor: Colors.inputBg,
  },
  imageOverlayTag: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(28, 27, 31, 0.75)',
    paddingVertical: 3,
    alignItems: 'center',
  },
  imageOverlayTagText: {
    fontFamily: Typography.families.sans,
    fontSize: 8,
    color: Colors.white,
    fontWeight: 'bold',
  },
  orderDetailsRight: {
    flex: 1,
    marginLeft: Spacing.lg,
    justifyContent: 'flex-start',
  },
  orderMetadataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  orderNumber: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
  },
  orderDate: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textMuted,
  },
  artworkTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body + 2,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    lineHeight: 20,
    marginVertical: 2,
  },
  orderPrice: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body + 2,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
    marginVertical: 2,
  },
  statusRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  customerDetailsCard: {
    backgroundColor: '#FAF8F5',
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.md,
  },
  sectionSubHeading: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.sm,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  detailLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
  },
  detailValue: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  deliveryStatusCard: {
    backgroundColor: '#F5F9F7',
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#E1EFEA',
    marginBottom: Spacing.lg,
  },
  timelineBox: {
    marginTop: Spacing.md,
    borderTopWidth: 0.5,
    borderTopColor: '#CBE5D9',
    paddingTop: Spacing.md,
  },
  timelineTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  timelineDot: {
    fontSize: 10,
    color: Colors.textMuted,
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  timelineDotActive: {
    fontSize: 10,
    color: Colors.success,
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  timelineContent: {
    flex: 1,
  },
  timelineLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
  },
  timelineLabelActive: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.semibold,
    color: Colors.success,
  },
  timelineTimestamp: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    color: Colors.textMuted,
    marginTop: 1,
  },
  actionBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Spacing.borderRadiusMd,
  },
  actionBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.white,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  modalContent: {
    width: '100%',
    height: '85%',
    backgroundColor: Colors.background,
    borderRadius: Spacing.borderRadiusLg,
    overflow: 'hidden',
  },
  modalHeader: {
    height: 56,
    backgroundColor: Colors.white,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    borderBottomWidth: 1,
    borderColor: Colors.border,
  },
  modalHeaderTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    flex: 0.7,
  },
  modalCloseBtn: {
    paddingVertical: Spacing.xs,
  },
  modalCloseText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  modalImage: {
    width: '100%',
    height: 250,
    backgroundColor: Colors.inputBg,
  },
  modalDetails: {
    padding: Spacing.xl,
  },
  modalTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  modalTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h3 + 2,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    flex: 0.7,
  },
  modalBadge: {
    paddingVertical: 2,
    paddingHorizontal: Spacing.md,
  },
  modalPrice: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h2,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
    marginBottom: Spacing.md,
  },
  metaTable: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F2EC',
  },
  metaLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
  },
  metaValue: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  descriptionHeading: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.xs,
  },
  modalDescription: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    color: Colors.textSecondary,
    lineHeight: 18,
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
