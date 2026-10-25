import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip, KText } from '../../../../../shared/src/ui';
import { t } from '../../i18n';

/** Native names, shown as written. Only English is available in this build. */
const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'mr', label: 'मराठी' },
] as const;

/**
 * Language row from C1. English stays selected; tapping another language only
 * explains that it is coming, because the app ships in English for now.
 */
export const LanguageChips: React.FC = () => {
  const [askedFor, setAskedFor] = useState<string | null>(null);
  return (
    <View>
      <KText variant="caption" style={styles.label}>{t('login.language')}</KText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        style={styles.scroll}
        accessibilityRole="radiogroup"
        accessibilityLabel={t('login.languageGroup')}
      >
        {LANGUAGES.map((l) => (
          <Chip
            key={l.code}
            label={l.label}
            selected={l.code === 'en'}
            onPress={() => setAskedFor(l.code === 'en' ? null : l.label)}
          />
        ))}
      </ScrollView>
      {askedFor ? (
        <KText variant="caption" style={styles.soon} accessibilityLiveRegion="polite">
          {t('login.languageSoon', { language: askedFor })}
        </KText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  label: { marginTop: 14 },
  scroll: { marginRight: -16, marginTop: 8 },
  row: { gap: 8, paddingRight: 16 },
  soon: { marginTop: 6 },
});
