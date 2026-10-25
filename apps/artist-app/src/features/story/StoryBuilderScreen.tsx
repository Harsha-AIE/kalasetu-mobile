/**
 * A-SIG1 Kala Katha builder. Four chapters (Roots, Guru, Process, Signature
 * piece), one question per screen, written answers only (no voice), with a
 * live Artist Passport preview, progress, and resume where the artist left off.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { font } from '../../../../../shared/src/theme/typography';
import {
  AppBar,
  Button,
  Chapter,
  Chip,
  EmptyState,
  Field,
  Input,
  KText,
  Passport,
  ProgressBar,
  Screen,
  StickyCTA,
  TrustStrip,
} from '../../../../../shared/src/ui';
import { artistApi, type Artwork, type Story, type StoryChapter, type StoryChapterKey } from '../../../../../shared/src/api';
import { useAppNavigation, useBackIntercept } from '../../navigation';
import { useArtistAuthStore } from '../../store';
import { t } from '../../i18n';
import { LoadGate, Notice, errorMessage, useRemote } from '../orders/kit';
import { CHAPTER_TITLE, ChapterRail } from './ChapterRail';

const MIN_CHARS = 20;
const MAX_CHARS = 1200;
const KEYS: StoryChapterKey[] = ['roots', 'guru', 'process', 'signature'];

interface Draft {
  body: string;
  guruName: string;
  artworkId: string | null;
}

const draftOf = (c: StoryChapter): Draft => ({ body: c.body ?? '', guruName: c.guruName ?? '', artworkId: c.artworkId ?? null });

const isKey = (v: unknown): v is StoryChapterKey => KEYS.includes(v as StoryChapterKey);

const loadStory = async () => {
  const [story, artworks] = await Promise.all([
    artistApi.story(),
    artistApi.artworks().then((r) => r.items).catch(() => [] as Artwork[]),
  ]);
  return { story, artworks };
};

/** First sentence, as a buyer would see it pulled out on the artwork page. */
const firstSentence = (text: string) => {
  const s = text.trim();
  if (!s) return '';
  const m = s.match(/^.+?[.!?](\s|$)/);
  const out = (m ? m[0] : s).trim();
  return out.length > 180 ? `${out.slice(0, 177).trimEnd()}…` : out;
};

