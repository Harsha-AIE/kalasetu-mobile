/**
 * A9 Shareable public portfolio: cover, name, bio, stats and a grid of live
 * works, plus a Share button pointing at the public website page.
 */
import React from 'react';
import { Image, ScrollView, Share, StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { formatINR } from '../../../../../shared/src/utils/format';
import { toImageSource } from '../../../../../shared/src/utils/images';
import {
  AppBar,
  Button,
  Card,
  EmptyState,
  KText,
  Screen,
} from '../../../../../shared/src/ui';
import { publicApi, type ArtistPublicProfile } from '../../../../../shared/src/api';
import { useAppNavigation } from '../../navigation';
import { useArtistAuthStore } from '../../store';
import { t } from '../../i18n';
import { useRemote } from '../dashboard/useRemote';

export const PortfolioScreen: React.FC = () => {
  const { goBack, canGoBack } = useAppNavigation();
  const me = useArtistAuthStore((s) => s.me);
  const slug = me?.artistProfile?.slug ?? me?.id ?? '';

  const { data, error, loading, reload } = useRemote<ArtistPublicProfile>(() => publicApi.artist(slug), [slug]);

  const artist = data?.artist;
  const works = data?.works ?? [];
  const cover = artist?.coverUrl || artist?.avatarUrl;
  const place = [artist?.district || artist?.village, artist?.state].filter(Boolean).join(', ');

  const share = async () => {
    try {
      await Share.share({
        title: artist?.name,
        message: `${t('portfolio.shareMessage', { name: artist?.name ?? '' })}\nhttps://kalasetuco.com/artists/${slug}`,
        url: `https://kalasetuco.com/artists/${slug}`,
      });
    } catch {
      // Sharing is optional; nothing to do on web/unsupported platforms.
    }
  };

  return (
    <Screen
      header={
        <AppBar
          title={t('portfolio.title')}
          onBack={canGoBack ? goBack : undefined}
          backLabel={t('common.back')}
          right={artist ? <Button title={t('portfolio.share')} icon="share" variant="secondary" onPress={share} /> : undefined}
        />
      }
      refreshing={false}
      contentStyle={styles.content}
    >
      {loading && !data ? (
        <EmptyState icon="wifi-off" title={t('portfolio.loading')} />
      ) : error && !data ? (
        <EmptyState icon="wifi-off" title={t('portfolio.loadError')} body={error ?? undefined}>
          <Button title={t('common.retry')} icon="refresh" block onPress={reload} />
        </EmptyState>
      ) : artist ? (
        <>
          <Card flat padding={0}>
            {cover ? (
              <Image source={toImageSource(cover)} style={styles.cover} resizeMode="cover" accessibilityIgnoresInvertColors />
            ) : null}
            <View style={styles.coverBody}>
              <KText variant="h2" color="ink">{artist.name}</KText>
              <KText variant="bodySm" color="muted">{[artist.artForm, artist.artFormStyle].filter(Boolean).join(', ') || t('portfolio.artist')}</KText>
              {place ? <KText variant="caption" color="muted">{place}</KText> : null}
            </View>
          </Card>

          <View style={styles.stats}>
            <Stat label={t('portfolio.works')} value={String(artist.stats.works)} />
            <Stat label={t('portfolio.rating')} value={artist.stats.rating ? artist.stats.rating.toFixed(1) : '—'} />
            <Stat label={t('portfolio.reviews')} value={String(artist.stats.reviewCount)} />
          </View>

          {artist.bio ? (
            <View style={styles.block}>
              <KText variant="h3">{t('portfolio.about')}</KText>
              <KText variant="body" color="ink" style={{ marginTop: 6 }}>{artist.bio}</KText>
            </View>
          ) : null}

          {(artist.awards?.length ?? 0) ? (
            <View style={styles.block}>
              <KText variant="h3">{t('portfolio.awards')}</KText>
              {artist.awards.map((a, i) => (
                <KText key={i} variant="body" color="ink" style={{ marginTop: 4 }}>· {a}</KText>
              ))}
            </View>
          ) : null}

          <View style={styles.block}>
            <KText variant="h3">{t('portfolio.works')}</KText>
            {works.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.works}>
                {works.map((w) => (
                  <View key={w.id} style={styles.work}>
                    {w.imageUrl ? <Image source={toImageSource(w.imageUrl)} style={styles.workImg} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
                    <KText variant="caption" numberOfLines={1}>{w.title}</KText>
                    <KText variant="caption" weight={700} color="forestDeep">{formatINR(w.pricing?.buyerPrice ?? 0)}</KText>
                  </View>
                ))}
              </ScrollView>
            ) : (
              <KText variant="caption" color="muted" style={{ marginTop: 6 }}>{t('portfolio.noWorks')}</KText>
            )}
          </View>
        </>
      ) : null}
    </Screen>
  );
};

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={styles.stat}>
    <KText variant="h2" color="ink">{value}</KText>
    <KText variant="caption" color="muted">{label}</KText>
  </View>
);

const styles = StyleSheet.create({
  content: { gap: 14, paddingBottom: 32 },
  cover: { width: '100%', height: 180, backgroundColor: Colors.creamDeep },
  coverBody: { padding: 16, gap: 2 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, alignItems: 'center', backgroundColor: Colors.paper, borderWidth: 1.5, borderColor: Colors.line, borderRadius: Radius.md, paddingVertical: 14, gap: 2 },
  block: { gap: 2 },
  works: { gap: 10, paddingRight: 16 },
  work: { width: 140, gap: 2 },
  workImg: { width: 140, height: 140, borderRadius: Radius.md, backgroundColor: Colors.creamDeep },
});
