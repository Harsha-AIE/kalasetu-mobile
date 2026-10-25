import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { TicketStatus } from '../../../../../../shared/src/api';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { Badge, Icon, KText } from '../../../../../../shared/src/ui';
import { formatDate } from '../../../../../../shared/src/utils/format';
import { t } from '../../../i18n';
import { TICKET_TONE, ticketStatusLabel } from './supportHelpers';

export interface TicketRowProps {
  code: string;
  subject: string;
  status: TicketStatus | string;
  createdAt?: string | null;
  orderCode?: string | null;
  onPress?: () => void;
}

const isKnown = (s: string): s is TicketStatus => s in TICKET_TONE;

/** Ticket card from C10: "SUP-2032 · change delivery address", who has it, status. */
export const TicketRow: React.FC<TicketRowProps> = ({ code, subject, status, createdAt, orderCode, onPress }) => {
  const label = isKnown(status) ? ticketStatusLabel(status) : status;
  const meta = [
    t('support.withSupport'),
    createdAt ? t('support.openedOn', { date: formatDate(createdAt) }) : null,
    orderCode ?? null,
  ]
    .filter(Boolean)
    .join(' · ');
  const subj = subject ? subject.charAt(0).toLowerCase() + subject.slice(1) : '';
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={`${code}, ${subject}, ${label}`}
      style={({ pressed }) => [styles.card, pressed && { backgroundColor: Colors.creamDeep }]}
    >
      <View style={styles.grow}>
        <KText variant="bodySm" weight={700} style={styles.title} numberOfLines={2}>
          {`${code} · ${subj}`}
        </KText>
        <KText variant="caption" numberOfLines={1}>{meta}</KText>
      </View>
      <Badge label={label} tone={isKnown(status) ? TICKET_TONE[status] : 'pending'} />
      {onPress ? <Icon name="chev-r" size={18} color={Colors.muted} /> : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 60,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.lg,
  },
  grow: { flex: 1, minWidth: 0 },
  title: { fontSize: 14.5, color: Colors.ink },
});
