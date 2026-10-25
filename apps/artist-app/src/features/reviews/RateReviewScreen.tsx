/**
 * A12 Reviews received (file and export name kept for navigation). The rating
 * summary with a histogram, each buyer review, and Dhanyavaad Notes relayed by
 * KalaSetu. The artist can send thanks back through KalaSetu; there is no chat.
 */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { font } from '../../../../../shared/src/theme/typography';
import {
  AppBar,
  Button,
  Card,
  Chapter,
  EmptyState,
  Icon,
  Input,
  KText,
  ProgressBar,
  Screen,
  Stars,
  TrustStrip,
} from '../../../../../shared/src/ui';
import { artistApi, type ArtistReviewsView, type Review, type ReviewSummary } from '../../../../../shared/src/api';
import { useAppNavigation } from '../../navigation';
import { t } from '../../i18n';
import { LoadGate, Notice, Sheet, Thumb, errorMessage, useRemote } from '../orders/kit';

export const RateReviewScreen: React.FC = () => {
  const { canGoBack, goBack } = useAppNavigation();
  const remote = useRemote(() => artistApi.reviews(), []);
  const [thanking, setThanking] = useState<Review | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const data = remote.data;
  const items = [...(data?.items ?? [])].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const notes = data?.thankYouNotes ?? [];
  const [latest, ...earlier] = items;

  const onThanked = (r: Review) => {
    remote.setData((d: ArtistReviewsView | null) =>
      d
        ? {
            ...d,
            items: d.items.map((x) => (x.id === r.id ? { ...x, artistThanks: r.artistThanks } : x)),
            thankYouNotes: d.thankYouNotes.map((x) => (x.id === r.id ? { ...x, artistThanks: r.artistThanks } : x)),
          }
        : d,
    );
    setThanking(null);
    setDone(t('reviews.thanksDone'));
  };

  return (
    <Screen
      header={<AppBar large title={t('reviews.title')} onBack={canGoBack ? goBack : undefined} backLabel={t('common.back')} />}
      refreshing={remote.refreshing}
      onRefresh={remote.refresh}
      contentStyle={{ gap: 14 }}
    >
      <LoadGate remote={remote}>
        {data ? (
          data.summary.count === 0 && !notes.length ? (
            <EmptyState icon="star" title={t('reviews.emptyTitle')} body={t('reviews.emptyBody')} />
          ) : (
            <>
              <SummaryCard summary={data.summary} />
              {done ? <Notice tone="good" text={done} /> : null}

              {latest ? (
                <>
                  <KText variant="h2" accessibilityRole="header">
                    {t('reviews.latest')}
                  </KText>
                  <ReviewCard review={latest} onThank={() => setThanking(latest)} />
                </>
              ) : null}

              {notes.length ? (
                <View style={{ gap: 10 }}>
                  <Chapter title={t('reviews.thankNote')} style={{ marginTop: 6 }} />
                  {notes.map((n) => (
                    <NoteCard key={n.id} note={n} onThank={() => setThanking(n)} />
                  ))}
                </View>
              ) : null}

              {earlier.length ? (
                <>
                  <KText variant="h2" accessibilityRole="header" style={{ marginTop: 6 }}>
                    {t('reviews.allReviews')}
                  </KText>
                  {earlier.map((r) => (
                    <ReviewCard key={r.id} review={r} onThank={() => setThanking(r)} />
                  ))}
                </>
              ) : null}
            </>
          )
        ) : null}
      </LoadGate>

      <TrustStrip icon="lock" text={t('reviews.privacy')} />

      <ThanksSheet review={thanking} onClose={() => setThanking(null)} onSent={onThanked} />
    </Screen>
  );
};

/* ---------------- summary + histogram ---------------- */

const SummaryCard: React.FC<{ summary: ReviewSummary }> = ({ summary }) => {
  const total = Math.max(1, summary.count);
  return (
    <Card flat>
      <View style={styles.summary}>
        <View style={styles.score}>
          <KText style={styles.avg}>{summary.average.toFixed(1)}</KText>
          <Stars value={summary.average} />
          <KText variant="caption">{t('reviews.count', { count: summary.count })}</KText>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          {(['5', '4', '3', '2', '1'] as const).map((k) => {
            const n = summary.distribution[k] ?? 0;
            return (
              <View key={k} style={styles.histRow} accessible accessibilityLabel={t('reviews.starsA11y', { count: n, stars: k })}>
                <KText variant="bodySm" style={{ width: 14 }}>
                  {k}
                </KText>
                <ProgressBar value={n / total} color={Colors.terracotta} height={8} style={{ flex: 1 }} />
              </View>
            );
          })}
        </View>
      </View>
    </Card>
  );
};

