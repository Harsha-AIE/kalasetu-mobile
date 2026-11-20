import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { publicApi, type ArtworkCard, type HomeFeed } from '../../../../../shared/src/api';
import { AppBar, Button, IconButton, KText, Screen, SectionHeader, SectionPanel, TrustStrip } from '../../../../../shared/src/ui';
import { useAppNavigation } from '../../navigation';
import { useUserStore } from '../../store';
import { t } from '../../i18n';
import { CartButton, ErrorView, LoadingView, SearchBar } from './components/common';
import { MiniArtwork } from './components/ArtworkCards';
import { ArtFormCircles, ArtistRow, HRow, SponsoredCard, StoryCard } from './components/HomeSections';
import { errorMessage, firstName } from './components/format';

/** C2 Home: Today's story, explore circles, verified artists, featured, sponsored, new arrivals grid. */
export const HomeScreen: React.FC = () => {
  const { navigate } = useAppNavigation();
  const name = useUserStore((s) => firstName(s.me?.name ?? s.user?.name));
  const [feed, setFeed] = useState<HomeFeed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      setFeed(await publicApi.home());
    } catch (err) {
      setError(errorMessage(err, t('home.loadError')));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const openArtwork = (a: ArtworkCard) => navigate('Details', { artworkId: a.id });
  const openArtist = (artistId: string) => navigate('ArtistProfile', { artistId });

  const header = (
    <AppBar
      large
      subtitle={name ? t('home.greeting', { name }) : t('home.greetingGuest')}
      title={t('home.title')}
      right={
        <>
          <CartButton />
          <IconButton icon="bell" size={48} label={t('common.notifications')} onPress={() => navigate('OrdersList')} />
        </>
      }
    />
  );

  if (!feed) {
    return (
      <Screen scroll={false}>
        {header}
        {error ? <ErrorView message={error} onRetry={load} /> : <LoadingView />}
      </Screen>
    );
  }

  // Grid of new arrivals in pairs (client drawing: a grid under the circles).
  const pairs: ArtworkCard[][] = [];
  feed.newArrivals.forEach((a, i) => (i % 2 ? pairs[pairs.length - 1].push(a) : pairs.push([a])));

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      {header}
      <SearchBar
        placeholder={t('home.searchPlaceholder')}
        accessibilityLabel={t('home.searchLabel')}
        onPress={() => navigate('Discover', { focus: true })}
      />

      {feed.todayStory ? (
        <StoryCard style={styles.gap} story={feed.todayStory} onRead={() => openArtist(feed.todayStory!.artist.id)} />
      ) : null}

      {feed.artForms.length ? (
        <SectionPanel style={styles.block}>
          <SectionHeader title={t('home.explore')} />
          <ArtFormCircles
            bleed={false}
            forms={feed.artForms}
            onPick={(f) => navigate('Discover', f ? { artForm: f.name, view: 'artworks' } : { view: 'artworks' })}
          />
        </SectionPanel>
      ) : null}

      <TrustStrip text={t('raksha.strip')} style={styles.gap} />

      {feed.newlyVerifiedArtists.length ? (
        <SectionPanel style={styles.block}>
          <SectionHeader
            title={t('home.newlyVerified')}
            actionLabel={t('common.seeAll')}
            onAction={() => navigate('Discover', { view: 'artists' })}
          />
          <ArtistRow bleed={false} artists={feed.newlyVerifiedArtists} onOpen={(a) => openArtist(a.id)} />
        </SectionPanel>
      ) : null}

      {feed.featured.length ? (
        <SectionPanel style={styles.block}>
          <SectionHeader title={t('home.featured')} />
          <HRow bleed={false}>
            {feed.featured.map((a) => (
              <MiniArtwork key={a.id} item={a} width={150} onPress={() => openArtwork(a)} />
            ))}
          </HRow>
        </SectionPanel>
      ) : null}

      {feed.sponsored.length ? (
        <SectionPanel style={styles.block}>
          <SectionHeader title={t('home.sponsored')} />
          {feed.sponsored.length === 1 ? (
            <SponsoredCard full item={feed.sponsored[0]} onPress={() => openArtwork(feed.sponsored[0])} />
          ) : (
            <HRow bleed={false}>
              {feed.sponsored.map((a) => (
                <SponsoredCard key={a.id} item={a} onPress={() => openArtwork(a)} />
              ))}
            </HRow>
          )}
          {feed.sponsoredArtists.length ? (
            <ArtistRow bleed={false} artists={feed.sponsoredArtists} onOpen={(a) => openArtist(a.id)} />
          ) : null}
          <KText variant="caption">{t('home.sponsoredNote')}</KText>
        </SectionPanel>
      ) : null}

      {pairs.length ? (
        <SectionPanel style={styles.block}>
          <SectionHeader
            title={t('home.newArrivals')}
            actionLabel={t('common.seeAll')}
            onAction={() => navigate('Discover', { view: 'artworks' })}
          />
          {pairs.map((pair) => (
            <View key={pair[0].id} style={styles.gridRow}>
              {pair.map((a) => (
                <MiniArtwork key={a.id} item={a} thumbHeight={160} onPress={() => openArtwork(a)} />
              ))}
              {pair.length === 1 ? <View style={{ flex: 1 }} /> : null}
            </View>
          ))}
          <Button
            title={t('home.viewAll', { count: feed.liveArtworkCount })}
            variant="secondary"
            iconRight="chev-r"
            block
            onPress={() => navigate('Discover', { view: 'artworks' })}
          />
        </SectionPanel>
      ) : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  gap: { marginTop: 16 },
  block: { marginTop: 28 },
  gridRow: { flexDirection: 'row', gap: 12 },
});
