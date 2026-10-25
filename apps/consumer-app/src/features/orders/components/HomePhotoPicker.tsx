import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, KText } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';
import { PhotoPickSlot, SlotState } from './PhotoPickSlot';

export interface HomePhotoPickerProps {
  slot: SlotState;
  onPick: () => void;
  onRemove: () => void;
}

/** Ghar Mein Kala: one photo of the piece at home, shown beside the review. */
export const HomePhotoPicker: React.FC<HomePhotoPickerProps> = ({ slot, onPick, onRemove }) => {
  const has = !!slot.localUri;
  return (
    <View style={styles.grid}>
      <PhotoPickSlot
        role={t('review.homeRole')}
        hint={t('review.addPhoto')}
        slot={slot}
        onPick={onPick}
        onRemove={onRemove}
        height={120}
        style={styles.slot}
      />
      <View style={styles.text}>
        <KText variant="bodySm" weight={700}>{has ? t('review.photoAdded') : t('review.photoOptional')}</KText>
        <KText variant="caption">{t('review.homePhotoBody')}</KText>
        <Button
          title={has ? t('review.changePhoto') : t('review.addPhoto')}
          icon="camera"
          variant="ghost"
          size="sm"
          onPress={onPick}
          disabled={slot.uploading}
          style={styles.btn}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  slot: { flex: 0, width: 120 },
  text: { flex: 1, gap: 2 },
  btn: { paddingHorizontal: 0 },
});
