import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { IconButton, KText } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';

export interface SheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  /** Left action instead of nothing (e.g. back inside a ticket thread). */
  onBack?: () => void;
  children: React.ReactNode;
  /** Fixed area under the scroll content (primary action). */
  footer?: React.ReactNode;
  /** Fill most of the screen instead of sizing to content. */
  tall?: boolean;
}

/** Bottom sheet on a dimmed backdrop. Android back closes it (onRequestClose). */
export const Sheet: React.FC<SheetProps> = ({ visible, title, onClose, onBack, children, footer, tall }) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onBack ?? onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.dismissArea} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} />
        <View style={[styles.sheet, tall && styles.tall, { paddingBottom: footer ? 0 : Math.max(insets.bottom, 16) }]}>
          <View style={styles.grip} />
          <View style={styles.head}>
            {onBack ? <IconButton icon="chev-l" label={t('common.back')} onPress={onBack} /> : <View style={styles.side} />}
            <KText variant="h2" center style={styles.title} accessibilityRole="header" numberOfLines={1}>
              {title}
            </KText>
            <IconButton icon="x" label={t('common.close')} onPress={onClose} />
          </View>
          <ScrollView
            style={tall ? styles.flex : undefined}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
          {footer ? (
            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>{footer}</View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(43,23,16,0.5)' },
  dismissArea: { flex: 1 },
  sheet: {
    backgroundColor: Colors.cream,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    maxHeight: '90%',
  },
  tall: { height: '88%' },
  flex: { flex: 1 },
  grip: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: Colors.line, marginTop: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 4 },
  side: { width: 44 },
  title: { flex: 1 },
  body: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16, gap: 12 },
  footer: { paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.line, backgroundColor: Colors.paper },
});
