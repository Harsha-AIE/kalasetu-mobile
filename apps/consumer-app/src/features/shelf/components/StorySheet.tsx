import React from 'react';
import type { ShelfStory } from '../../../../../../shared/src/api';
import { Button, Chapter, KText } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';
import { Sheet } from '../../account/components/Sheet';

export interface StorySheetProps {
  story: ShelfStory | null;
  onClose: () => void;
  onVisitArtist: (artistId: string) => void;
}

/** Reads one Kala Katha chapter in place, with a link to the artist's profile. */
export const StorySheet: React.FC<StorySheetProps> = ({ story, onClose, onVisitArtist }) => (
  <Sheet
    visible={!!story}
    title={story ? story.chapter.title : ''}
    onClose={onClose}
    footer={
      story ? (
        <Button
          title={t('shelf.visitArtist', { artist: story.artistName })}
          variant="secondary"
          block
          onPress={() => onVisitArtist(story.artistId)}
        />
      ) : undefined
    }
  >
    {story ? (
      <>
        <Chapter title={t('shelf.chapterOf', { n: story.chapter.order, artist: story.artistName })} />
        {story.chapter.guruName ? <KText variant="caption">{t('shelf.guru', { name: story.chapter.guruName })}</KText> : null}
        <KText variant="bodyLg" style={{ lineHeight: 26 }}>{story.chapter.body || story.chapter.prompt}</KText>
      </>
    ) : null}
  </Sheet>
);
