import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckRow, IconButton, KText } from '../../../../../../shared/src/ui';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { t } from '../../../i18n';

export interface SheetOption<V extends string> {
  value: V;
  label: string;
  sublabel?: string;
}

interface OptionSheetProps<V extends string> {
  visible: boolean;
  title: string;
  options: SheetOption<V>[];
  value: V | null;
  onSelect: (value: V) => void;
  onClose: () => void;
}

/** Bottom sheet with one radio list. Picking an option closes it. */
export function OptionSheet<V extends string>({ visible, title, options, value, onSelect, onClose }: OptionSheetProps<V>) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('common.close')} accessibilityRole="button" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]} accessibilityViewIsModal>
          <View style={styles.grip} />
          <View style={styles.head}>
            <KText variant="h2" accessibilityRole="header" style={{ flex: 1 }}>{title}</KText>
            <IconButton icon="x" label={t('common.close')} onPress={onClose} size={48} />
          </View>
          <ScrollView contentContainerStyle={styles.list} accessibilityRole="radiogroup">
            {options.map((o) => (
              <CheckRow
                key={o.value}
                radio
                label={o.label}
                sublabel={o.sublabel}
                checked={o.value === value}
                onToggle={() => {
                  onSelect(o.value);
                  onClose();
                }}
              />
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(43,23,16,0.45)' },
  sheet: {
    backgroundColor: Colors.cream,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    paddingHorizontal: 16,
    paddingTop: 8,
    maxHeight: '80%',
  },
  grip: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: Colors.line, marginBottom: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  list: { gap: 8, paddingBottom: 8 },
});