/* ---------------- review card ---------------- */

const ThanksLine: React.FC<{ review: Review; onThank: () => void }> = ({ review, onThank }) =>
  review.artistThanks ? (
    <View style={styles.thanked}>
      <Icon name="check" size={16} color={Colors.forestDeep} />
      <KText variant="bodySm" color="forestDeep" style={{ flex: 1 }}>
        {t('reviews.thanksSent', { message: review.artistThanks })}
      </KText>
    </View>
  ) : (
    <Button title={t('reviews.sendThanks')} icon="send" variant="secondary" block onPress={onThank} />
  );

const ReviewCard: React.FC<{ review: Review; onThank: () => void }> = ({ review: r, onThank }) => (
  <Card flat style={{ gap: 10 }}>
    <View style={styles.reviewHead}>
      <Thumb source={r.artworkImageUrl} size={60} />
      <View style={{ flex: 1, gap: 2 }}>
        <KText variant="h3">{r.artworkTitle}</KText>
        <View style={styles.starRow}>
          <Stars value={r.rating} />
          <KText variant="caption">{t('reviews.outOf', { rating: r.rating })}</KText>
        </View>
      </View>
    </View>
    {r.comment ? <KText variant="bodyLg">{`"${r.comment}"`}</KText> : null}
    <KText variant="caption">
      {r.verifiedPurchase
        ? t('reviews.byline', { name: r.buyerFirstName, city: r.buyerCity })
        : t('reviews.bylineUnverified', { name: r.buyerFirstName, city: r.buyerCity })}
    </KText>
    <ThanksLine review={r} onThank={onThank} />
  </Card>
);

const NoteCard: React.FC<{ note: Review; onThank: () => void }> = ({ note, onThank }) => (
  <View style={{ gap: 10 }}>
    <View style={styles.note}>
      <KText style={styles.noteText}>{`"${note.thankYouNote ?? note.comment ?? ''}"`}</KText>
      <KText variant="caption" style={{ marginTop: 8 }}>
        {t('reviews.relayed', { name: note.buyerFirstName, city: note.buyerCity })}
      </KText>
    </View>
    <ThanksLine review={note} onThank={onThank} />
  </View>
);

/* ---------------- thanks sheet ---------------- */

const ThanksSheet: React.FC<{ review: Review | null; onClose: () => void; onSent: (r: Review) => void }> = ({ review, onClose, onSent }) => {
  const [text, setText] = useState(t('reviews.thanksDefault'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!review || !text.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await artistApi.sendThanks(review.id, text.trim());
      onSent({ ...review, artistThanks: res.artistThanks ?? text.trim() });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={!!review}
      title={review ? t('reviews.thanksSheetTitle', { name: review.buyerFirstName }) : ''}
      onClose={onClose}
      footer={
        <>
          {error ? <Notice tone="bad" text={error} /> : null}
          <Button title={t('reviews.thanksSend')} icon="send" size="lg" block loading={busy} disabled={!text.trim()} onPress={send} />
        </>
      }
    >
      <Input label={t('reviews.thanksLabel')} value={text} onChangeText={setText} multiline maxLength={500} hint={t('reviews.thanksHint')} />
    </Sheet>
  );
};

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  score: { width: 100, alignItems: 'center', gap: 2 },
  avg: { ...font('serif', 600), fontSize: 40, lineHeight: 46, color: Colors.maroon },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reviewHead: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  starRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  thanked: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: Colors.forestTint, borderRadius: Radius.md, padding: 10 },
  note: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: Colors.terracotta, borderRadius: Radius.md, padding: 14, backgroundColor: Colors.paper },
  noteText: { ...font('serif', 400, true), fontSize: 17, lineHeight: 24, color: Colors.maroon },
});
