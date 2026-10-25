import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon, KText } from '../../../../../../shared/src/ui';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { t } from '../../../i18n';

interface MockPaymentSheetProps {
  visible: boolean;
  amount: string;
  busy: boolean;
  onSucceed: () => void;
  onFail: () => void;
  onCancel: () => void;
}

/** Stand-in for the Razorpay sheet while payments run in mock mode (session.provider === 'mock'). */
export const MockPaymentSheet: React.FC<MockPaymentSheetProps> = ({ visible, amount, busy, onSucceed, onFail, onCancel }) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={busy ? () => {} : onCancel} statusBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={busy ? undefined : onCancel} accessibilityLabel={t('checkout.mockCancel')} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]} accessibilityViewIsModal>
          <View style={styles.head}>
            <Icon name="lock" size={22} color={Colors.forestDeep} />
            <KText variant="h2" accessibilityRole="header">{t('checkout.mockSheetTitle')}</KText>
          </View>
          <KText variant="priceLg">{amount}</KText>
          <KText variant="caption">{t('checkout.mockSheetBody')}</KText>
          <Button title={t('checkout.mockSucceed')} variant="trust" size="lg" block loading={busy} onPress={onSucceed} />
          <Button title={t('checkout.mockFail')} variant="danger" block disabled={busy} onPress={onFail} />
          <Button title={t('checkout.mockCancel')} variant="ghost" block disabled={busy} onPress={onCancel} />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(43,23,16,0.5)' },
  sheet: {
    backgroundColor: Colors.paper,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: 20,
    gap: 12,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
