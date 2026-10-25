import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { font } from '../../../../../shared/src/theme/typography';
import { toImageSource } from '../../../../../shared/src/utils/images';
import type { ArtistOrder } from '../../../../../shared/src/api';
import { Badge, Button, Card, KText, MoneyChip } from '../../../../../shared/src/ui';
import { t } from '../../i18n';
import { moneyLabel, moneyState, pickupHeadline, pickupWindow } from './helpers';

/** A3 "Today's task": the next pickup, with the way to its Pickup Code. */
export const TodayTaskCard: React.FC<{ order: ArtistOrder; onOpen: () => void }> = ({ order, onOpen }) => {
  const headline = pickupHeadline(order.pickup?.windowStart) ?? order.statusLabel;
  return (
    <Card tone="alert" flat padding={14}>
      <Badge label={t('dashboard.todayTask')} tone="pending" icon="truck" />
      <KText variant="h2" style={styles.taskTitle}>{headline}</KText>
      <KText variant="bodySm">
        {t('dashboard.pickupLine', { window: pickupWindow(order), code: order.code, title: order.artwork.title })}
      </KText>
      <Button title={t('dashboard.openPickup')} iconRight="chev-r" block size="lg" onPress={onOpen} style={{ marginTop: 12 }} />
    </Card>
  );
};

/** A3 recent order row: photo, artwork + code, buyer city, where the money is. */
export const OrderRow: React.FC<{ order: ArtistOrder; last?: boolean; onPress: () => void }> = ({ order, last, onPress }) => {
  const src = toImageSource(order.artwork.imageUrl);
  const state = moneyState(order.moneyChip);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, last && { borderBottomWidth: 0 }, pressed && { backgroundColor: Colors.creamDeep }]}
    >
      <View style={styles.thumb}>{src ? <Image source={src} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title} numberOfLines={2}>
          {order.artwork.title} · {order.code}
        </Text>
        <KText variant="caption" numberOfLines={1}>
          {order.statusLabel} · {order.buyerCity}
        </KText>
      </View>
      <MoneyChip state={state} label={moneyLabel(state)} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  taskTitle: { fontSize: 20, lineHeight: 25, marginTop: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 72,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.line,
  },
  thumb: { width: 56, height: 56, borderRadius: 12, overflow: 'hidden', backgroundColor: Colors.creamDeep },
  title: { ...font('sans', 600), fontSize: 15.5, lineHeight: 20, color: Colors.ink },
});
