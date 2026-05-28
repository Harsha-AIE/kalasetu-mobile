import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, SafeAreaView } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Badge } from '../../components/Badge';
import { useFinanceStore } from '../../store';
import { useAppNavigation } from '../../navigation';

type HistoryTab = 'Earnings' | 'PayoutHistory';

export const EarningsPayoutsScreen: React.FC = () => {
  const { goBack, navigate } = useAppNavigation();
  const { balance, transactions, withdrawFunds } = useFinanceStore();
  const [activeTab, setActiveTab] = useState<HistoryTab>('Earnings');
  const [loading, setLoading] = useState(false);

  const handleWithdrawal = () => {
    if (balance <= 0) {
      Alert.alert('Zero Balance', 'You currently have no available balance to withdraw.');
      return;
    }

    Alert.alert('Withdraw Funds', `Transfer full balance of ₹${balance.toLocaleString('en-IN')} directly to your registered bank account?`, [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Proceed', 
        onPress: () => {
          setLoading(true);
          setTimeout(() => {
            const success = withdrawFunds();
            setLoading(false);
            if (success) {
              Alert.alert('Transfer Initiated', 'Payout transfer of funds has been initiated successfully! Funds will reflect in your account in 24-48 hours.');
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
        {/* Ledger Card */}
        <View style={styles.balanceCard}>
          <Text style={styles.balanceSubtitle}>AVAILABLE BALANCE</Text>
          <Text style={styles.balanceTitle}>₹{balance.toLocaleString('en-IN')}</Text>
          <Text style={styles.payoutSchedule}>Next scheduled payout: Oct 28, 2023</Text>

          <TouchableOpacity 
            style={[styles.withdrawBtn, balance <= 0 && styles.withdrawBtnDisabled]} 
            onPress={handleWithdrawal}
            disabled={balance <= 0 || loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text style={styles.withdrawBtnText}>💵 Withdraw Funds</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'Earnings' && styles.activeTab]}
            onPress={() => setActiveTab('Earnings')}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabText, activeTab === 'Earnings' && styles.activeTabText]}>Earnings</Text>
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
              <Text style={styles.ledgerBullet}>🔱</Text>
              <View style={styles.ledgerDetails}>
                <Text style={styles.ledgerTitle}>Floral Madhubani Canvas</Text>
                <Text style={styles.ledgerDate}>Sold on Oct 18, 2023</Text>
                <Text style={styles.commissionText}>1.5% KalaSetu commission deducted</Text>
              </View>
              <View style={styles.ledgerRight}>
                <Text style={styles.earningsAmount}>+ ₹8,400</Text>
                <Text style={styles.netLabel}>Net Earning</Text>
              </View>
            </View>

            <View style={styles.ledgerRow}>
              <Text style={styles.ledgerBullet}>🦚</Text>
              <View style={styles.ledgerDetails}>
                <Text style={styles.ledgerTitle}>Harvest Festival Warli</Text>
                <Text style={styles.ledgerDate}>Sold on Oct 15, 2023</Text>
                <Text style={styles.commissionText}>1.5% commission deducted</Text>
              </View>
              <View style={styles.ledgerRight}>
                <Text style={styles.earningsAmount}>+ ₹4,250</Text>
                <Text style={styles.netLabel}>Net Earning</Text>
              </View>
            </View>

            <View style={styles.ledgerRow}>
              <Text style={styles.ledgerBullet}>🕉️</Text>
              <View style={styles.ledgerDetails}>
                <Text style={styles.ledgerTitle}>Lord Jagannath Pattachitra</Text>
                <Text style={styles.ledgerDate}>Sold on Oct 12, 2023</Text>
                <Text style={styles.commissionText}>1.5% commission deducted</Text>
              </View>
              <View style={styles.ledgerRight}>
                <Text style={styles.earningsAmount}>+ ₹12,750</Text>
                <Text style={styles.netLabel}>Net Earning</Text>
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
                  <Text style={styles.commissionText}>Commision Fee: ₹{tx.commissionDeducted}</Text>
                </View>
                <View style={styles.ledgerRight}>
                  <Text style={[styles.earningsAmount, tx.status === 'pending' && { color: Colors.primary }]}>
                    ₹{tx.amount.toLocaleString('en-IN')}
                  </Text>
                  <Badge 
                    text={tx.status} 
                    type={tx.status === 'completed' ? 'success' : 'warning'} 
                    style={styles.txBadge}
                  />
                </View>
              </View>
            ))}
          </View>
        )}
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
    paddingBottom: 90,
  },
  balanceCard: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xxl,
    alignItems: 'center',
    marginBottom: Spacing.xl,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 3,
  },
  balanceSubtitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    fontWeight: Typography.weights.bold,
    color: Colors.textMuted,
    letterSpacing: 1.5,
    marginBottom: Spacing.xs,
  },
  balanceTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.logo + 6,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.xs,
  },
  payoutSchedule: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    marginBottom: Spacing.xl,
  },
  withdrawBtn: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xxl,
    borderRadius: Spacing.borderRadiusMd,
    width: '100%',
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  withdrawBtnDisabled: {
    backgroundColor: Colors.border,
  },
  withdrawBtnText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body + 1,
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
    fontSize: 9,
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
