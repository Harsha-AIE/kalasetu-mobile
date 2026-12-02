import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { consumerApi, type ConsumerOrder, type ShelfView, type SupportTicket } from '../../../../../shared/src/api';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { AppBar, Button, RowLink, Screen, TrustStrip } from '../../../../../shared/src/ui';
import { useAppNavigation } from '../../navigation';
import { t } from '../../i18n';
import { useUserStore } from '../../store';
import { isActiveOrder, statusLabel } from '../orders/orderHelpers';
import { AddressesSheet } from './addresses/AddressesSheet';
import { LanguageSheet, PaymentsSheet } from './components/InfoSheets';
import { ProfileCard } from './components/ProfileCard';
import { ShelfLinkCard } from './components/ShelfLinkCard';
import { SupportSheet } from './support/SupportSheet';

type SheetKey = 'addresses' | 'payments' | 'language' | 'support' | null;

/** Plural-aware count line, e.g. "1 certificate" / "2 certificates". */
const count = (n: number, one: Parameters<typeof t>[0], many: Parameters<typeof t>[0]) => t(n === 1 ? one : many, { count: n });

/**
 * C13 Account: profile, My Kala Shelf first, then orders, addresses,
 * certificates, payments, language, help, the privacy line and log out.
 */
export const AccountScreen: React.FC = () => {
  const { navigate, switchTab, reset } = useAppNavigation();
  const me = useUserStore((s) => s.me);
  const refreshMe = useUserStore((s) => s.refreshMe);
  const logout = useUserStore((s) => s.logout);

  const [shelf, setShelf] = useState<ShelfView | null>(null);
  const [orders, setOrders] = useState<ConsumerOrder[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [sheet, setSheet] = useState<SheetKey>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    await Promise.all([
      refreshMe(),
      consumerApi.shelf().then(setShelf).catch(() => {}),
      consumerApi.orders(undefined, 1).then((p) => setOrders(p.items)).catch(() => {}),
      consumerApi.tickets().then(setTickets).catch(() => {}),
    ]);
  }, [refreshMe]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const confirmLogout = () =>
    Alert.alert(t('account.logoutConfirm'), t('account.logoutBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('account.logout'),
        style: 'destructive',
        onPress: () => {
          logout();
          reset('Login');
        },
      },
    ]);

  const certs = shelf?.certificates.length ?? 0;
  const stories = shelf?.stories.length ?? 0;
  const shelfSub = [
    count(certs, 'account.certOne', 'account.certMany'),
    count(stories, 'account.storyOne', 'account.storyMany'),
    t('account.yourWall'),
  ].join(' · ');

  const latest = orders.find(isActiveOrder) ?? orders[0];
  const ordersSub = latest ? `${latest.code} ${statusLabel(latest).toLowerCase()}` : t('account.ordersNone');
  const def = me?.addresses?.find((a) => a.isDefault) ?? me?.addresses?.[0];
  const addressSub = def ? [def.line1, def.area, `${def.city} ${def.pincode}`].filter(Boolean).join(', ') : t('account.addressesNone');
  const firstCert = shelf?.certificates[0]?.certificateId;
  const certSub = firstCert
    ? certs > 1
      ? t('account.certsMore', { id: firstCert, more: certs - 1 })
      : t('account.certsOne', { id: firstCert })
    : t('account.certsNone');
  const openTickets = tickets.filter((tk) => tk.status === 'open' || tk.status === 'replied');
  const helpSub = openTickets.length
    ? openTickets.length === 1
      ? t('account.helpOpenOne', { code: openTickets[0].code })
      : t('account.helpOpenMany', { count: openTickets.length })
    : t('account.helpNone');

  return (
    <Screen header={<AppBar large title={t('account.title')} />} refreshing={refreshing} onRefresh={onRefresh}>
      <ProfileCard
        me={me}
        artistsSupported={shelf?.artistsSupported ?? 0}
        isPatron={!!shelf?.isKalaPatron}
        onPress={() => navigate('EditProfile')}
      />

      <ShelfLinkCard subtitle={shelfSub} onPress={() => navigate('KalaShelf')} />

      <View style={styles.group}>
        <RowLink icon="package" title={t('account.orders')} subtitle={ordersSub} onPress={() => switchTab('OrdersList')} />
        <RowLink icon="pin" title={t('account.addresses')} subtitle={addressSub} onPress={() => setSheet('addresses')} />
        <RowLink icon="badge-c" title={t('account.certificates')} subtitle={certSub} onPress={() => navigate('KalaShelf', { section: 'certs' })} />
        <RowLink icon="wallet" title={t('account.payments')} subtitle={t('account.paymentsSub')} onPress={() => setSheet('payments')} />
        <RowLink icon="globe" title={t('account.language')} subtitle="English" onPress={() => setSheet('language')} />
        <RowLink icon="help" title={t('account.help')} subtitle={helpSub} onPress={() => setSheet('support')} last />
      </View>

      <TrustStrip icon="lock" text={t('common.privacyArtist')} style={styles.mt} />
      <Button title={t('account.logout')} icon="logout" variant="secondary" block onPress={confirmLogout} style={styles.mt} />

      <AddressesSheet visible={sheet === 'addresses'} onClose={() => { setSheet(null); refreshMe(); }} />
      <PaymentsSheet visible={sheet === 'payments'} onClose={() => setSheet(null)} />
      <LanguageSheet visible={sheet === 'language'} onClose={() => setSheet(null)} />
      <SupportSheet
        visible={sheet === 'support'}
        onClose={() => setSheet(null)}
        onChanged={() => consumerApi.tickets().then(setTickets).catch(() => {})}
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  group: {
    marginTop: 16,
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  mt: { marginTop: 16 },
});
