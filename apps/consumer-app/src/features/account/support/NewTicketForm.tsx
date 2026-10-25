import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { consumerApi, type SupportTicket, type TicketCategory } from '../../../../../../shared/src/api';
import { Button, Chip, Input, KText } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';
import { errorMessage } from '../../orders/orderHelpers';
import { BUYER_CATEGORIES, categoryLabel } from './supportHelpers';

export interface NewTicketFormProps {
  /** Pre-selected order (from C10 "Help with this order"). */
  orderId?: string | null;
  onCreated: (ticket: SupportTicket) => void;
}

interface OrderOption {
  id: string;
  code: string;
  title: string;
}

/** Opens a ticket with KalaSetu support, optionally linked to one of the buyer's orders. */
export const NewTicketForm: React.FC<NewTicketFormProps> = ({ orderId, onCreated }) => {
  const [category, setCategory] = useState<TicketCategory>(orderId ? 'order' : 'other');
  const [orders, setOrders] = useState<OrderOption[]>([]);
  const [linked, setLinked] = useState<string | null>(orderId ?? null);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    consumerApi
      .orders(undefined, 1)
      .then((p) => {
        if (alive) setOrders(p.items.map((o) => ({ id: o.id, code: o.code, title: o.artwork.title })));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const submit = async () => {
    if (message.trim().length < 5) {
      setError(t('support.messageTooShort'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const ticket = await consumerApi.openTicket({
        category,
        orderId: linked ?? undefined,
        subject: subject.trim() || categoryLabel(category),
        message: message.trim(),
      });
      onCreated(ticket);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <KText variant="label">{t('support.topic')}</KText>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {BUYER_CATEGORIES.map((c) => (
          <Chip key={c} label={categoryLabel(c)} selected={category === c} onPress={() => setCategory(c)} />
        ))}
      </View>

      {orders.length > 0 ? (
        <>
          <KText variant="label">{t('support.whichOrder')}</KText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            <Chip label={t('support.noOrder')} selected={linked === null} onPress={() => setLinked(null)} />
            {orders.map((o) => (
              <Chip key={o.id} label={`${o.code} · ${o.title}`} selected={linked === o.id} onPress={() => setLinked(o.id)} />
            ))}
          </ScrollView>
        </>
      ) : null}

      <Input label={t('support.subjectLabel')}value={subject} onChangeText={setSubject} maxLength={120} />
      <Input
        label={t('support.messageLabel')}
        value={message}
        onChangeText={(v) => { setMessage(v); setError(null); }}
        multiline
        maxLength={2000}
        placeholder={t('support.messagePlaceholder')}
        error={error}
      />
      <KText variant="caption">{t('support.damageHint')}</KText>
      <Button title={t('support.create')} icon="send" block loading={busy} onPress={submit} />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { gap: 8 },
});
