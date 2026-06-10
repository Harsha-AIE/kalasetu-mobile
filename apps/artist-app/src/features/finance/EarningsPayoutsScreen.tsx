import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, SafeAreaView } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Badge } from '../../components/Badge';
import { useFinanceStore, usePortfolioStore } from '../../store';
import { useAppNavigation } from '../../navigation';

type HistoryTab = 'Earnings' | 'PayoutHistory';

export const EarningsPayoutsScreen: React.FC = () => {
  const { goBack, navigate } = useAppNavigation();
  const { balance, pendingBalance, transactions, withdrawFunds } = useFinanceStore();
  const { stats } = usePortfolioStore();
  const [activeTab, setActiveTab] = useState<HistoryTab>('Earnings');
  const [loading, setLoading] = useState(false);

  const handleWithdrawal = () => {
    if (balance <= 0) {
      Alert.alert('Zero Balance', 'You currently have no available balance to withdraw.');
      return;
    }

    Alert.alert('Withdraw Funds', `Transfer full available balance of ₹${balance.toLocaleString('en-IN')} directly to your registered bank account?`, [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Proceed Transfer', 
        onPress: () => {
          setLoading(true);
          setTimeout(() => {
            const success = withdrawFunds();
            setLoading(false);
            if (success) {
              Alert.alert('Transfer Initiated', 'Payout transfer of funds has been initiated successfully! Funds will reflect in your account on the next Monday cycle.');
            }
          }, 1500);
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
          <Text style={styles.headerTitle}>Earnings & Payouts</Text>
          <View style={styles.headerEmpty} />
        </View>
      </SafeAreaView>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Ledger Summary Cards */}
        <View style={styles.balanceContainer}>
          {/* Total Earnings Card */}
          <View style={styles.summaryCard}>
            <Text style={styles.summarySubtitle}>LIFETIME EARNINGS</Text>
            <Text style={styles.summaryTitle}>₹{stats.earnings.toLocaleString('en-IN')}</Text>
          </View>

          {/* Pending Payouts Card */}
          <View style={[styles.summaryCard, { marginTop: Spacing.md, borderColor: '#FEF4E8', backgroundColor: Colors.primaryLight }]}>
            <Text style={[styles.summarySubtitle, { color: Colors.primary }]}>PENDING PAYMENTS</Text>
            <Text style={[styles.summaryTitle, { color: Colors.secondary }]}>₹{pendingBalance.toLocaleString('en-IN')}</Text>
            <Text style={styles.payoutHelperText}>
              • Scheduled payout: Next Monday
            </Text>
          </View>
        </View>

        {/* Payout Policy Banner */}
        <View style={styles.policyCard}>
          <Text style={styles.policyTitle}>📅 Payout Schedule Policy</Text>
          <Text style={styles.policyText}>
            Payments are calculated based on delivered orders. Funds are credited directly to your bank account every week on Monday (7 days after the buyer approves the delivery).
          </Text>
        </View>

        {/* Available Withdrawal Card */}
        <View style={styles.withdrawCard}>
          <View style={styles.withdrawHeader}>
            <View>
              <Text style={styles.withdrawLabel}>AVAILABLE FOR WITHDRAWAL</Text>
              <Text style={styles.withdrawValue}>₹{balance.toLocaleString('en-IN')}</Text>
            </View>
            <TouchableOpacity 
              style={[styles.withdrawBtn, balance <= 0 && styles.withdrawBtnDisabled]} 
              onPress={handleWithdrawal}
              disabled={balance <= 0 || loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text style={styles.withdrawBtnText}>Transfer to Bank</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Tabs */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'Earnings' && styles.activeTab]}
            onPress={() => setActiveTab('Earnings')}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabText, activeTab === 'Earnings' && styles.activeTabText]}>Recent Sales</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'PayoutHistory' && styles.activeTab]}
            onPress={() => setActiveTab('PayoutHistory')}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabText, activeTab === 'PayoutHistory' && styles.activeTabText]}>Payout History</Text>
          </TouchableOpacity>
        </View>

        {/* Ledger lists based on Tab */}
        {activeTab === 'Earnings' ? (
          /* Recent Sales list */
          <View style={styles.listContainer}>
            <Text style={styles.listHeading}>Recent Sales Logs</Text>
            
            <View style={styles.ledgerRow}>
              <Text style={styles.ledgerBullet}>🎨</Text>
              <View style={styles.ledgerDetails}>
                <Text style={styles.ledgerTitle}>Tree of Life (Madhubani)</Text>
                <Text style={styles.ledgerDate}>Sold to Arjun Sharma on Oct 24, 2023</Text>
                <Text style={styles.commissionText}>Price Breakdown: ₹14,285 Base + ₹715 (5% GST)</Text>
              </View>
              <View style={styles.ledgerRight}>
                <Text style={styles.earningsAmount}>+ ₹15,000</Text>
                <Text style={styles.netLabel}>Total Selling Price</Text>
              </View>
            </View>

            <View style={styles.ledgerRow}>
              <Text style={styles.ledgerBullet}>🕉️</Text>
              <View style={styles.ledgerDetails}>
                <Text style={styles.ledgerTitle}>Eternal Mandala</Text>
                <Text style={styles.ledgerDate}>Sold to Vikram Singh on Oct 24, 2023</Text>
                <Text style={styles.commissionText}>Price Breakdown: ₹11,428 Base + ₹572 (5% GST)</Text>
              </View>
              <View style={styles.ledgerRight}>
                <Text style={styles.earningsAmount}>+ ₹12,000</Text>
                <Text style={styles.netLabel}>Total Selling Price</Text>
              </View>
            </View>

            <View style={styles.ledgerRow}>
              <Text style={styles.ledgerBullet}>🦚</Text>
              <View style={styles.ledgerDetails}>
                <Text style={styles.ledgerTitle}>Gulmohar Bloom Print</Text>
                <Text style={styles.ledgerDate}>Sold to Priya Iyer on Oct 22, 2023</Text>
                <Text style={styles.commissionText}>Price Breakdown: ₹8,095 Base + ₹405 (5% GST)</Text>
              </View>
              <View style={styles.ledgerRight}>
                <Text style={styles.earningsAmount}>+ ₹8,500</Text>
                <Text style={styles.netLabel}>Total Selling Price</Text>
              </View>
            </View>
          </View>
        ) : (
          /* Payout history list */
          <View style={styles.listContainer}>
            <Text style={styles.listHeading}>Transactions Log</Text>
            
            {transactions.map((tx: any) => (
              <View key={tx.id} style={styles.ledgerRow}>
                <Text style={styles.ledgerBullet}>💸</Text>
                <View style={styles.ledgerDetails}>
                  <Text style={styles.ledgerTitle}>Direct Bank Payout</Text>
                  <Text style={styles.ledgerDate}>{tx.date}</Text>
                  <Text style={styles.commissionText}>Gateway Fees: ₹{tx.commissionDeducted} deducted</Text>
                </View>
                <View style={styles.ledgerRight}>
                  <Text style={[styles.earningsAmount, tx.status === 'pending' && { color: Colors.primary }]}>
                    ₹{tx.amount.toLocaleString('en-IN')}
                  </Text>
                  <Badge 
                    text={tx.status.toUpperCase()} 
                    type={tx.status === 'completed' ? 'success' : 'warning'} 
                    style={styles.txBadge}
                  />
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Support Link */}
        <TouchableOpacity 
          style={styles.supportCta}
          onPress={() => navigate('HelpSupport')}
          activeOpacity={0.8}
        >
          <Text style={styles.supportCtaText}>❓ Need help with earnings? Contact Support</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Bottom Nav Simulation */}
      <View style={styles.bottomTab}>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigate('Dashboard')} activeOpacity={0.7}>
          <Text style={styles.tabIcon}>📊</Text>
          <Text style={styles.tabLabel}>Dashboard</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigate('MyOrders')} activeOpacity={0.7}>
          <Text style={styles.tabIcon}>📦</Text>
          <Text style={styles.tabLabel}>Orders</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} activeOpacity={0.7}>
          <Text style={[styles.tabIcon, styles.activeTabIcon]}>💼</Text>
          <Text style={[styles.tabLabel, styles.activeTabLabel]}>Finance</Text>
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
  scrollContent: {
    padding: Spacing.xl,
    paddingBottom: 100,
  },
  balanceContainer: {
    marginBottom: Spacing.lg,
  },
  summaryCard: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 2,
  },
  summarySubtitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    letterSpacing: 1,
  },
  summaryTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.logo - 2,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginTop: Spacing.xs,
  },
  payoutHelperText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
  },
  policyCard: {
    backgroundColor: '#FAF8F5',
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  policyTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.xs,
  },
  policyText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  withdrawCard: {
    backgroundColor: Colors.secondary,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    marginBottom: Spacing.xl,
  },
  withdrawHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  withdrawLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    fontWeight: Typography.weights.bold,
    color: Colors.textMuted,
    letterSpacing: 0.8,
  },
  withdrawValue: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h2,
    fontWeight: Typography.weights.bold,
    color: Colors.white,
    marginTop: Spacing.xs,
  },
  withdrawBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Spacing.borderRadiusMd,
  },
  withdrawBtnDisabled: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  withdrawBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.white,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.xs,
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderRadius: Spacing.borderRadiusSm * 1.5,
  },
  activeTab: {
    backgroundColor: Colors.primaryLight,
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
  listContainer: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 2,
  },
  listHeading: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.lg,
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderColor: Colors.border,
  },
  ledgerBullet: {
    fontSize: 22,
    marginRight: Spacing.md,
  },
  ledgerDetails: {
    flex: 1,
  },
  ledgerTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  ledgerDate: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  commissionText: {
    fontFamily: Typography.families.sans,
    fontSize: 10,
    color: Colors.textMuted,
    marginTop: 2,
  },
  ledgerRight: {
    alignItems: 'flex-end',
  },
  earningsAmount: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.success,
  },
  netLabel: {
    fontFamily: Typography.families.sans,
    fontSize: 8,
    color: Colors.textMuted,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  txBadge: {
    paddingVertical: 1,
    paddingHorizontal: Spacing.xs * 1.5,
    marginTop: 4,
  },
  supportCta: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    marginTop: Spacing.lg,
  },
  supportCtaText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
    textDecorationLine: 'underline',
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
