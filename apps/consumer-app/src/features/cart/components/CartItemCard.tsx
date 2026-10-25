import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ArtworkCard } from '../../../../../../shared/src/api';
import { Button, Card, Icon } from '../../../../../../shared/src/ui';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';
import { t } from '../../../i18n';
import { ArtworkRow } from '../../explore/components/ArtworkCards';

interface CartItemCardProps {
  item: ArtworkCard;
  /** Server says it can no longer be bought (sold, reserved). */
  unavailable?: boolean;
  onOpen: () => void;
  onMoveToSaved: () => void;
  onRemove: () => void;
}

/** C7 line: the artwork, the locked quantity, and Move to saved / Remove. */
export const CartItemCard: React.FC<CartItemCardProps> = ({ item, unavailable, onOpen, onMoveToSaved, onRemove }) => (
  <Card flat padding={12} tone={unavailable ? 'alert' : 'paper'}>
    <ArtworkRow item={item} bare onPress={onOpen} imageWidth={110} imageHeight={134} />

    {unavailable ? (
      <View style={styles.warn} accessibilityLiveRegion="polite">
        <Icon name="alert" size={18} color={Colors.roseInk} />
        <Text style={styles.warnText}>{t('cart.unavailable')}</Text>
      </View>
    ) : (
      <View style={styles.qty} accessible accessibilityLabel={`${t('cart.quantityLocked')}. ${t('cart.quantityNote')}`}>
        <View style={{ flex: 1 }}>
          <Text style={styles.qtyBold}>{t('cart.quantityLocked')}</Text>
          <Text style={styles.qtyNote}>{t('cart.quantityNote')}</Text>
        </View>
        <Icon name="lock" size={20} color={Colors.muted} />
      </View>
    )}

    <View style={styles.actions}>
      {!unavailable ? (
        <Button
          title={t('cart.moveToSaved')}
          icon="heart"
          variant="ghost"
          size="sm"
          onPress={onMoveToSaved}
          accessibilityLabel={t('cart.moveLabel', { title: item.title })}
        />
      ) : null}
      <Button
        title={t('cart.remove')}
        icon="trash"
        variant="ghost"
        size="sm"
        onPress={onRemove}
        textStyle={{ color: Colors.roseInk }}
        accessibilityLabel={t('cart.removeLabel', { title: item.title })}
      />
    </View>
  </Card>
);

const styles = StyleSheet.create({
  qty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.creamDeep,
    borderRadius: Radius.md,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 10,
  },
  qtyBold: { ...font('sans', 700), fontSize: 13.5, lineHeight: 18, color: Colors.ink },
  qtyNote: { ...font('sans', 400), fontSize: 13.5, lineHeight: 18, color: Colors.ink },
  warn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  warnText: { ...font('sans', 600), fontSize: 14, lineHeight: 19, color: Colors.roseInk, flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 },
});
