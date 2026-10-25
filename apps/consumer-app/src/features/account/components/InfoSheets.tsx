import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { CheckRow, Icon, KText, TrustStrip } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';
import { Sheet } from './Sheet';

interface InfoSheetProps {
  visible: boolean;
  onClose: () => void;
}

/** Payment methods: nothing is stored; Razorpay is chosen at checkout. */
export const PaymentsSheet: React.FC<InfoSheetProps> = ({ visible, onClose }) => (
  <Sheet visible={visible} title={t('account.payments')} onClose={onClose}>
    <View style={styles.row}>
      <Icon name="wallet" size={24} color={Colors.terracottaDeep} />
      <View style={styles.grow}>
        <KText variant="h3">{t('account.paymentsRazorpay')}</KText>
        <KText variant="bodySm">{t('account.paymentsBody')}</KText>
      </View>
    </View>
    <TrustStrip title={`${t('raksha.name')}.`} text={t('raksha.login')} />
  </Sheet>
);

/** Language: English only in this build. */
export const LanguageSheet: React.FC<InfoSheetProps> = ({ visible, onClose }) => (
  <Sheet visible={visible} title={t('account.language')} onClose={onClose}>
    <CheckRow radio checked label="English" onToggle={onClose} />
    <KText variant="caption">{t('account.languageMore')}</KText>
  </Sheet>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  grow: { flex: 1, gap: 2 },
});
