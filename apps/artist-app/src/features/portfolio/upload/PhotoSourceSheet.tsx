import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';
import { Button, Icon, IconName, KText } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';
import type { PhotoSource } from './photoPicker';

export interface PhotoSourceSheetProps {
  visible: boolean;
  title: string;
  hint?: string;
  onPick: (source: PhotoSource) => void;
  onClose: () => void;
}

const Row: React.FC<{ icon: IconName; label: string; onPress: () => void }> = ({ icon, label, onPress }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.creamDeep }]}
  >
    <View style={styles.rowIcon}>
      <Icon name={icon} size={24} color={Colors.terracottaDeep} />
    </View>
    <Text style={styles.rowText}>{label}</Text>
  </Pressable>
);

/** Bottom sheet: take a photo or choose one from the gallery. */
export const PhotoSourceSheet: React.FC<PhotoSourceSheetProps> = ({ visible, title, hint, onPick, onClose }) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
        <View style={styles.grip} />
        <KText variant="h2" accessibilityRole="header">{title}</KText>
        {hint ? <KText variant="caption" style={{ marginTop: 2 }}>{hint}</KText> : null}
        <View style={styles.rows}>
          <Row icon="camera" label={t('upload.takePhoto')} onPress={() => onPick('camera')} />
          <Row icon="image" label={t('upload.chooseGallery')} onPress={() => onPick('library')} />
        </View>
        <Button title={t('common.cancel')} variant="secondary" block onPress={onClose} />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(43,23,16,0.45)' },
  sheet: {
    backgroundColor: Colors.paper,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  grip: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: Colors.line, marginBottom: 12 },
  rows: { marginVertical: 12, gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 60,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.line,
    backgroundColor: Colors.paper,
  },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.terracottaTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { ...font('sans', 600), fontSize: 17, color: Colors.maroon },
});
