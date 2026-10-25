import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Icon, StickyCTA } from '../../../../../../shared/src/ui';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { font } from '../../../../../../shared/src/theme/typography';
import { t } from '../../../i18n';

interface BuyBarProps {
  /** "₹15,750 held safely until delivery". */
  heldText: string;
  inCart: boolean;
  sold: boolean;
  onAddToCart: () => void;
  onGoToCart: () => void;
  onBuyNow: () => void;
}

/** C4 sticky buy bar. Client flow: Add to cart, then the same button becomes Go to cart. */
export const BuyBar: React.FC<BuyBarProps> = ({ heldText, inCart, sold, onAddToCart, onGoToCart, onBuyNow }) => (
  <StickyCTA style={styles.col}>
    {sold ? (
      <Button title={t('artwork.sold')} disabled block accessibilityLabel={`${t('artwork.sold')}. ${t('artwork.soldBody')}`} />
    ) : (
      <>
        <View style={styles.tag}>
          <Icon name="shield" size={16} color={Colors.forestDeep} />
          <Text style={styles.tagText}>{heldText}</Text>
        </View>
        <View style={styles.row}>
          {inCart ? (
            <Button title={t('artwork.goToCart')} icon="bag" variant="secondary" onPress={onGoToCart} style={styles.flex} />
          ) : (
            <Button title={t('artwork.addToCart')} icon="bag" variant="secondary" onPress={onAddToCart} style={styles.flex} />
          )}
          <Button title={t('artwork.buyNow')} onPress={onBuyNow} style={styles.flex} />
        </View>
      </>
    )}
  </StickyCTA>
);

const styles = StyleSheet.create({
  col: { flexDirection: 'column', alignItems: 'stretch', gap: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  tagText: { ...font('sans', 700), fontSize: 12.5, letterSpacing: 0.4, color: Colors.forestDeep },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1, alignSelf: 'stretch' },
});
