/** A-SIG1 chapter rail: four tappable chapters, done / now / to come. */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { font } from '../../../../../shared/src/theme/typography';
import { Icon, KText } from '../../../../../shared/src/ui';
import type { StoryChapter, StoryChapterKey } from '../../../../../shared/src/api';
import { t } from '../../i18n';

export const CHAPTER_TITLE: Record<StoryChapterKey, () => string> = {
  roots: () => t('story.chapterRoots'),
  guru: () => t('story.chapterGuru'),
  process: () => t('story.chapterProcess'),
  signature: () => t('story.chapterSignature'),
};

export const ChapterRail: React.FC<{
  chapters: StoryChapter[];
  current: StoryChapterKey;
  onSelect: (key: StoryChapterKey) => void;
}> = ({ chapters, current, onSelect }) => (
  <View style={styles.rail} accessibilityRole="tablist">
    {chapters.map((c, i) => {
      const now = c.key === current;
      const done = c.status === 'published';
      const state = done ? t('story.stateDone') : c.status === 'draft' ? t('story.stateDraft') : t('story.stateEmpty');
      return (
        <Pressable
          key={c.key}
          onPress={() => onSelect(c.key)}
          accessibilityRole="tab"
          accessibilityState={{ selected: now }}
          accessibilityLabel={t('story.chapterA11y', { n: i + 1, title: CHAPTER_TITLE[c.key](), state })}
          style={[styles.item, now && styles.itemNow]}
        >
          <View style={[styles.dot, done && styles.dotDone, now && styles.dotNow]}>
            {done && !now ? (
              <Icon name="check" size={16} color={Colors.white} strokeWidth={3} />
            ) : (
              <KText style={[styles.num, now && { color: Colors.maroon }]}>{i + 1}</KText>
            )}
          </View>
          <KText
            variant="micro"
            center
            numberOfLines={2}
            color={now ? 'maroon' : done ? 'forestDeep' : 'muted'}
          >
            {CHAPTER_TITLE[c.key]()}
          </KText>
          {c.status === 'draft' && !now ? <View style={styles.draftDot} /> : null}
        </Pressable>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  rail: { flexDirection: 'row', gap: 6 },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    minHeight: 76,
    paddingVertical: 8,
    paddingHorizontal: 2,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  itemNow: { backgroundColor: Colors.paper, borderColor: Colors.maroon },
  dot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.creamDeep,
    borderWidth: 2,
    borderColor: Colors.line,
  },
  dotDone: { backgroundColor: Colors.forest, borderColor: Colors.forest },
  dotNow: { backgroundColor: Colors.marigold, borderColor: Colors.maroon },
  num: { ...font('serif', 700), fontSize: 15, lineHeight: 18, color: Colors.muted },
  draftDot: { position: 'absolute', top: 6, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.amberLine },
});
