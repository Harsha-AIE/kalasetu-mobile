import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { consumerApi, type ConsumerOrder, type DamageClaim } from '../../../../../shared/src/api';
import { Colors } from '../../../../../shared/src/theme/colors';
import {
  AppBar,
  Button,
  Card,
  Chapter,
  CheckRow,
  EmptyState,
  Icon,
  Input,
  KText,
  Screen,
  StickyCTA,
  Timeline,
  TrustStrip,
} from '../../../../../shared/src/ui';
import { formatINR } from '../../../../../shared/src/utils/format';
import { useAppNavigation, useBackIntercept } from '../../navigation';
import { t } from '../../i18n';
import { useCatalogStore } from '../../store';
import { ArtworkRow } from './components/ArtworkRow';
import { PhotoPickSlot } from './components/PhotoPickSlot';
import { dateTime, errorMessage, firstName, hoursLeft } from './orderHelpers';
import { useNow } from './useNow';
import { usePhotoSlots } from './usePhotoSlots';

const ROLES = ['damage.photoCorner', 'damage.photoWhole', 'damage.photoPackaging'] as const;

/**
 * C11 Report damage. Physical damage in transit is the only return reason,
 * reported with up to 3 photos within the damage window (48 h by default).
 */
export const ReportDamageScreen: React.FC = () => {
  const { params, goBack, replace } = useAppNavigation();
  const orderId: string | undefined = params?.orderId;
  const windowHours = useCatalogStore((s) => s.settings?.damageWindowHours ?? 48);
  const now = useNow();

  const [order, setOrder] = useState<ConsumerOrder | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [claim, setClaim] = useState<DamageClaim | null>(null);
  const photos = usePhotoSlots(3, 'claim');

  const load = async () => {
    if (!orderId) {
      setLoadError(t('tracking.missing'));
      return;
    }
    try {
      setOrder(await consumerApi.order(orderId));
      setLoadError(null);
    } catch (err) {
      setLoadError(errorMessage(err));
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const dirty = !claim && (photos.dirty || description.trim().length > 0);
  const leave = () => {
    if (!dirty) {
      goBack();
      return;
    }
    Alert.alert(t('damage.leaveTitle'), t('damage.leaveBody'), [
      { text: t('damage.keepEditing'), style: 'cancel' },
      { text: t('damage.discard'), style: 'destructive', onPress: () => goBack() },
    ]);
  };
  useBackIntercept(() => {
    leave();
    return true;
  }, dirty);

  const header = <AppBar title={t('damage.title')} onBack={leave} backLabel={t('common.back')} />;

  if (!order) {
    return (
      <Screen header={header}>
        {loadError ? (
          <EmptyState icon="alert" title={t('tracking.errorTitle')} body={loadError}>
            <Button title={t('common.retry')} variant="secondary" block onPress={load} />
          </EmptyState>
        ) : (
          <ActivityIndicator color={Colors.terracotta} style={styles.loading} accessibilityLabel={t('common.loading')} />
        )}
      </Screen>
    );
  }

  const artist = firstName(order.artistName);
  const total = formatINR(order.pricing.total);

  if (claim) {
    return (
      <Screen header={<AppBar title={t('damage.title')} />}>
        <EmptyState icon="send" title={t('damage.sentTitle')} body={t('damage.sentBody', { code: claim.ticketCode })} style={styles.sent}>
          <TrustStrip icon="lock" text={t('damage.sentMoney', { amount: formatINR(claim.frozenAmount), artist })} />
          <Button title={t('damage.backToOrder')} block onPress={() => replace('TrackOrder', { orderId: order.id })} />
        </EmptyState>
      </Screen>
    );
  }

  const left = hoursLeft(order.damageWindowEndsAt, now);
  const open = order.canReportDamage && left > 0;

  const submit = async () => {
    if (photos.urls.length === 0) {
      setFormError(t('damage.needPhoto'));
      return;
    }
    if (description.trim().length < 10) {
      setFormError(t('damage.needDescription'));
      return;
    }
    setFormError(null);
    setSending(true);
    try {
      const res = await consumerApi.reportDamage(order.id, { description: description.trim(), photoUrls: photos.urls });
      setClaim(res);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen
      header={header}
      footer={
        <StickyCTA>
          <Button
            title={t('damage.send')}
            icon="send"
            block
            style={styles.flex}
            loading={sending}
            disabled={!open || photos.uploading}
            onPress={submit}
          />
        </StickyCTA>
      }
    >
      <Card tone="amber" flat padding={12}>
        <View style={styles.row}>
          <Icon name="clock" size={20} color={Colors.amberInk} />
          <KText variant="bodySm" color="amberInk" style={styles.flex} accessibilityLiveRegion="polite">
            <KText variant="bodySm" color="amberInk" weight={700}>
              {open ? t('damage.hoursLeft', { hours: left }) : t('damage.closedTitle')}{' '}
            </KText>
            {order.deliveredAt
              ? t('damage.deliveredAt', { date: dateTime(order.deliveredAt), window: windowHours })
              : t('damage.notDelivered')}
          </KText>
        </View>
      </Card>

      <ArtworkRow
        imageUrl={order.artwork.imageUrl}
        title={`${order.artwork.title} · ${order.code}`}
        subtitle={order.artistName}
        size={52}
        style={styles.mt16}
      />

      <KText variant="h3" style={styles.mt24} accessibilityRole="header">
        {t('damage.photosTitle')} <KText variant="caption">{t('damage.photosUpTo')}</KText>
      </KText>
      <View style={styles.grid}>
        {photos.slots.map((slot, i) => (
          <PhotoPickSlot
            key={ROLES[i]}
            role={t(ROLES[i])}
            hint={t('damage.addPhoto')}
            slot={slot}
            onPick={() => photos.pick(i)}
            onRemove={() => photos.remove(i)}
          />
        ))}
      </View>

      <KText variant="h3" style={styles.mt24} accessibilityRole="header">{t('damage.whatHappened')}</KText>
      <CheckRow radio checked label={t('damage.onlyReason')} sublabel={t('damage.onlyReasonBody')} onToggle={() => {}} style={styles.mt8} />
      <Input
        label={t('damage.describe')}
        value={description}
        onChangeText={(v) => { setDescription(v); setFormError(null); }}
        multiline
        maxLength={1000}
        placeholder={t('damage.describePlaceholder')}
        error={formError}
        containerStyle={styles.mt8}
        editable={open}
      />

      <Chapter title={t('damage.nextTitle')} style={styles.mt8} />
      <Timeline
        style={styles.mt12}
        steps={[
          {
            key: 'paused',
            title: t('damage.nextPaused'),
            body: t('damage.nextPausedBody', { artist }),
            state: 'now',
            icon: 'lock',
            money: { state: 'frozen', label: t('tracking.moneyFrozen', { amount: total }) },
          },
          { key: 'check', title: t('damage.nextCheck'), body: t('damage.nextCheckBody'), state: 'future', icon: 'eye' },
          { key: 'fix', title: t('damage.nextFix'), body: t('damage.nextFixBody', { artist }), state: 'future', icon: 'undo' },
        ]}
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  loading: { marginTop: 48 },
  sent: { marginTop: 32 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  flex: { flex: 1 },
  grid: { flexDirection: 'row', gap: 8, marginTop: 8 },
  mt8: { marginTop: 8 },
  mt12: { marginTop: 12 },
  mt16: { marginTop: 16 },
  mt24: { marginTop: 24 },
});
