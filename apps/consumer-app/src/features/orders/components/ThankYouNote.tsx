import React from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';
import { Chapter, Icon, KText } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';

export interface ThankYouNoteProps {
  artist: string;
  /** "Meera from Bengaluru": the only thing the artist learns about the buyer. */
  signature: string;
  value: string;
  onChange: (v: string) => void;
}

/** Dhanyavaad Note (C12): a text note KalaSetu relays to the artist. No voice, no chat. */
export const ThankYouNote: React.FC<ThankYouNoteProps> = ({ artist, signature, value, onChange }) => (
  <View style={styles.box}>
    <Chapter title={t('review.noteTitle')} />
    <KText variant="bodySm" style={styles.mt8}>{t('review.noteBody', { artist })}</KText>
    <KText variant="label" style={styles.mt8} nativeID="thanks-label">{t('review.noteLabel', { artist })}</KText>
    <TextInput
      value={value}
      onChangeText={onChange}
      multiline
      maxLength={500}
      placeholder={t('review.notePlaceholder', { artist })}
      placeholderTextColor={Colors.radioBorder}
      accessibilityLabel={t('review.noteLabel', { artist })}
      accessibilityLabelledBy="thanks-label"
      style={styles.input}
    />
    <KText variant="caption">{t('review.signature', { artist, who: signature })}</KText>
    <View style={styles.relay}>
      <Icon name="lock" size={16} color={Colors.muted} />
      <KText variant="caption" style={styles.flex}>{t('review.relayed')}</KText>
    </View>
  </View>
);

const styles = StyleSheet.create({
  box: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.terracotta,
    borderRadius: Radius.md,
    padding: 14,
    marginTop: 24,
    backgroundColor: Colors.paper,
  },
  mt8: { marginTop: 8 },
  input: {
    ...font('serif', 400, true),
    marginTop: 6,
    marginBottom: 8,
    minHeight: 72,
    fontSize: 16,
    lineHeight: 22,
    color: Colors.maroon,
    textAlignVertical: 'top',
    borderWidth: 1.5,
    borderColor: Colors.inputBorder,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  relay: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', marginTop: 8 },
  flex: { flex: 1 },
});
