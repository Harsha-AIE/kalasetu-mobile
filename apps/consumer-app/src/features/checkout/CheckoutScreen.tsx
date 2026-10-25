import React, { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import {
  consumerApi,
  type Address,
  type CheckoutSession,
  type PaymentMethod,
  type Quote,
} from '../../../../../shared/src/api';
import {
  AppBar,
  Button,
  EmptyState,
  Icon,
  KText,
  Screen,
  StepDots,
  StickyCTA,
} from '../../../../../shared/src/ui';
import { Colors } from '../../../../../shared/src/theme/colors';
import { font } from '../../../../../shared/src/theme/typography';
import { toImageSource } from '../../../../../shared/src/utils/images';
import { useAppNavigation, useBackIntercept } from '../../navigation';
import { useBagStore, useSavedStore, useUserStore } from '../../store';
import { t } from '../../i18n';
import { ErrorView, LoadingView } from '../explore/components/common';
import { errorMessage, firstName, formatINR, usePlatformRules } from '../explore/components/format';
import { BillSummary, RakshaCard, totalsFromQuote } from '../cart/components/Money';
import { AddressSection } from './components/AddressSection';
import { EscrowFlow } from './components/EscrowFlow';
import { MockPaymentSheet } from './components/MockPaymentSheet';
import { PayOption } from './components/PayOption';

const METHODS: { key: PaymentMethod; title: () => string; subtitle?: () => string }[] = [
  { key: 'upi', title: () => t('checkout.upi'), subtitle: () => t('checkout.upiApps') },
  { key: 'card', title: () => t('checkout.card') },
  { key: 'netbanking', title: () => t('checkout.netbanking') },
];

/** C8 Checkout: money path first, then address and payment method; Razorpay (mock sheet in test mode). */
export const CheckoutScreen: React.FC = () => {
  const { goBack, canGoBack, replace, reset, navigate } = useAppNavigation();
  const items = useBagStore((s) => s.items);
  const removeFromBag = useBagStore((s) => s.remove);
  const me = useUserStore((s) => s.me);
  const { gstPercent, damageHours } = usePlatformRules(items[0]?.pricing);

  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [addressId, setAddressId] = useState<string | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [session, setSession] = useState<CheckoutSession | null>(null);
  const [confirming, setConfirming] = useState(false);

  const ids = items.map((i) => i.id);
  const idsKey = ids.join(',');

  const load = useCallback(async () => {
    if (!idsKey) return;
    setLoadError(null);
    try {
      const [list, q] = await Promise.all([consumerApi.addresses(), consumerApi.quote(idsKey.split(','))]);
      setAddresses(list);
      setAddressId((cur) => cur ?? (list.find((a) => a.isDefault) ?? list[0])?.id ?? null);
      setQuote(q);
    } catch (err) {
      setLoadError(errorMessage(err, t('checkout.loadError')));
    }
  }, [idsKey]);

  useEffect(() => {
    load();
  }, [load]);

  const back = () => (canGoBack ? goBack() : reset('Home'));

  const cancelSession = async (message: string) => {
    const s = session;
    setSession(null);
    setPayError(message);
    if (s) consumerApi.cancelPayment(s.paymentId).catch(() => {});
  };

  // Android back closes the payment sheet first.
  useBackIntercept(() => {
    if (session && !confirming) {
      cancelSession(t('checkout.paymentCancelled'));
      return true;
    }
    return !!session;
  }, !!session);

  if (!items.length) {
    return (
      <Screen>
        <AppBar title={t('checkout.title')} onBack={back} backLabel={t('common.back')} />
        <EmptyState icon="bag" title={t('checkout.emptyCart')} style={styles.empty}>
          <Button title={t('cart.browse')} block onPress={() => navigate('Discover', { view: 'artworks' })} />
        </EmptyState>
      </Screen>
    );
  }

  const header = (
    <AppBar
      title={t('checkout.title')}
      onBack={back}
      backLabel={t('common.back')}
      right={<KText variant="caption">{t('checkout.step', { current: 2, total: 3 })}</KText>}
    />
  );

  if (!addresses || !quote) {
    return (
      <Screen scroll={false}>
        {header}
        {loadError ? <ErrorView message={loadError} onRetry={load} /> : <LoadingView />}
      </Screen>
    );
  }

  const totals = totalsFromQuote(quote);
  const total = formatINR(totals.total);
  const anyUnavailable = quote.lines.some((l) => !l.available);
  const artists = Array.from(new Set(items.map((i) => i.artistName)));
  const artistFirst = artists.length === 1 ? firstName(artists[0]) : null;

  const pay = async () => {
    setPayError(null);
    if (!addressId) {
      setPayError(t('checkout.addressNeeded'));
      return;
    }
    if (anyUnavailable) {
      setPayError(t('checkout.unavailable'));
      return;
    }
    setStarting(true);
    try {
      const s = await consumerApi.checkout({ artworkIds: ids, addressId, paymentMethod: method });
      if (s.provider === 'mock') {
        setSession(s);
      } else {
        // The native Razorpay checkout module is not bundled in this build.
        consumerApi.cancelPayment(s.paymentId).catch(() => {});
        setPayError(t('checkout.liveUnavailable'));
      }
    } catch (err) {
      setPayError(errorMessage(err, t('checkout.paymentFailed')));
    } finally {
      setStarting(false);
    }
  };

  const confirmMock = async () => {
    if (!session) return;
    setConfirming(true);
    try {
      const result = await consumerApi.completeMockPayment(session);
      session.quote.lines.forEach((l) => removeFromBag(l.artworkId));
      useSavedStore.getState().fetch();
      setSession(null);
      const first = result.orders[0];
      if (first) replace('OrderPlaced', { orderId: first.id, orderIds: result.orders.map((o) => o.id) });
      else reset('OrdersList');
    } catch (err) {
      setSession(null);
      setPayError(errorMessage(err, t('checkout.paymentFailed')));
    } finally {
      setConfirming(false);
    }
  };

  return (
    <View style={styles.flex}>
      <Screen>
        {header}
        <StepDots total={3} current={1} />

        <RakshaCard
          style={styles.mt}
          title={t('checkout.moneyPath')}
          text={
            artistFirst
              ? t('checkout.heldBody', { amount: total, artist: artistFirst })
              : t('cart.heldBodyMany', { amount: total })
          }
        >
          <EscrowFlow
            nodes={[
              { icon: 'user', label: t('checkout.youPay') },
              { icon: 'lock', label: t('checkout.kalasetuHolds'), hold: true },
              { icon: 'package', label: t('checkout.delivered') },
              { icon: 'bank', label: artistFirst ? t('checkout.artistPaid', { artist: artistFirst }) : t('checkout.artistsPaid') },
            ]}
          />
        </RakshaCard>

        <View style={styles.lines}>
          {items.map((a) => {
            const src = toImageSource(a.imageUrl);
            const line = quote.lines.find((l) => l.artworkId === a.id);
            return (
              <View key={a.id} style={styles.line}>
                {src ? <Image source={src} style={styles.thumb} accessibilityIgnoresInvertColors /> : <View style={styles.thumb} />}
                <View style={styles.flex}>
                  <KText variant="h3">{a.title}</KText>
                  <KText variant="caption">{t('checkout.byLine', { artist: a.artistName, artForm: a.artForm ?? '' }).replace(/ · $/, '')}</KText>
                  <KText variant="price">{formatINR(a.pricing.buyerPrice)}</KText>
                  {line && !line.available ? (
                    <KText variant="caption" color="roseInk">{t('cart.unavailable')}</KText>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>

        <KText variant="h3" style={styles.mt2} accessibilityRole="header">{t('checkout.deliverTo')}</KText>
        <View style={styles.mt1}>
          <AddressSection
            addresses={addresses}
            selectedId={addressId}
            onSelect={setAddressId}
            onAdded={(list, added) => {
              setAddresses(list);
              if (added) setAddressId(added.id);
            }}
            defaultName={me?.name}
            defaultPhone={me?.phone}
          />
        </View>

        <KText variant="h3" style={styles.mt2} accessibilityRole="header">{t('checkout.payWith')}</KText>
        <View style={[styles.methods, styles.mt1]} accessibilityRole="radiogroup">
          {METHODS.map((m) => (
            <PayOption
              key={m.key}
              radio
              title={m.title()}
              subtitle={m.subtitle?.()}
              selected={method === m.key}
              onPress={() => setMethod(m.key)}
            />
          ))}
        </View>

        <BillSummary style={styles.mt2} totals={totals} gstPercent={gstPercent} totalLabel={t('checkout.totalHeld')} />

        {damageHours ? (
          <View style={[styles.note, styles.mt1]}>
            <Icon name="undo" size={16} color={Colors.muted} />
            <KText variant="caption" style={styles.flex}>{t('checkout.damageNote', { hours: damageHours })}</KText>
          </View>
        ) : null}
      </Screen>

      <StickyCTA style={styles.cta}>
        {payError ? (
          <View style={styles.err} accessibilityLiveRegion="polite">
            <Icon name="alert" size={16} color={Colors.roseInk} />
            <Text style={styles.errText}>{payError}</Text>
          </View>
        ) : null}
        <Button
          title={t('checkout.pay', { amount: total })}
          icon="lock"
          size="lg"
          block
          loading={starting}
          disabled={anyUnavailable}
          onPress={pay}
        />
        <KText variant="caption" center style={styles.secured}>{t('checkout.securedBy')}</KText>
      </StickyCTA>

      <MockPaymentSheet
        visible={!!session}
        amount={formatINR(session?.amount ?? totals.total)}
        busy={confirming}
        onSucceed={confirmMock}
        onFail={() => cancelSession(t('checkout.paymentFailed'))}
        onCancel={() => cancelSession(t('checkout.paymentCancelled'))}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  empty: { marginTop: 32 },
  mt1: { marginTop: 10 },
  mt: { marginTop: 16 },
  mt2: { marginTop: 24 },
  lines: { gap: 12, marginTop: 16 },
  line: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  thumb: { width: 64, height: 64, borderRadius: 12, backgroundColor: Colors.creamDeep },
  methods: { gap: 8 },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  cta: { flexDirection: 'column', alignItems: 'stretch', gap: 6 },
  secured: { fontSize: 12.5 },
  err: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  errText: { ...font('sans', 500), fontSize: 13.5, lineHeight: 18, color: Colors.roseInk, flex: 1 },
});
