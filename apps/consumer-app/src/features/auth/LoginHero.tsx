import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { font } from '../../../../../shared/src/theme/typography';
import { ArchImage, KText } from '../../../../../shared/src/ui';
import { toImageSource } from '../../../../../shared/src/utils/images';
import { t } from '../../i18n';

/** C1 maroon hero: logo, Kala Katha eyebrow, arched Tree of Life and the headline. */
export const LoginHero: React.FC = () => (
  <View style={styles.hero}>
    <Image source={toImageSource('mock:hero')} style={styles.bg} resizeMode="cover" accessibilityIgnoresInvertColors />
    <View style={styles.brand}>
      <Image
        source={toImageSource('mock:logo')}
        style={styles.logo}
        resizeMode="contain"
        accessibilityRole="image"
        accessibilityLabel={t('common.appName')}
      />
      <KText variant="eyebrow">{t('login.eyebrow')}</KText>
    </View>
    <ArchImage
      source="mock:tree-of-life"
      width={128}
      height={176}
      border
      bottomRadius={0}
      style={styles.arch}
      accessibilityLabel={t('login.heroImageAlt')}
    />
    <Text style={styles.title} accessibilityRole="header">
      {t('login.heroLead')}
      <Text style={styles.accent}>{t('login.heroAccent')}</Text>
      {t('login.heroTail')}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  hero: { height: 238, marginHorizontal: -16, backgroundColor: Colors.maroon, overflow: 'hidden' },
  bg: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%', opacity: 0.22 },
  brand: { position: 'absolute', left: 16, top: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 78, height: 44, borderRadius: 10 },
  arch: { position: 'absolute', right: 18, bottom: -3 },
  title: {
    ...font('serif', 600),
    position: 'absolute',
    left: 16,
    bottom: 18,
    width: 190,
    color: Colors.white,
    fontSize: 27,
    lineHeight: 30,
  },
  accent: { ...font('serif', 400, true), color: Colors.marigold },
});