export const StoryBuilderScreen: React.FC = () => {
  const { params, goBack, navigate } = useAppNavigation();
  const me = useArtistAuthStore((s) => s.me);
  const profile = me?.artistProfile;
  const remote = useRemote(loadStory, []);
  const story = remote.data?.story ?? null;

  const [current, setCurrent] = useState<StoryChapterKey | null>(isKey(params?.chapter) ? params.chapter : null);
  const [drafts, setDrafts] = useState<Partial<Record<StoryChapterKey, Draft>>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [allDone, setAllDone] = useState(false);

  // Resume: open the first chapter that is not published yet.
  useEffect(() => {
    if (!story || current) return;
    const next = story.chapters.find((c) => c.status !== 'published');
    if (next) setCurrent(next.key);
    else {
      setCurrent('roots');
      setAllDone(true);
    }
  }, [story, current]);

  const chapters = useMemo(() => [...(story?.chapters ?? [])].sort((a, b) => a.order - b.order), [story]);
  const chapter = chapters.find((c) => c.key === current) ?? null;
  const index = chapter ? chapters.indexOf(chapter) : 0;
  const draft: Draft = (current && drafts[current]) || (chapter ? draftOf(chapter) : { body: '', guruName: '', artworkId: null });
  const saved = chapter ? draftOf(chapter) : draft;
  const dirty = draft.body !== saved.body || draft.guruName !== saved.guruName || draft.artworkId !== saved.artworkId;

  const setDraft = (patch: Partial<Draft>) => {
    if (!current) return;
    setError(null);
    setNotice(null);
    setDrafts((d) => ({ ...d, [current]: { ...draft, ...patch } }));
  };

  const persist = async (key: StoryChapterKey, d: Draft, publish: boolean): Promise<Story> => {
    const next = await artistApi.saveChapter(key, {
      body: d.body.trim(),
      guruName: key === 'guru' ? d.guruName.trim() || undefined : undefined,
      artworkId: key === 'signature' ? d.artworkId ?? undefined : undefined,
      publish,
    });
    remote.setData((r) => (r ? { ...r, story: next } : r));
    setDrafts((all) => {
      const copy = { ...all };
      delete copy[key];
      return copy;
    });
    return next;
  };

  /** Keep unfinished writing as a draft, without un-publishing a finished chapter. */
  const keepDraft = async () => {
    if (!chapter || !dirty || !draft.body.trim() || chapter.status === 'published') return;
    try {
      await persist(chapter.key, draft, false);
    } catch {
      // Best effort; the text is still on screen.
    }
  };

  const go = (key: StoryChapterKey) => {
    keepDraft();
    setAllDone(false);
    setError(null);
    setNotice(null);
    setCurrent(key);
  };

  const saveAndContinue = async () => {
    if (!chapter) return;
    if (draft.body.trim().length < MIN_CHARS) {
      setError(t('story.answerShort', { min: MIN_CHARS }));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const next = await persist(chapter.key, draft, true);
      const ordered = [...next.chapters].sort((a, b) => a.order - b.order);
      const after = ordered.slice(index + 1).concat(ordered.slice(0, index + 1)).find((c) => c.status !== 'published');
      if (after) {
        setCurrent(after.key);
        setNotice(t('story.saved'));
      } else {
        setAllDone(true);
        setNotice(t('story.published'));
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const skip = () => {
    const nextKey = chapters[(index + 1) % Math.max(1, chapters.length)]?.key;
    if (nextKey) go(nextKey);
  };

  const back = () => {
    keepDraft();
    goBack();
  };

  useBackIntercept(() => {
    keepDraft();
    return false;
  }, dirty);

  /* ---------- live passport ---------- */
  const guruName = (current === 'guru' ? draft.guruName : chapters.find((c) => c.key === 'guru')?.guruName) || profile?.guruName || '';
  const fromPlace = [profile?.village, profile?.district, profile?.state].filter(Boolean).join(', ');
  const sinceYear = profile?.practisingSince;
  const rows: [string, string][] = [];
  if (fromPlace) rows.push([t('story.rowFrom'), fromPlace]);
  if (profile?.artForm) rows.push([t('story.rowArtForm'), [profile.artForm, profile.artFormStyle].filter(Boolean).join(', ')]);
  if (sinceYear) rows.push([t('story.rowPractising'), t('story.rowPractisingValue', { year: sinceYear, years: new Date().getFullYear() - sinceYear })]);
  if (guruName) rows.push([t('story.rowGuru'), guruName]);
  if (profile?.lineage) rows.push([t('story.rowLineage'), profile.lineage]);

  const quote = firstSentence(draft.body);
  const sellable = (remote.data?.artworks ?? []).filter((a) => a.status === 'live' || a.status === 'sold');
  const isLast = chapters.filter((c) => c.status !== 'published' && c.key !== current).length === 0;

  const footer =
    story && chapter && !allDone ? (
      <StickyCTA style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
        {error ? <Notice tone="bad" text={error} /> : null}
        <View style={styles.ctaRow}>
          <Button title={t('story.skip')} variant="secondary" size="lg" onPress={skip} />
          <Button
            title={isLast ? t('story.publish') : t('story.saveContinue')}
            size="lg"
            loading={saving}
            onPress={saveAndContinue}
            style={{ flex: 1 }}
          />
        </View>
      </StickyCTA>
    ) : null;

  return (
    <Screen
      header={
        <AppBar
          title={t('story.title')}
          onBack={back}
          backLabel={t('common.back')}
          right={
            story && chapter ? (
              <KText variant="caption">{t('story.progress', { done: index + 1, total: chapters.length })}</KText>
            ) : undefined
          }
        />
      }
      footer={footer}
      contentStyle={{ gap: 14, paddingBottom: 40 }}
    >
      <LoadGate remote={remote}>
        {story && chapter ? (
          <>
            <View style={{ gap: 8 }}>
              <View style={styles.progressHead}>
                <KText variant="caption">{t('story.progressLabel')}</KText>
                <KText variant="body" weight={700} color="maroon">
                  {t('story.told', { percent: story.progressPercent })}
                </KText>
              </View>
              <ProgressBar value={story.progressPercent / 100} />
            </View>

            <ChapterRail chapters={chapters} current={chapter.key} onSelect={go} />

            {notice ? <Notice tone="good" text={notice} /> : null}

            {allDone ? (
              <EmptyState icon="award" title={t('story.allDoneTitle')} body={t('story.allDoneBody')}>
                <Button title={t('story.backToProfile')} block onPress={() => navigate('Profile')} />
                <Button title={t('story.editChapter')} variant="secondary" block onPress={() => setAllDone(false)} />
              </EmptyState>
            ) : (
              <>
                <Chapter title={t('story.chapterLabel', { n: index + 1, title: CHAPTER_TITLE[chapter.key]() })} />
                <KText variant="display" style={{ fontSize: 25, lineHeight: 30 }} accessibilityRole="header">
                  {chapter.prompt}
                </KText>
                <KText variant="caption" style={{ fontSize: 15 }}>
                  {t('story.answerHint')}
                </KText>

                <Input
                  label={t('story.answerLabel')}
                  value={draft.body}
                  onChangeText={(v) => setDraft({ body: v })}
                  placeholder={t('story.answerPlaceholder')}
                  multiline
                  maxLength={MAX_CHARS}
                  style={{ minHeight: 160 }}
                  hint={t('story.charCount', { count: draft.body.length, max: MAX_CHARS })}
                />

                {chapter.key === 'guru' ? (
                  <Input label={t('story.guruName')} value={draft.guruName} onChangeText={(v) => setDraft({ guruName: v })} maxLength={80} autoCapitalize="words" />
                ) : null}

                {chapter.key === 'signature' && sellable.length ? (
                  <Field label={t('story.signatureWork')}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 16 }}>
                      {sellable.map((a) => (
                        <Chip
                          key={a.id}
                          label={a.title}
                          selected={draft.artworkId === a.id}
                          onPress={() => setDraft({ artworkId: draft.artworkId === a.id ? null : a.id })}
                        />
                      ))}
                    </ScrollView>
                  </Field>
                ) : null}

                <Passport
                  eyebrow={t('story.preview')}
                  name={me?.name ?? ''}
                  avatar={me?.avatarUrl}
                  rows={rows}
                />

                {quote ? (
                  <View style={styles.bq} accessible accessibilityLabel={`${t('story.howBuyersRead')}: ${quote}`}>
                    <KText style={styles.bqText}>{quote}</KText>
                    <KText variant="caption" weight={600} style={{ marginTop: 6 }}>
                      {t('story.howBuyersRead')}
                    </KText>
                  </View>
                ) : null}
              </>
            )}

            <TrustStrip icon="lock" text={t('common.privacyArtist')} />
          </>
        ) : null}
      </LoadGate>
    </Screen>
  );
};

const styles = StyleSheet.create({
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  ctaRow: { flexDirection: 'row', gap: 12 },
  bq: { borderLeftWidth: 4, borderLeftColor: Colors.terracotta, paddingLeft: 14, paddingVertical: 2 },
  bqText: { ...font('serif', 400, true), fontSize: 18, lineHeight: 24, color: Colors.maroon },
});
