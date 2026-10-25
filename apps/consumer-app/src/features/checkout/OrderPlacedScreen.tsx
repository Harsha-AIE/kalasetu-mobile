import React, { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { consumerApi, type ConsumerOrder, type PaymentMethod } from '../../../../../shared/src/api';
import {
  AppBar,
  Badge,
  Button,
  Card,
  Chapter,
  IconButton,
  KText,
  MoneyChip,
  Screen,
  Stamp,
  StickyCTA,
  Timeline,
} from '../../../../../shared/src/ui';
import { Colors } from '../../../../../shared/src/theme/colors';
import { formatDate, formatTime } from '../../../../../shared/src/utils/format';
import { toImageSource } from '../../../../../shared/src/utils/images';
import { useAppNavigation, useBackIntercept } from '../../navigation';
import { useUserStore } from '../../store';
import { t } from '../../i18n';
import { ErrorView, LoadingView } from '../explore/components/common';
import { errorMessage, firstName, formatINR, joinMeta, usePlatformRules } from '../explore/components/format';
import { CertificateCard } from '../details/components/DetailParts';
import { RakshaCard } from '../cart/components/Money';

const METHOD_LABEL: Record<PaymentMethod, () => string> = {
  upi: () => t('checkout.upi'),
  card: () => t('checkout.card'),
  netbanking: () => t('checkout.netbanking'),
};

/** C9 Order placed: confirmation, where the money is, what happens next, certificate preview. */
export const OrderPlacedScreen: React.FC = () => {
  const { params, reset, navigate } = useAppNavigation();
  const orderId: string | undefined = params?.orderId;
  const orderIds: string[] = params?.orderIds ?? [];
  const name = useUserStore((s) => firstName(s.me?.name ?? s.user?.name));
  const { damageHours } = usePlatformRules();

  const [order, setOrder] = useState<ConsumerOrder | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orderId) {
      setError(t('placed.loadError'));
      return;
    }
    try {
      setError(null);
      setOrder(await consumerApi.order(orderId));
    } catch (err) {
      setError(errorMessage(err, t('placed.loadError')));
    }
  }, [orderId]);

  useEffect(() => {
    load();
  }, [load]);

  const home = () => reset('Home');
  // The order is placed: hardware back goes home, not back into checkout.
  useBackIntercept(() => {
    reset('Home');
    return true;
  });
  const header = (
    <AppBar
      title={t('placed.title')}
      left={<IconButton icon="x" size={48} label={t('placed.close')} onPress={home} />}
    />
  );

  if (!order) {
    return (
      <Screen scroll={false}>
        {header}
        {error ? <ErrorView message={error} onRetry={load} /> : <LoadingView />}
      </Screen>
    );
  }

  const o = order;
  const artist = firstName(o.artistName);
  const amount = formatINR(o.pricing.total);
  const src = toImageSource(o.artwork.imageUrl);
  const method = o.payment?.method ? METHOD_LABEL[o.payment.method]() : t('checkout.upi');
  const area = o.shippingAddress.area || o.shippingAddress.city;
  const hours = damageHours ?? '';
  const others = orderIds.filter((id) => id !== o.id);

  return (
    <View style={styles.flex}>
      <Screen>
        {header}
        <View style={styles.hero}>
          <Stamp text={t('placed.heading')} size={84} />
          <KText variant="display" center accessibilityRole="header" style={styles.mt1}>
            {name ? t('placed.thanks', { name }) : t('placed.thanksGuest')}
          </KText>
          <KText variant="caption" center>
            {t('placed.meta', { code: o.code, date: formatDate(o.createdAt), time: formatTime(o.createdAt), method })}
          </KText>
          {others.length ? (
            <KText variant="caption" center>{t('placed.moreOrders', { codes: others.join(', ') })}</KText>
          ) : null}
        </View>

        <Card flat style={styles.mt}>
          <View style={styles.row}>
            {src ? <Image source={src} style={styles.thumb} accessibilityIgnoresInvertColors /> : <View style={styles.thumb} />}
            <View style={styles.flex}>
              <KText variant="h3">{o.artwork.title}</KText>
              <KText variant="caption">{joinMeta(o.artistName, o.artistPlace)}</KText>
              <View style={styles.priceRow}>
                <KText variant="price">{amount}</KText>
                <MoneyChip state="held" label={t('placed.heldSafely')} />
              </View>
            </View>
          </View>
        </Card>

        <RakshaCard style={styles.mt} text={t('placed.heldBody', { amount, artist })} />

        <Chapter title={t('placed.whatNext')} style={styles.mt2} />
        <Timeline
          style={styles.mt1}
          steps={[
            {
              title: t('placed.nextTold', { artist }),
              body: t('placed.nextToldBody', { artist, city: o.shippingAddress.city }),
              state: 'done',
            },
            { title: t('placed.nextPack', { artist }), body: t('placed.nextPackBody'), state: 'now', icon: 'box' },
            {
              title: t('placed.nextDeliver', { area }),
              body:
                hours === ''
                  ? undefined
                  : o.expectedDeliveryAt
                    ? t('placed.nextDeliverDate', { date: formatDate(o.expectedDeliveryAt, true), hours })
                    : t('placed.nextDeliverBody', { hours }),
              state: 'future',
              icon: 'truck',
            },
          ]}
        />

        <CertificateCard
          style={styles.mt1}
          pending
          qrSize={72}
          certificateId={o.certificateId}
          body={o.certificateId ? t('placed.certificateBody') : `${t('placed.certificatePending')}. ${t('placed.certificateBody')}`}
          qrLabel={t('placed.qrLabel')}
          header={
            <View style={styles.certHead}>
              <Badge label={t('placed.certificatePreview')} tone="auth" />
              <Stamp size={54} />
            </View>
          }
        />
      </Screen>

      <StickyCTA style={styles.cta}>
        <Button
          title={t('placed.track', { code: o.code })}
          icon="truck"
          block
          onPress={() => navigate('TrackOrder', { orderId: o.id })}
        />
        <Button title={t('placed.backHome')} variant="ghost" block onPress={home} />
      </StickyCTA>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { alignItems: 'center', gap: 4, paddingTop: 4 },
  mt1: { marginTop: 10 },
  mt: { marginTop: 16 },
  mt2: { marginTop: 24 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  thumb: { width: 64, height: 64, borderRadius: 12, backgroundColor: Colors.creamDeep },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4, flexWrap: 'wrap' },
  certHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cta: { flexDirection: 'column', alignItems: 'stretch', gap: 4 },
});
