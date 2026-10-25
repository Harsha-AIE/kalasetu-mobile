/**
 * A11 pieces: ticket card, conversation thread, category tiles and the order
 * picker. Every thread is artist <-> KalaSetu support; buyers are never in it.
 */
import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Colors, type StatusTone } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { toImageSource } from '../../../../../shared/src/utils/images';
import { formatDate, formatTime } from '../../../../../shared/src/utils/format';
import { Badge, Button, CheckRow, Icon, KText, type IconName } from '../../../../../shared/src/ui';
import type { ArtistOrder, SupportTicket, TicketCategory, TicketMessage, TicketStatus } from '../../../../../shared/src/api';
import { t } from '../../i18n';
import { Sheet, Thumb } from '../orders/kit';

export const STATUS_TONE: Record<TicketStatus, StatusTone> = {
  open: 'pending',
  replied: 'transit',
  resolved: 'verified',
  closed: 'placed',
};

export const categoryLabel = (c: TicketCategory) => t(`help.categories.${c}` as 'help.categories.other');

export const lastSupportMessage = (tk: SupportTicket): TicketMessage | undefined =>
  [...tk.messages].reverse().find((m) => m.authorType === 'support' && !m.internal);

/* ---------------- ticket card ---------------- */

export const TicketCard: React.FC<{
  ticket: SupportTicket;
  onOpen: () => void;
  action?: { label: string; onPress: () => void } | null;
}> = ({ ticket: tk, onOpen, action }) => {
  const reply = lastSupportMessage(tk);
  return (
    <View style={styles.card}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${tk.code}, ${tk.subject}, ${t(`help.status.${tk.status}` as 'help.status.open')}`} style={{ gap: 8 }}>
        <View style={styles.headRow}>
          <View style={{ flex: 1 }}>
            <KText variant="h3">{`${tk.code} · ${tk.subject || categoryLabel(tk.category)}`}</KText>
            <KText variant="caption">
              {t('help.opened', { date: formatDate(tk.createdAt) })}
              {tk.orderCode ? ` · ${tk.orderCode}` : ''}
            </KText>
          </View>
          <Badge small tone={STATUS_TONE[tk.status] ?? 'placed'} label={t(`help.status.${tk.status}` as 'help.status.open')} />
        </View>
        {reply ? (
          <View style={styles.draft}>
            <KText variant="caption">{t('help.replied')}</KText>
            <KText variant="bodyLg" style={{ marginTop: 2 }} numberOfLines={4}>
              {reply.body}
            </KText>
          </View>
        ) : null}
      </Pressable>
      <View style={styles.actions}>
        {action ? <Button title={action.label} variant="secondary" style={{ flex: 1 }} onPress={action.onPress} /> : null}
        <Button title={t('help.viewThread')} variant={action ? 'ghost' : 'secondary'} style={{ flex: 1 }} onPress={onOpen} />
      </View>
    </View>
  );
};

/* ---------------- thread ---------------- */

export const MessageBubble: React.FC<{ message: TicketMessage }> = ({ message: m }) => {
  if (m.authorType === 'system') {
    return (
      <KText variant="caption" center style={{ paddingVertical: 4 }}>
        {m.body}
      </KText>
    );
  }
  const mine = m.authorType === 'requester';
  return (
    <View style={[styles.bubbleWrap, mine ? { alignItems: 'flex-end' } : { alignItems: 'flex-start' }]}>
      <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
        <KText variant="micro" color={mine ? 'onMaroon' : 'forestDeep'}>
          {mine ? t('help.you') : t('help.support')}
        </KText>
        <KText variant="bodyLg" color={mine ? 'white' : 'ink'}>
          {m.body}
        </KText>
        {m.attachments.length ? (
          <View style={styles.attachRow}>
            {m.attachments.map((a) => {
              const src = toImageSource(a);
              return src ? <Image key={a} source={src} style={styles.attach} accessibilityIgnoresInvertColors /> : null;
            })}
          </View>
        ) : null}
      </View>
      <KText variant="micro" style={{ marginTop: 2 }}>
        {`${formatDate(m.at)}, ${formatTime(m.at)}`}
      </KText>
    </View>
  );
};

/* ---------------- category tiles (2 x 2) ---------------- */

export const CATEGORY_TILES: { key: TicketCategory; label: () => string; icon: IconName }[] = [
  { key: 'damage', label: () => t('help.catDamage'), icon: 'alert' },
  { key: 'pickup_delay', label: () => t('help.catPickup'), icon: 'truck' },
  { key: 'payout', label: () => t('help.catPayout'), icon: 'wallet' },
  { key: 'other', label: () => t('help.catOther'), icon: 'help' },
];

export const CategoryTiles: React.FC<{ value: TicketCategory | null; onChange: (c: TicketCategory) => void }> = ({ value, onChange }) => (
  <View style={styles.tiles} accessibilityRole="radiogroup">
    {CATEGORY_TILES.map((c) => {
      const on = value === c.key;
      return (
        <Pressable
          key={c.key}
          onPress={() => onChange(c.key)}
          accessibilityRole="radio"
          accessibilityState={{ checked: on }}
          style={({ pressed }) => [styles.tile, on && styles.tileOn, pressed && { opacity: 0.9 }]}
        >
          <View style={[styles.radio, on && styles.radioOn]} />
          <Icon name={c.icon} size={20} color={on ? Colors.terracottaDeep : Colors.maroon} />
          <KText variant="body" weight={600} color="ink" style={{ flex: 1 }}>
            {c.label()}
          </KText>
        </Pressable>
      );
    })}
  </View>
);

/* ---------------- order picker ---------------- */

export const OrderField: React.FC<{ order: ArtistOrder | null; onPress: () => void }> = ({ order, onPress }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={`${t('help.whichOrder')} ${order ? `${order.code} ${order.artwork.title}` : t('help.noOrder')}`}
    style={({ pressed }) => [styles.select, pressed && { backgroundColor: Colors.creamDeep }]}
  >
    {order ? <Thumb source={order.artwork.imageUrl} size={36} radius={8} /> : <Icon name="package" size={20} color={Colors.muted} />}
    <KText variant="bodyLg" color="ink" style={{ flex: 1 }} numberOfLines={1}>
      {order ? `${order.code} · ${order.artwork.title}` : t('help.noOrder')}
    </KText>
    <Icon name="chev-d" size={20} color={Colors.muted} />
  </Pressable>
);

export const OrderPickerSheet: React.FC<{
  visible: boolean;
  orders: ArtistOrder[];
  selectedId: string | null;
  onPick: (o: ArtistOrder | null) => void;
  onClose: () => void;
}> = ({ visible, orders, selectedId, onPick, onClose }) => (
  <Sheet visible={visible} title={t('help.chooseOrder')} onClose={onClose}>
    <View style={{ gap: 8 }} accessibilityRole="radiogroup">
      <CheckRow radio label={t('help.noOrder')} checked={!selectedId} onToggle={() => onPick(null)} />
      {orders.map((o) => (
        <CheckRow
          key={o.id}
          radio
          label={`${o.code} · ${o.artwork.title}`}
          sublabel={t(`orders.status.${o.status}` as 'orders.status.placed')}
          checked={selectedId === o.id}
          onToggle={() => onPick(o)}
        />
      ))}
    </View>
  </Sheet>
);

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.paper, borderWidth: 1, borderColor: Colors.line, borderRadius: Radius.lg, padding: 14, gap: 10 },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  draft: { backgroundColor: Colors.cream, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.line, padding: 12 },
  actions: { flexDirection: 'row', gap: 8 },
  bubbleWrap: { gap: 0 },
  bubble: { maxWidth: '86%', borderRadius: Radius.md, paddingVertical: 10, paddingHorizontal: 12, gap: 2 },
  mine: { backgroundColor: Colors.maroon, borderBottomRightRadius: 4 },
  theirs: { backgroundColor: Colors.forestTint, borderBottomLeftRadius: 4 },
  attachRow: { flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' },
  attach: { width: 72, height: 72, borderRadius: 8 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    flexBasis: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    backgroundColor: Colors.paper,
  },
  tileOn: { borderColor: Colors.terracotta, backgroundColor: Colors.terracottaTint },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.radioBorder, backgroundColor: Colors.white },
  radioOn: { borderColor: Colors.terracotta, borderWidth: 7 },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 56,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: Colors.inputBorder,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
  },
});

