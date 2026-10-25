import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { consumerApi, type ConsumerOrder } from '../../../../../shared/src/api';
import { Colors } from '../../../../../shared/src/theme/colors';
import {
  AppBar,
  Badge,
  Button,
  Card,
  Chapter,
  EmptyState,
  IconButton,
  Input,
  KText,
  Screen,
  StickyCTA,
} from '../../../../../shared/src/ui';
import { formatDate } from '../../../../../shared/src/utils/format';
import { useAppNavigation } from '../../navigation';
import { t } from '../../i18n';
import { useUserStore } from '../../store';
import { ArtworkRow } from './components/ArtworkRow';
import { HomePhotoPicker } from './components/HomePhotoPicker';
import { StarRating } from './components/StarRating';
import { ThankYouNote } from './components/ThankYouNote';
import { errorMessage, firstName } from './orderHelpers';
import { usePhotoSlots } from './usePhotoSlots';

/**
 * C12 Rate and review. Stars, a written review, an optional Ghar Mein Kala
 * home photo and an optional text Dhanyavaad Note that KalaSetu relays.
 */
export const RateReviewScreen: React.FC = () => {
  const { params, goBack, replace } = useAppNavigation();
  const orderId: string | undefined = params?.orderId;
  const me = useUserStore((s) => s.me);

  const [order, setOrder] = useState<ConsumerOrder | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [done, setDone] = useState(false);
  const photo = usePhotoSlots(1, 'review');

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

  const header = (
    <AppBar title={t('review.title')} left={<IconButton icon="x" label={t('common.close')} onPress={() => goBack()} />} />
  );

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
  const backToOrder = () => replace('TrackOrder', { orderId: order.id });

  if (done || order.reviewed) {
    return (
      <Screen header={header}>
        <EmptyState icon="heart" title={done ? t('review.thanksTitle') : t('review.alreadyTitle')} body={done ? t('review.thanks') : t('review.alreadyBody')} style={styles.sent}>
          {done && note.trim() ? <KText variant="caption" center>{t('review.noteSent', { artist })}</KText> : null}
          <Button title={t('damage.backToOrder')} block onPress={backToOrder} />
        </EmptyState>
      </Screen>
    );
  }

  const signature = t('review.signatureName', {
    name: firstName(me?.name) || t('review.aBuyer'),
    city: me?.city || order.shippingAddress.city,
  });

  const post = async () => {
    if (rating < 1) {
      setError(t('review.needRating'));
      return;
    }
    setError(null);
    setPosting(true);
    try {
      await consumerApi.review({
        orderId: order.id,
        rating,
        comment: comment.trim() || undefined,
        homePhotoUrl: photo.urls[0],
        thankYouNote: note.trim() || undefined,
      });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPosting(false);
    }
  };

  return (
    <Screen
      header={header}
      footer={
        order.canReview ? (
          <StickyCTA>
            <Button
              title={note.trim() ? t('review.post') : t('review.postOnly')}
              block
              style={styles.flex}
              loading={posting}
              disabled={photo.uploading}
              onPress={post}
            />
          </StickyCTA>
        ) : undefined
      }
    >
      <ArtworkRow
        imageUrl={order.artwork.imageUrl}
        title={order.artwork.title}
        subtitle={`${order.artistName} · ${t('review.orderCode', { code: order.code })}`}
      >
        <Badge label={t('review.verifiedPurchase')} tone="verified" icon="check" />
      </ArtworkRow>

      {!order.canReview ? (
        <Card tone="amber" flat padding={12} style={styles.mt16}>
          <KText variant="bodySm" color="amberInk">
            {order.expectedDeliveryAt
              ? t('review.notYetDate', { date: formatDate(order.expectedDeliveryAt, true) })
              : t('review.notYet')}
          </KText>
        </Card>
      ) : (
        <>
          <KText variant="h3" style={styles.mt24} accessibilityRole="header">{t('review.question')}</KText>
          <StarRating value={rating} onChange={(n) => { setRating(n); setError(null); }} />
          <Input
            label={t('review.yourReview')}
            value={comment}
            onChangeText={setComment}
            multiline
            maxLength={1000}
            placeholder={t('review.reviewPlaceholder')}
            error={error}
            containerStyle={styles.mt16}
          />

          <Chapter title={t('review.homePhoto')} style={styles.mt8} />
          <HomePhotoPicker slot={photo.slots[0]} onPick={() => photo.pick(0)} onRemove={() => photo.remove(0)} />

          <ThankYouNote artist={artist} signature={signature} value={note} onChange={setNote} />
        </>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  loading: { marginTop: 48 },
  sent: { marginTop: 32 },
  flex: { flex: 1 },
  mt8: { marginTop: 8, marginBottom: 12 },
  mt16: { marginTop: 16 },
  mt24: { marginTop: 24, marginBottom: 6 },
});
