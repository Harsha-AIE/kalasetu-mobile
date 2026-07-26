import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, ActivityIndicator } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { useCartStore, useOrderStore } from '../../store';
import { useAppNavigation } from '../../navigation';

export const CheckoutScreen: React.FC = () => {
  const { goBack, navigate } = useAppNavigation();
  
  // Shipping form state pre-seeded as per Figma
  const [fullName, setFullName] = useState('Arjun Sharma');
  const [address, setAddress] = useState('42, Heritage Enclave, Civil Lines');
  const [city, setCity] = useState('Jaipur');
  const [pincode, setPincode] = useState('302001');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Card' | 'NetBanking'>('UPI');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const { getSubtotal, getShippingFee, getTotal } = useCartStore();
  const placeOrder = useOrderStore(state => state.placeOrder);

  const subtotal = getSubtotal();
  const shippingFee = getShippingFee();
  const total = getTotal();

  const handlePayNow = () => {
    // Basic validation
    const newErrors: { [key: string]: string } = {};
    if (!fullName) newErrors.fullName = 'Full name is required.';
    if (!address) newErrors.address = 'Shipping address is required.';
    if (!city) newErrors.city = 'City is required.';
    if (!pincode || pincode.length < 6) newErrors.pincode = 'Valid 6-digit Pincode is required.';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    // Simulate standard Razorpay payment loading overlay
    setTimeout(async () => {
      const order = await placeOrder(
        { fullName, address, city, pincode },
        paymentMethod
      );
      setLoading(false);
      if (order) {
        navigate('TrackOrder', { orderId: order.id });
      }
    }, 1800);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <SafeAreaView style={styles.safeHeader}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={goBack} activeOpacity={0.8}>
            <Text style={styles.headerIcon}>◀</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Checkout</Text>
          <View style={styles.headerEmpty} />
        </View>
      </SafeAreaView>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Shipping Section */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>📦 Shipping Address</Text>
          
          <Input
            label="FULL NAME"
            placeholder="Arjun Sharma"
            value={fullName}
            onChangeText={(val) => { setFullName(val); setErrors({ ...errors, fullName: '' }); }}
            error={errors.fullName}
          />
          <Input
            label="ADDRESS"
            placeholder="42, Heritage Enclave, Civil Lines"
            value={address}
            onChangeText={(val) => { setAddress(val); setErrors({ ...errors, address: '' }); }}
            error={errors.address}
          />
          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <Input
                label="CITY"
                placeholder="Jaipur"
                value={city}
                onChangeText={(val) => { setCity(val); setErrors({ ...errors, city: '' }); }}
                error={errors.city}
              />
            </View>
            <View style={styles.halfField}>
              <Input
                label="PINCODE"
                placeholder="302001"
                keyboardType="numeric"
                maxLength={6}
                value={pincode}
                onChangeText={(val) => { setPincode(val.replace(/[^0-9]/g, '')); setErrors({ ...errors, pincode: '' }); }}
                error={errors.pincode}
              />
            </View>
          </View>
        </View>

        {/* Payment Methods Section */}
        <View style={styles.sectionCard}>
          <View style={styles.paymentHeader}>
            <Text style={styles.sectionHeading}>💳 Payment Method</Text>
            <Text style={styles.securedText}>SECURED BY Razorpay</Text>
          </View>

          {/* UPI Option */}
          <TouchableOpacity 
            style={[styles.paymentOption, paymentMethod === 'UPI' && styles.paymentOptionActive]}
            onPress={() => setPaymentMethod('UPI')}
            activeOpacity={0.8}
          >
            <View style={styles.radioRow}>
              <View style={[styles.radioCircle, paymentMethod === 'UPI' && styles.radioActive]}>
                {paymentMethod === 'UPI' && <View style={styles.radioDot} />}
              </View>
              <View style={styles.paymentTextGroup}>
                <Text style={styles.paymentName}>UPI (GPay, PhonePe, Paytm, etc.)</Text>
                <Text style={styles.paymentDesc}>Fast & Secure via Razorpay UPI network</Text>
              </View>
            </View>
          </TouchableOpacity>

          {/* Card Option */}
          <TouchableOpacity 
            style={[styles.paymentOption, paymentMethod === 'Card' && styles.paymentOptionActive]}
            onPress={() => setPaymentMethod('Card')}
            activeOpacity={0.8}
          >
            <View style={styles.radioRow}>
              <View style={[styles.radioCircle, paymentMethod === 'Card' && styles.radioActive]}>
                {paymentMethod === 'Card' && <View style={styles.radioDot} />}
              </View>
              <View style={styles.paymentTextGroup}>
                <Text style={styles.paymentName}>Credit / Debit Card</Text>
                <Text style={styles.paymentDesc}>Visa, Mastercard, RuPay cards supported</Text>
              </View>
            </View>
          </TouchableOpacity>

          {/* Net Banking Option */}
          <TouchableOpacity 
            style={[styles.paymentOption, paymentMethod === 'NetBanking' && styles.paymentOptionActive]}
            onPress={() => setPaymentMethod('NetBanking')}
            activeOpacity={0.8}
          >
            <View style={styles.radioRow}>
              <View style={[styles.radioCircle, paymentMethod === 'NetBanking' && styles.radioActive]}>
                {paymentMethod === 'NetBanking' && <View style={styles.radioDot} />}
              </View>
              <View style={styles.paymentTextGroup}>
                <Text style={styles.paymentName}>Net Banking</Text>
                <Text style={styles.paymentDesc}>All major Indian banks available</Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {/* Pricing Summary */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>📋 Order Summary</Text>
          
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Item Total</Text>
            <Text style={styles.summaryValue}>₹{subtotal.toLocaleString('en-IN')}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Delivery Fee</Text>
            <Text style={styles.summaryValue}>
              {shippingFee === 0 ? 'Free' : `₹${shippingFee}`}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.summaryRow}>
            <Text style={styles.totalLabel}>Total Payable</Text>
            <Text style={styles.totalValue}>₹{total.toLocaleString('en-IN')}</Text>
          </View>
        </View>
      </ScrollView>

      {/* Pay Now Bottom CTA */}
      <View style={styles.bottomBar}>
        <Button
          title={loading ? 'Processing...' : `Pay Now ₹${total.toLocaleString('en-IN')} ➜`}
          onPress={handlePayNow}
          loading={loading}
          style={styles.payBtn}
        />
      </View>

      {/* Payment Loading Overlay */}
      {loading && (
        <View style={styles.overlay}>
          <View style={styles.loaderCard}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loaderTitle}>Securing Payment</Text>
            <Text style={styles.loaderBody}>Connecting to Razorpay gateway network...</Text>
          </View>
        </View>
      )}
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
    paddingBottom: 110,
  },
  sectionCard: {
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
  sectionHeading: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.lg,
  },
  rowFields: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfField: {
    width: '48%',
  },
  paymentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  securedText: {
    fontFamily: Typography.families.sans,
    fontSize: 9,
    fontWeight: Typography.weights.bold,
    color: Colors.success,
    backgroundColor: Colors.successLight,
    paddingHorizontal: Spacing.xs * 1.5,
    paddingVertical: 3,
    borderRadius: 4,
    letterSpacing: 0.5,
  },
  paymentOption: {
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    backgroundColor: Colors.inputBg,
  },
  paymentOptionActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  radioActive: {
    borderColor: Colors.primary,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
  paymentTextGroup: {
    flex: 1,
  },
  paymentName: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  paymentDesc: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  summaryLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    color: Colors.textSecondary,
  },
  summaryValue: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.md,
  },
  totalLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  totalValue: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 84,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.sm,
  },
  payBtn: {
    width: '100%',
    height: 50,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(28, 27, 31, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 99,
  },
  loaderCard: {
    width: '80%',
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xxl,
    alignItems: 'center',
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  loaderTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginTop: Spacing.lg,
    marginBottom: Spacing.xs,
  },
  loaderBody: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    textAlign: 'center',
  }
});
