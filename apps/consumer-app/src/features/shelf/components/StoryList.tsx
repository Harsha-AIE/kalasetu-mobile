import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ShelfStory } from '../../../../../../shared/src/api';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';
import { KText } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';

export interface StoryListProps {
  stories: ShelfStory[];
  onRead: (story: ShelfStory) => void;
}

/** Numbered chapters of the artists' Kala Katha behind the pieces on the shelf. */
export const StoryList: React.FC<StoryListProps> = ({ stories, onRead }) => (
  <View style={styles.card}>
    {stories.map((s, i) => {
      const last = i === stories.length - 1;
      const title = s.isNew ? t('shelf.newChapter', { title: s.chapter.title }) : s.chapter.title;
      const line = s.chapter.body?.split(/[.!?]\s/)[0] ?? s.artistName;
      return (
        <Pressable
          key={`${s.artistId}-${s.chapter.key}`}
          onPress={() => onRead(s)}
          accessibilityRole="button"
          accessibilityLabel={`${t('shelf.chapterN', { n: s.chapter.order })}, ${title}, ${s.artistName}. ${t('shelf.read')}`}
          style={({ pressed }) => [styles.row, last && styles.last, pressed && { opacity: 0.85 }]}
        >
          <View style={[styles.no, s.isNew && styles.noNew]}>
            <Text style={[styles.noText, s.isNew && { color: Colors.maroon }]}>{s.chapter.order}</Text>
          </View>
          <View style={styles.grow}>
            <KText variant="bodySm" weight={600} color="ink">{title}</KText>
            <KText variant="caption" numberOfLines={1}>{`${s.artistName} · ${line}`}</KText>
          </View>
          <Text style={styles.read}>{t('shelf.read')}</Text>
        </Pressable>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.line,
  },
  last: { borderBottomWidth: 0 },
  no: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.maroon, alignItems: 'center', justifyContent: 'center' },
  noNew: { backgroundColor: Colors.marigold },
  noText: { ...font('serif', 600, true), fontSize: 18, color: Colors.white },
  grow: { flex: 1, minWidth: 0 },
  read: { ...font('sans', 600), fontSize: 14.5, color: Colors.terracottaDeep, paddingHorizontal: 6 },
});
