import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { formatINR } from '../../../../../shared/src/utils/format';
import { artistApi, type ArtistDashboard } from '../../../../../shared/src/api';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ImageSlider,
  KText,
  ProgressBar,
  Screen,
  SectionHeader,
  type SliderItem,
} from '../../../../../shared/src/ui';
import { useAppNavigation } from '../../navigation';
import { useArtistAuthStore, useUploadDraftStore } from '../../store';
import { t } from '../../i18n';
import { useRemote } from './useRemote';
import { coverOf, sizeText } from './helpers';
import { StatTiles } from './StatTiles';
import { WalletCard } from './WalletCard';
import { OrderRow, TodayTaskCard } from './OrderBits';

const PICKUP_STATES = ['placed', 'pickup_scheduled', 'ready_for_pickup'];

/** A3 artist home: greeting, 3 tiles, today's task, wallet, artwork slider, the three actions, story, recent orders. */
export const DashboardScreen: React.FC = () => {
  const { navigate } = useAppNavigation();
  const me = useArtistAuthStore((s) => s.me);
  const { data, error, loading, refreshing, refresh, reload } = useRemote<ArtistDashboard>(() => artistApi.dashboard());

  const startUpload = () => {
    useUploadDraftStore.getState().reset();
    navigate('UploadArtwork');
  };

  if (loading && !data) {
    return (
      <Screen>
        <ActivityIndicator color={Colors.terracotta} style={{ marginTop: 64 }} />
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen>
        <EmptyState icon="wifi-off" title={t('dashboard.loadError')} body={error ?? undefined} style={{ marginTop: 48 }}>
          <Button title={t('common.retry')} icon="refresh" block onPress={reload} />
        </EmptyState>
      </Screen>
    );
  }

  const name = data.greetingName || me?.name?.split(' ')[0] || '';
  const task = data.todayTask && PICKUP_STATES.includes(data.todayTask.status) ? data.todayTask : null;

  const slides: SliderItem[] = data.artworks
    .filter((a) => coverOf(a))
    .map((a) => ({
      key: a.id,
      source: coverOf(a),
      title: a.title,
      description: [a.price ? formatINR(a.price) : null, sizeText(a.widthIn, a.heightIn), a.artForm].filter(Boolean).join(' · '),
      tag: t(`artworks.status.${a.status}` as const),
    }));

  const story = Math.max(0, Math.min(100, data.storyProgressPercent));

  return (
    <Screen refreshing={refreshing} onRefresh={refresh} contentStyle={styles.content}>
      <Pressable
        onPress={() => navigate('Profile')}
        accessibilityRole="button"
        accessibilityLabel={t('dashboard.openProfile')}
        style={styles.greeting}
      >
        <Avatar source={me?.avatarUrl} name={me?.name ?? name} size={56} verified={data.tiles.verified} />
        <View style={{ flex: 1 }}>
          <KText variant="caption">{t('dashboard.greeting')}</KText>
          <KText variant="display" style={styles.name} numberOfLines={1}>{t('dashboard.name', { name })}</KText>
        </View>
      </Pressable>

      <StatTiles
        verified={data.tiles.verified}
        listings={data.tiles.listings}
        rating={data.tiles.rating}
        reviewCount={data.tiles.reviewCount}
        onVerified={() => navigate('Verification')}
        onListings={() => navigate('ArtworkGallery', { tab: 'live' })}
        onRating={() => navigate('RateReview')}
      />

      {task ? (
        <View style={styles.section}>
          <TodayTaskCard order={task} onOpen={() => navigate('OrderDetail', { orderId: task.id })} />
        </View>
      ) : null}

      <View style={styles.section}>
        <WalletCard
          totalEarned={data.totalEarned}
          remaining={data.remainingPayments}
          buckets={data.wallet}
          onOpen={() => navigate('EarningsPayouts')}
        />
      </View>

      <SectionHeader
        title={t('dashboard.myArtworks')}
        actionLabel={t('common.viewAll')}
        onAction={() => navigate('ArtworkGallery')}
        style={styles.sectionHead}
      />
      {slides.length ? (
        <ImageSlider
          items={slides}
          height={240}
          onPressItem={() => navigate('ArtworkGallery')}
          style={styles.sliderGap}
        />
      ) : (
        <Card flat tone="sunken" style={styles.sliderGap}>
          <KText variant="h3">{t('dashboard.noArtworksTitle')}</KText>
          <KText variant="bodySm" color="muted" style={{ marginTop: 4 }}>{t('dashboard.noArtworksBody')}</KText>
        </Card>
      )}

      <View style={styles.actions}>
        <Button title={t('dashboard.myOrders')} icon="package" variant="secondary" size="lg" block onPress={() => navigate('MyOrders')} />
        <Button title={t('dashboard.upload')} icon="plus" size="big" block onPress={startUpload} />
        <Button
          title={t('dashboard.earnings')}
          icon="wallet"
          variant="secondary"
          size="lg"
          block
          onPress={() => navigate('EarningsPayouts')}
        />
      </View>

      <Card flat style={styles.section}>
        <View style={styles.storyHead}>
          <KText variant="h3">{t('dashboard.storyTitle')}</KText>
          <KText variant="label" color="amberInk">{t('dashboard.storyTold', { percent: story })}</KText>
        </View>
        <ProgressBar value={story / 100} color={Colors.terracotta} style={{ marginTop: 10 }} />
        {data.nextStoryChapter ? (
          <KText variant="bodySm" color="muted" style={{ marginTop: 8 }}>
            {t('dashboard.storyNext', { chapter: data.nextStoryChapter })}
          </KText>
        ) : null}
        <Button
          title={t('dashboard.storyContinue')}
          icon="book"
          variant="secondary"
          block
          onPress={() => navigate('StoryBuilder')}
          style={{ marginTop: 12 }}
        />
      </Card>

      {data.recentOrders.length ? (
        <>
          <SectionHeader
            title={t('dashboard.recentOrders')}
            actionLabel={t('common.seeAll')}
            onAction={() => navigate('MyOrders')}
            style={styles.sectionHead}
          />
          <View>
            {data.recentOrders.map((o, i) => (
              <OrderRow
                key={o.id}
                order={o}
                last={i === data.recentOrders.length - 1}
                onPress={() => navigate('OrderDetail', { orderId: o.id })}
              />
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: { paddingTop: 8, paddingBottom: 32 },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, marginBottom: 12 },
  name: { fontSize: 25, lineHeight: 30 },
  section: { marginTop: 16 },
  sectionHead: { marginTop: 24, marginBottom: 10 },
  sliderGap: { marginTop: 0 },
  actions: { gap: 10, marginTop: 20 },
  storyHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
