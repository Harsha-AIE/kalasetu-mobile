import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { consumerApi, publicApi, type ArtistPublicProfile, type ArtworkCard } from '../../../../../shared/src/api';
import { Button, Chapter, Icon, KText, Screen, StickyCTA } from '../../../../../shared/src/ui';
import { Colors } from '../../../../../shared/src/theme/colors';
import { font } from '../../../../../shared/src/theme/typography';
import { useAppNavigation } from '../../navigation';
import { t } from '../../i18n';
import { ErrorView, LoadingView } from '../explore/components/common';
import { MiniArtwork } from '../explore/components/ArtworkCards';
import { errorMessage, firstName } from '../explore/components/format';
import { OverlayButton } from '../details/components/HeroGallery';
import { QuoteBlock } from '../details/components/DetailParts';
import { ArtistHero, PassportFacts, ReviewCard, StatRow } from './components/ProfileParts';

/** C5 Artist profile: the person, their chapters, their works, reviews. Never a phone, address or chat. */
export const ArtistProfileScreen: React.FC = () => {
  const { params, goBack, canGoBack, reset, navigate } = useAppNavigation();
  const artistId: string | undefined = params?.artistId;

  const [profile, setProfile] = useState<ArtistPublicProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [following, setFollowing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);

  const load = useCallback(async () => {
    if (!artistId) {
      setError(t('artist.notFound'));
      return;
    }
    try {
      setError(null);
      const p = await publicApi.artist(artistId);
      setProfile(p);
      setFollowing(p.following);
    } catch (err) {
      const status = (err as { status?: number })?.status;
      setError(status === 404 ? t('artist.notFound') : errorMessage(err, t('artist.loadError')));
    }
  }, [artistId]);

  useEffect(() => {
    setProfile((prev) => (prev && prev.artist.id !== artistId && prev.artist.slug !== artistId ? null : prev));
    load();
  }, [load, artistId]);

  const back = () => (canGoBack ? goBack() : reset('Home'));

  if (!profile) {
    return (
      <Screen scroll={false}>
        <View style={styles.topBack}>
          <OverlayButton icon="chev-l" label={t('artist.back')} onPress={back} />
        </View>
        {error ? <ErrorView message={error} onRetry={load} /> : <LoadingView />}
      </Screen>
    );
  }

  const a = profile.artist;
  const first = firstName(a.name);
  const openWork = (w: ArtworkCard) => navigate('Details', { artworkId: w.id });
  const liveWorks = profile.works.filter((w) => w.status === 'live');
  const lead = liveWorks[0] ?? profile.works[0];

  const rows: [string, string][] = [
    [t('artist.artForm'), [a.artForm, a.artFormStyle].filter(Boolean).join(', ')],
    [t('artwork.lineage'), a.lineage ?? ''],
    [
      t('artwork.practising'),
      a.practisingSince
        ? t('artwork.practisingValue', {
            year: a.practisingSince,
            years: a.yearsPractising ?? new Date().getFullYear() - a.practisingSince,
          })
        : '',
    ],
    [t('artwork.speaks'), a.languages.join(', ')],
  ].filter(([, v]) => !!v) as [string, string][];

  // Story chapters; fall back to the short bio when the artist has not published any.
  const chapters = profile.chapters.length
    ? [...profile.chapters].sort((x, y) => x.order - y.order).filter((c) => !!c.body)
    : a.bio
      ? [{ key: 'bio', title: t('artist.whereItBegan'), body: a.bio }]
      : [];
  let n = 0;

  const onFollow = async () => {
    const next = !following;
    setFollowing(next);
    setFollowBusy(true);
    try {
      if (next) await consumerApi.follow(a.id);
      else await consumerApi.unfollow(a.id);
    } catch {
      setFollowing(!next);
      Alert.alert(t('artist.followError'));
    } finally {
      setFollowBusy(false);
    }
  };

  const pairs: ArtworkCard[][] = [];
  profile.works.forEach((w, i) => (i % 2 ? pairs[pairs.length - 1].push(w) : pairs.push([w])));

  return (
    <View style={styles.flex}>
      <Screen>
        <ArtistHero artist={a} onBack={back} />

        <StatRow
          style={styles.mt}
          items={[
            { value: String(a.stats.liveWorks || a.stats.works), label: t('artist.works') },
            { value: String(a.stats.sold), label: t('artist.sold') },
            {
              value: (profile.reviewSummary.average || a.stats.rating).toFixed(1),
              star: true,
              label: t('artist.reviews', { count: profile.reviewSummary.count || a.stats.reviewCount }),
            },
          ]}
        />

        {rows.length ? <PassportFacts rows={rows} style={styles.mt} /> : null}

        {chapters.map((c, i) => (
          <View key={c.key}>
            <Chapter title={t('artist.chapterTitle', { n: ++n, title: c.title })} style={styles.mt2} />
            <KText variant="bodyLg" style={styles.mt1}>{c.body}</KText>
            {i === 0 && a.quote ? <QuoteBlock text={a.quote} by={a.name} style={styles.mt} /> : null}
          </View>
        ))}

        {profile.works.length ? (
          <>
            <Chapter title={t('artist.chapterTitle', { n: ++n, title: t('artist.hisWorks') })} style={styles.mt2} />
            <View style={[styles.grid, styles.mt1]}>
              {pairs.map((pair) => (
                <View key={pair[0].id} style={styles.gridRow}>
                  {pair.map((w) => (
                    <MiniArtwork key={w.id} item={w} onPress={() => openWork(w)} />
                  ))}
                  {pair.length === 1 ? <View style={styles.flex} /> : null}
                </View>
              ))}
            </View>
          </>
        ) : null}

        <Chapter title={t('artist.chapterTitle', { n: ++n, title: t('artist.inHomes') })} style={styles.mt2} />
        {profile.reviews.length ? (
          profile.reviews.map((r) => <ReviewCard key={r.id} review={r} style={styles.mt1} />)
        ) : (
          <KText variant="caption" style={styles.mt1}>{t('artist.noReviews')}</KText>
        )}

        <View style={[styles.privacy, styles.mt2]}>
          <Icon name="lock" size={16} color={Colors.muted} />
          <Text style={styles.privacyText}>{t('artist.privacy', { artist: first })}</Text>
        </View>
      </Screen>

      <StickyCTA>
        <Button
          title={following ? t('artist.following') : t('artist.follow')}
          icon={following ? 'check' : 'heart'}
          variant="secondary"
          onPress={followBusy ? undefined : onFollow}
          accessibilityLabel={following ? t('artist.unfollowLabel', { artist: first }) : t('artist.followLabel', { artist: first })}
        />
        {lead ? (
          <Button
            title={t('artist.seeWork', { title: lead.title })}
            onPress={() => openWork(lead)}
            style={styles.flex}
          />
        ) : null}
      </StickyCTA>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBack: { paddingTop: 10 },
  grid: { gap: 14 },
  gridRow: { flexDirection: 'row', gap: 10 },
  privacy: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  privacyText: { ...font('sans', 400), fontSize: 13.5, lineHeight: 19, color: Colors.muted, flex: 1 },
  mt1: { marginTop: 10 },
  mt: { marginTop: 16 },
  mt2: { marginTop: 28 },
});
