import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { consumerApi, type SupportTicket } from '../../../../../../shared/src/api';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Button, EmptyState, KText, TrustStrip } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';
import { errorMessage } from '../../orders/orderHelpers';
import { Sheet } from '../components/Sheet';
import { NewTicketForm } from './NewTicketForm';
import { TicketRow } from './TicketRow';
import { TicketThread } from './TicketThread';

type Mode = { kind: 'list' } | { kind: 'thread'; id: string } | { kind: 'new' };

export interface SupportSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Only show tickets for this order, and link new tickets to it. */
  orderId?: string | null;
  orderCode?: string | null;
  /** Open straight into one ticket, or the new-ticket form. */
  initial?: { ticketId?: string; compose?: boolean } | null;
  /** Called after a ticket is created or replied to (parent can refresh). */
  onChanged?: () => void;
}

/** Help and support: ticket list, a ticket thread, and a new ticket. All relayed by KalaSetu. */
export const SupportSheet: React.FC<SupportSheetProps> = ({ visible, onClose, orderId, orderCode, initial, onChanged }) => {
  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const [tickets, setTickets] = useState<SupportTicket[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await consumerApi.tickets();
      setTickets(list);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
      setTickets((x) => x ?? []);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    setMode(initial?.ticketId ? { kind: 'thread', id: initial.ticketId } : initial?.compose ? { kind: 'new' } : { kind: 'list' });
    load();
    // Reset only when the sheet opens; `initial` is read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const shown = (tickets ?? []).filter(
    (tk) => !orderId || tk.orderId === orderId || (!!orderCode && tk.orderCode === orderCode),
  );
  const current = mode.kind === 'thread' ? (tickets ?? []).find((x) => x.id === mode.id || x.code === mode.id) : undefined;

  const upsert = (tk: SupportTicket) => {
    setTickets((list) => [tk, ...(list ?? []).filter((x) => x.id !== tk.id)]);
    onChanged?.();
  };

  const title =
    mode.kind === 'new' ? t('support.newTitle') : mode.kind === 'thread' ? current?.code ?? t('support.title') : orderCode ? t('support.orderTitle', { code: orderCode }) : t('support.title');
  const canGoBack = mode.kind !== 'list';

  return (
    <Sheet visible={visible} title={title} onClose={onClose} onBack={canGoBack ? () => setMode({ kind: 'list' }) : undefined} tall>
      {mode.kind === 'new' ? (
        <NewTicketForm orderId={orderId} onCreated={(tk) => { upsert(tk); setMode({ kind: 'thread', id: tk.id }); }} />
      ) : mode.kind === 'thread' ? (
        current ? (
          <TicketThread ticket={current} onUpdated={upsert} />
        ) : tickets === null ? (
          <ActivityIndicator color={Colors.terracotta} style={styles.loading} />
        ) : (
          <EmptyState icon="inbox" title={t('support.notFound')} />
        )
      ) : (
        <View style={styles.list}>
          <TrustStrip icon="lock" text={t('support.intro')} />
          {tickets === null ? (
            <ActivityIndicator color={Colors.terracotta} style={styles.loading} accessibilityLabel={t('common.loading')} />
          ) : error && shown.length === 0 ? (
            <EmptyState icon="wifi-off" title={t('support.loadError')} body={error}>
              <Button title={t('common.retry')} variant="secondary" block onPress={load} />
            </EmptyState>
          ) : shown.length === 0 ? (
            <KText variant="caption" center style={styles.none}>{t('support.none')}</KText>
          ) : (
            shown.map((tk) => (
              <TicketRow
                key={tk.id}
                code={tk.code}
                subject={tk.subject}
                status={tk.status}
                createdAt={tk.createdAt}
                orderCode={orderId ? null : tk.orderCode}
                onPress={() => setMode({ kind: 'thread', id: tk.id })}
              />
            ))
          )}
          <Button title={t('support.newTitle')} icon="plus" block onPress={() => setMode({ kind: 'new' })} />
        </View>
      )}
    </Sheet>
  );
};

const styles = StyleSheet.create({
  list: { gap: 12 },
  loading: { marginVertical: 24 },
  none: { marginVertical: 8 },
});
