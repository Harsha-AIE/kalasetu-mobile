import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { consumerApi, type SupportTicket } from '../../../../../../shared/src/api';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { Badge, Button, Icon, Input, KText } from '../../../../../../shared/src/ui';
import { formatDate, formatTime } from '../../../../../../shared/src/utils/format';
import { t } from '../../../i18n';
import { errorMessage } from '../../orders/orderHelpers';
import { categoryLabel, TICKET_TONE, ticketStatusLabel } from './supportHelpers';

export interface TicketThreadProps {
  ticket: SupportTicket;
  onUpdated: (ticket: SupportTicket) => void;
}

/** Messages with KalaSetu support plus a reply box. Never a chat with the artist. */
export const TicketThread: React.FC<TicketThreadProps> = ({ ticket, onUpdated }) => {
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const closed = ticket.status === 'closed' || ticket.status === 'resolved';

  const send = async () => {
    const body = reply.trim();
    if (!body) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await consumerApi.replyTicket(ticket.id, { body });
      setReply('');
      onUpdated(updated);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <View style={styles.grow}>
          <KText variant="h3">{ticket.subject}</KText>
          <KText variant="caption">
            {[categoryLabel(ticket.category), ticket.orderCode, t('support.openedOn', { date: formatDate(ticket.createdAt) })]
              .filter(Boolean)
              .join(' · ')}
          </KText>
        </View>
        <Badge label={ticketStatusLabel(ticket.status)} tone={TICKET_TONE[ticket.status]} />
      </View>

      <View style={styles.messages} accessibilityRole="list">
        {ticket.messages
          .filter((m) => !m.internal)
          .map((m) => {
            const mine = m.authorType === 'requester';
            return (
              <View key={m.id} style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                <KText variant="micro" color={mine ? 'onMaroon' : 'muted'}>
                  {mine ? t('support.you') : m.authorName} · {formatDate(m.at)}, {formatTime(m.at)}
                </KText>
                <KText variant="bodySm" color={mine ? 'white' : 'ink'}>{m.body}</KText>
              </View>
            );
          })}
      </View>

      <View style={styles.relay}>
        <Icon name="lock" size={16} color={Colors.muted} />
        <KText variant="caption" style={styles.grow}>{t('support.relayed')}</KText>
      </View>

      {closed ? (
        <KText variant="caption" center>{t('support.closedNote')}</KText>
      ) : (
        <>
          <Input
            label={t('support.replyLabel')}
            value={reply}
            onChangeText={setReply}
            multiline
            maxLength={2000}
            placeholder={t('support.replyPlaceholder')}
            error={error}
          />
          <Button title={t('support.send')} icon="send" block loading={busy} disabled={!reply.trim()} onPress={send} />
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  grow: { flex: 1 },
  messages: { gap: 8 },
  bubble: { maxWidth: '88%', borderRadius: Radius.md, paddingVertical: 8, paddingHorizontal: 12, gap: 2 },
  mine: { alignSelf: 'flex-end', backgroundColor: Colors.maroon, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: Colors.paper, borderWidth: 1, borderColor: Colors.line, borderBottomLeftRadius: 4 },
  relay: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
});
