import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { font } from '../../../../../shared/src/theme/typography';
import type { AppLanguage } from '../../../../../shared/src/api';
import { t } from '../../i18n';

/**
 * A1 language tiles. Visual only for this build (BUILD_PLAN 15: English only):
 * the choice is remembered on screen so later builds can send it as appLanguage.
 */
const LANGUAGES: { code: AppLanguage; native: string; english: () => string }[] = [
  { code: 'hi', native: 'हिन्दी', english: () => t('login.langHindi') },
  { code: 'en', native: 'English', english: () => '' },
  { code: 'mai', native: 'मैथिली', english: () => t('login.langMaithili') },
  { code: 'mr', native: 'मराठी', english: () => t('login.langMarathi') },
  { code: 'ta', native: 'தமிழ்', english: () => t('login.langTamil') },
  { code: 'bn', native: 'বাংলা', english: () => t('login.langBengali') },
];

export const LanguageTiles: React.FC<{ value: AppLanguage; onChange: (code: AppLanguage) => void }> = ({ value, onChange }) => (
  <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel={t('login.chooseLanguage')}>
    {LANGUAGES.map((lang) => {
      const on = lang.code === value;
      const sub = lang.english();
      return (
        <Pressable
          key={lang.code}
          onPress={() => onChange(lang.code)}
          accessibilityRole="radio"
          accessibilityState={{ checked: on }}
          accessibilityLabel={sub ? `${lang.native}, ${sub}` : lang.native}
          style={({ pressed }) => [styles.tile, on && styles.tileOn, pressed && { opacity: 0.9 }]}
        >
          <View style={[styles.radio, on && styles.radioOn]} />
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.native} numberOfLines={1}>{lang.native}</Text>
            {sub ? <Text style={styles.sub}>{sub}</Text> : null}
          </View>
        </Pressable>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    backgroundColor: Colors.paper,
  },
  tileOn: { borderColor: Colors.terracotta, backgroundColor: Colors.terracottaTint, borderWidth: 2.5, paddingHorizontal: 13 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.radioBorder, backgroundColor: Colors.white },
  radioOn: { borderColor: Colors.terracotta, borderWidth: 7 },
  native: { ...font('sans', 600), fontSize: 17, lineHeight: 22, color: Colors.maroon },
  sub: { ...font('sans', 500), fontSize: 12.5, lineHeight: 15, color: Colors.muted },
});
