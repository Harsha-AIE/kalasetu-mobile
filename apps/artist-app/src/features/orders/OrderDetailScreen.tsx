/**
 * A8 Order detail and pickup. A Pickup Code, a packing checklist (3 ticks + 3
 * packing photos) and a Ready button that unlocks only when all 4 steps are
 * done. That is the only status the artist sets: KalaSetu moves the rest.
 */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { font } from '../../../../../shared/src/theme/typography';
import { formatINR } from '../../../../../shared/src/utils/format';
import {
  AppBar,
  Badge,
  Button,
  Card,
  CheckRow,
  Icon,
  KeyValue,
  KText,
  MoneyChip,
  PhotoSlot,
  RowLink,
  Screen,
  StickyCTA,
  Timeline,
  TrustStrip,
  orderStepsToTimeline,
} from '../../../../../shared/src/ui';
import { artistApi, type ArtistOrder, type PackingUpdate } from '../../../../../shared/src/api';
import { useAppNavigation } from '../../navigation';
import { useArtistSettingsStore } from '../../store';
import { t } from '../../i18n';
import { LoadGate, Notice, Thumb, confirmAsk, errorMessage, formatWindow, pickAndUpload, useRemote } from './kit';
import { isPickupStage, orderMoney, StatusBadge } from './orderParts';

type TickKey = 'dry' | 'signedAndStickered' | 'wrappedFlat';

const TICKS: { key: TickKey; label: () => string }[] = [
  { key: 'dry', label: () => t('pickup.itemDry') },
  { key: 'signedAndStickered', label: () => t('pickup.itemSigned') },
  { key: 'wrappedFlat', label: () => t('pickup.itemWrapped') },
];

const PHOTO_SLOTS = [() => t('pickup.photoFront'), () => t('pickup.photoBack'), () => t('pickup.photoSignature')];

export const OrderDetailScreen: React.FC = () => {
  const { params, goBack, navigate } = useAppNavigation();
  const orderId: string = params?.orderId ?? '';
  const settings = useArtistSettingsStore((s) => s.settings);
  const holdDays = settings?.payoutHoldDays ?? 7;

  const remote = useRemote(() => artistApi.order(orderId), [orderId]);
  const order = remote.data;

  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);

  // The backend lets the artist pack from the moment the order is placed, but
  // "ready for pickup" can only be marked once KalaSetu has scheduled the pickup.
  const editable = order?.status === 'placed' || order?.status === 'pickup_scheduled';
  const readyStage = order?.status === 'pickup_scheduled';
  const photos = order?.packing.photoUrls ?? [];
  const photosDone = photos.filter(Boolean).length >= 3;
  const doneCount = order ? TICKS.filter((x) => order.packing[x.key]).length + (photosDone ? 1 : 0) : 0;
  const allDone = doneCount === 4;
  const canReady = !!order && readyStage && allDone && order.canMarkReady !== false;

  /** Optimistic checklist update; the server's answer wins. */
  const savePacking = async (patch: PackingUpdate, optimistic: Partial<ArtistOrder['packing']>) => {
    if (!order) return;
    const before = order;
    remote.setData({ ...order, packing: { ...order.packing, ...optimistic } });
    setMessage(null);
    try {
      const next = await artistApi.updatePacking(order.code, patch);
      remote.setData(next);
    } catch (err) {
      remote.setData(before);
      setMessage({ tone: 'bad', text: errorMessage(err) });
    }
  };

  const toggle = (key: TickKey) => {
    if (!order || !editable) return;
    const value = !order.packing[key];
    savePacking({ [key]: value }, { [key]: value });
  };

  const addPhoto = async (index: number) => {
    if (!order || !editable || uploadingSlot !== null) return;
    setUploadingSlot(index);
    setMessage(null);
    try {
      const url = await pickAndUpload('packing');
      if (url) {
        // Filled slots are replaced in place; an empty slot takes the next free position.
        const next = photos.filter(Boolean);
        if (index < next.length) next[index] = url;
        else next.push(url);
        const clean = next.slice(0, 3);
        await savePacking({ photoUrls: clean }, { photoUrls: clean, photosTaken: clean.length >= 3 });
      }
    } catch (err) {
      setMessage({ tone: 'bad', text: errorMessage(err) });
    } finally {
      setUploadingSlot(null);
    }
  };

  const nextEmptySlot = () => {
    const i = [0, 1, 2].find((n) => !photos[n]);
    if (i !== undefined) addPhoto(i);
  };

  const markReady = async () => {
    if (!order) return;
    const ok = await confirmAsk(t('pickup.readyConfirmTitle'), t('pickup.readyConfirmBody'), t('pickup.readyConfirm'));
    if (!ok) return;
    setBusy(true);
    setMessage(null);
    try {
      const next = await artistApi.markReady(order.code);
      remote.setData(next);
      setMessage({ tone: 'good', text: t('pickup.readyDone') });
    } catch (err) {
      setMessage({ tone: 'bad', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const pickup = order ? isPickupStage(order.status) : false;
  const title = order
    ? pickup
      ? t('pickup.title', { code: order.code })
      : t('pickup.orderTitle', { code: order.code })
    : '';

  const footer =
    order && readyStage ? (
      <StickyCTA style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
        {message ? <Notice tone={message.tone} text={message.text} /> : null}
        <Button
          title={t('pickup.ready')}
          subtitle={canReady ? undefined : t('pickup.readySub')}
          size="big"
          block
          disabled={!canReady}
          loading={busy}
          onPress={markReady}
        />
      </StickyCTA>
    ) : null;

  return (
    <Screen
      header={<AppBar title={title} onBack={goBack} backLabel={t('common.back')} />}
      footer={footer}
      refreshing={remote.refreshing}
      onRefresh={remote.refresh}
      contentStyle={{ gap: 16, paddingBottom: 40 }}
    >
      <LoadGate remote={remote}>
        {order ? (
          <>
            {pickup ? <PickupCodeCard order={order} /> : null}

            <ArtworkCard order={order} />

            {!readyStage && message ? <Notice tone={message.tone} text={message.text} /> : null}

            {pickup ? (
              <View style={{ gap: 10 }}>
                <View style={styles.headRow}>
                  <KText variant="h2" accessibilityRole="header">
                    {t('pickup.checklist')}
                  </KText>
                  <Badge
                    small
                    tone={allDone ? 'verified' : 'pending'}
                    label={t('pickup.checklistProgress', { done: doneCount, total: 4 })}
                  />
                </View>
                {TICKS.map((x) => (
                  <CheckRow
                    key={x.key}
                    label={x.label()}
                    checked={!!order.packing[x.key]}
                    onToggle={() => toggle(x.key)}
                    disabled={!editable}
                  />
                ))}
                <CheckRow
                  label={t('pickup.itemPhotos')}
                  sublabel={t('pickup.itemPhotosSub', { count: Math.min(3, photos.filter(Boolean).length) })}
                  checked={photosDone}
                  onToggle={nextEmptySlot}
                  disabled={!editable || photosDone}
                />
                <View style={styles.photos}>
                  {PHOTO_SLOTS.map((label, i) => (
                    <PhotoSlot
                      key={i}
                      label={label()}
                      hint={uploadingSlot === i ? t('pickup.uploading') : undefined}
                      source={photos[i] || undefined}
                      onPress={editable ? () => addPhoto(i) : undefined}
                      height={96}
                      style={{ flex: 1 }}
                    />
                  ))}
                </View>
                {editable && !photosDone ? (
                  <View style={styles.hint}>
                    <Icon name="camera" size={16} color={Colors.muted} />
                    <KText variant="caption" style={{ flex: 1 }}>
                      {t('pickup.photosNote')}
                    </KText>
                  </View>
                ) : null}
                {order.status === 'ready_for_pickup' ? <Notice tone="good" text={t('pickup.readyDone')} /> : null}
              </View>
            ) : null}

            {order.steps.length ? (
              <View style={{ gap: 10 }}>
                <KText variant="h2" accessibilityRole="header">
                  {t('pickup.progress')}
                </KText>
                <Card flat>
                  <Timeline
                    steps={orderStepsToTimeline(order.steps, {
                      moneyLabel: (s) => (s.moneyChip === 'held' ? `${t('money.held')} ${formatINR(order.pricing.artistNet)}` : null),
                    })}
                  />
                </Card>
              </View>
            ) : null}

            <MoneyCard order={order} holdDays={holdDays} />

            <Card flat padding={0}>
              <RowLink
                icon="help"
                title={t('pickup.needHelp')}
                subtitle={t('pickup.needHelpSub')}
                last
                onPress={() =>
                  navigate('HelpSupport', {
                    orderId: order.code,
                    category: pickup ? 'pickup_delay' : order.status === 'damage_claim' ? 'damage' : undefined,
                  })
                }
              />
            </Card>

            <TrustStrip icon="lock" text={t('common.privacyBuyer')} />
          </>
        ) : null}
      </LoadGate>
    </Screen>
  );
};

/* ---------------- pieces ---------------- */

const PickupCodeCard: React.FC<{ order: ArtistOrder }> = ({ order }) => {
  const code = order.pickup?.code ?? '';
  const slot = formatWindow(order.pickup?.windowStart, order.pickup?.windowEnd);
  if (!code) {
    return (
      <Card tone="sunken" flat>
        <View style={styles.hint}>
          <Icon name="calendar" size={20} color={Colors.maroon} />
          <KText variant="body" style={{ flex: 1 }}>
            {t('pickup.codeSoon')}
          </KText>
        </View>
      </Card>
    );
  }
  const digits = code.split('').join(' ');
  return (
    <View style={styles.codeCard}>
      {slot ? <Badge tone="verified" icon="truck" label={slot} style={{ alignSelf: 'center' }} /> : null}
      <KText variant="caption" center>
        {t('pickup.showCode')}
      </KText>
      <KText
        style={styles.code}
        accessibilityRole="text"
        accessibilityLabel={t('pickup.codeA11y', { digits })}
        selectable
      >
        {digits}
      </KText>
    </View>
  );
};

const ArtworkCard: React.FC<{ order: ArtistOrder }> = ({ order }) => {
  const money = orderMoney(order);
  const a = order.artwork;
  const size = a.widthIn && a.heightIn ? t('common.sizeInches', { w: a.widthIn, h: a.heightIn }) : null;
  return (
    <Card flat style={{ gap: 10 }}>
      <View style={styles.artRow}>
        <Thumb source={a.imageUrl} size={56} radius={10} />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.headRow}>
            <KText variant="h3" style={{ flex: 1 }}>
              {size ? `${a.title} · ${size}` : a.title}
            </KText>
            <StatusBadge status={order.status} />
          </View>
          <KText variant="caption">{t('pickup.buyerPrivate', { city: order.buyerCity })}</KText>
          <KText variant="caption">
            {t('orders.saleLine', { price: formatINR(order.pricing.price), net: '' })}
            <KText variant="caption" weight={700} color="forestDeep">
              {formatINR(order.pricing.artistNet)}
            </KText>
          </KText>
        </View>
      </View>
      <MoneyChip state={money.state} label={money.label} />
    </Card>
  );
};

const MoneyCard: React.FC<{ order: ArtistOrder; holdDays: number }> = ({ order, holdDays }) => {
  const p = order.pricing;
  return (
    <Card flat>
      <KText variant="h3">{t('pickup.money')}</KText>
      <View style={{ marginTop: 4 }}>
        <KeyValue label={t('pickup.salePrice')} value={formatINR(p.price)} />
        <KeyValue label={t('pickup.commission', { percent: p.commissionPercent })} value={`− ${formatINR(p.commission)}`} negative />
        <KeyValue
          label={p.shippingMode === 'at_checkout' ? t('pickup.shippingBuyer') : t('pickup.shippingIncluded')}
          value={p.shippingMode === 'at_checkout' ? formatINR(p.shippingFee) : formatINR(0)}
        />
        <KeyValue label={t('pickup.youReceive')} value={formatINR(p.artistNet)} total />
      </View>
      {order.ledgerState === 'on_hold' || !order.ledgerState ? (
        <KText variant="caption" style={{ marginTop: 6 }}>
          {t('pickup.holdNote', { days: holdDays })}
        </KText>
      ) : null}
    </Card>
  );
};

const styles = StyleSheet.create({
  codeCard: {
    backgroundColor: Colors.paper,
    borderWidth: 2,
    borderColor: Colors.forest,
    borderRadius: Radius.lg,
    paddingVertical: 18,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 6,
  },
  code: {
    ...font('serif', 700),
    fontSize: 50,
    lineHeight: 58,
    letterSpacing: 6,
    color: Colors.maroon,
    textAlign: 'center',
  },
  artRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  photos: { flexDirection: 'row', gap: 8 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
