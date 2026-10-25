/**
 * A11 Help and support, wired to /artist/support/tickets. Your requests with
 * KalaSetu's latest reply, a conversation view, and a new request with big
 * category tiles, an order picker and up to 3 photos. Text only: no voice.
 */
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppBar,
  Button,
  Card,
  Field,
  Input,
  KText,
  PhotoSlot,
  Screen,
  StickyCTA,
  TrustStrip,
} from '../../../../../shared/src/ui';
import { artistApi, type ArtistOrder, type SupportTicket, type TicketCategory } from '../../../../../shared/src/api';
import { useAppNavigation, useBackIntercept } from '../../navigation';
import { t } from '../../i18n';
import { LoadGate, Notice, errorMessage, pickAndUpload, useRemote } from '../orders/kit';
import { CATEGORY_TILES, CategoryTiles, MessageBubble, OrderField, OrderPickerSheet, TicketCard } from './helpParts';

const loadHelp = async () => {
  const [tickets, orders] = await Promise.all([
    artistApi.tickets(),
    artistApi.orders().catch(() => null),
  ]);
  const sorted = [...tickets].sort((a, b) => ((a.lastMessageAt ?? a.createdAt) < (b.lastMessageAt ?? b.createdAt) ? 1 : -1));
  return { tickets: sorted, orders: orders?.items ?? ([] as ArtistOrder[]) };
};

const isTileCategory = (c: unknown): c is TicketCategory => CATEGORY_TILES.some((x) => x.key === c);

export const HelpSupportScreen: React.FC = () => {
  const { params, goBack, navigate, switchTab } = useAppNavigation();
  const remote = useRemote(loadHelp, []);
  const [threadId, setThreadId] = useState<string | null>(null);

  // New request form
  const [category, setCategory] = useState<TicketCategory | null>(isTileCategory(params?.category) ? params.category : null);
  const [orderKey, setOrderKey] = useState<string | null>(params?.orderId ?? null);
  const [message, setMessage] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState<number | null>(null);
  const [picker, setPicker] = useState(false);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Thread reply
  const [reply, setReply] = useState('');
  const [replyPhotos, setReplyPhotos] = useState<string[]>([]);
  const [replying, setReplying] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  const orders = remote.data?.orders ?? [];
  const tickets = remote.data?.tickets ?? [];
  const order = useMemo(() => orders.find((o) => o.id === orderKey || o.code === orderKey) ?? null, [orders, orderKey]);
  const thread = tickets.find((tk) => tk.id === threadId) ?? null;

  useBackIntercept(() => {
    if (threadId) {
      setThreadId(null);
      return true;
    }
    return false;
  }, !!threadId);

  const replaceTicket = (tk: SupportTicket) =>
    remote.setData((d) => (d ? { ...d, tickets: [tk, ...d.tickets.filter((x) => x.id !== tk.id)] } : d));

  const openThread = async (tk: SupportTicket) => {
    setThreadId(tk.id);
    setReply('');
    setReplyPhotos([]);
    setReplyError(null);
    try {
      replaceTicket(await artistApi.ticket(tk.id));
    } catch {
      // The list copy is good enough to read; a reply will refresh it.
    }
  };

  const addPhoto = async (index: number, list: string[], set: (v: string[]) => void) => {
    setUploading(index);
    try {
      const url = await pickAndUpload('support');
      if (url) {
        const next = [...list];
        if (index < next.length) next[index] = url;
        else next.push(url);
        set(next.slice(0, 3));
      }
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setUploading(null);
    }
  };

  const send = async () => {
    if (!category) return setFormError(t('help.pickCategory'));
    if (message.trim().length < 3) return setFormError(t('help.writeMessage'));
    setSending(true);
    setFormError(null);
    try {
      const tk = await artistApi.openTicket({
        category,
        orderId: order?.id,
        subject: CATEGORY_TILES.find((c) => c.key === category)?.label(),
        message: message.trim(),
        attachments: photos.length ? photos : undefined,
      });
      replaceTicket(tk);
      setMessage('');
      setPhotos([]);
      setCategory(null);
      setOrderKey(null);
      setNotice(t('help.sent'));
      setThreadId(tk.id);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const sendReply = async () => {
    if (!thread || !reply.trim()) return;
    setReplying(true);
    setReplyError(null);
    try {
      const tk = await artistApi.replyTicket(thread.id, { body: reply.trim(), attachments: replyPhotos.length ? replyPhotos : undefined });
      replaceTicket(tk);
      setReply('');
      setReplyPhotos([]);
    } catch (err) {
      setReplyError(errorMessage(err));
    } finally {
      setReplying(false);
    }
  };

  /* ---------- conversation view ---------- */
  if (thread) {
    const closed = thread.status === 'closed' || thread.status === 'resolved';
    return (
      <Screen
        header={<AppBar title={thread.code} subtitle={thread.subject} onBack={() => setThreadId(null)} backLabel={t('common.back')} />}
        footer={
          closed ? null : (
            <StickyCTA style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
              {replyError ? <Notice tone="bad" text={replyError} /> : null}
              <Input
                value={reply}
                onChangeText={setReply}
                placeholder={t('help.replyPlaceholder')}
                accessibilityLabel={t('help.replyLabel')}
                multiline
                maxLength={2000}
              />
              <View style={styles.replyRow}>
                <Button
                  title={replyPhotos.length ? t('help.attachments', { count: replyPhotos.length }) : t('help.attach')}
                  icon="camera"
                  variant="secondary"
                  loading={uploading !== null}
                  disabled={replyPhotos.length >= 3}
                  onPress={() => addPhoto(replyPhotos.length, replyPhotos, setReplyPhotos)}
                  style={{ flex: 1 }}
                />
                <Button title={t('help.sendReply')} icon="send" loading={replying} disabled={!reply.trim()} onPress={sendReply} style={{ flex: 1 }} />
              </View>
            </StickyCTA>
          )
        }
        contentStyle={{ gap: 12 }}
      >
        {notice ? <Notice tone="good" text={notice} /> : null}
        {thread.orderCode ? (
          <Button
            title={`${t('help.openOrder')} ${thread.orderCode}`}
            variant="secondary"
            size="sm"
            icon="package"
            onPress={() => navigate('OrderDetail', { orderId: thread.orderCode })}
          />
        ) : null}
        {thread.messages
          .filter((m) => !m.internal)
          .map((m) => (
            <MessageBubble key={m.id} message={m} />
          ))}
        {closed ? <Notice tone="info" text={t('help.closedNote')} /> : null}
        <TrustStrip icon="lock" text={t('help.supportOnly')} />
      </Screen>
    );
  }

  /* ---------- requests + new request ---------- */
  return (
    <Screen
      header={<AppBar title={t('help.title')} onBack={goBack} backLabel={t('common.back')} />}
      refreshing={remote.refreshing}
      onRefresh={remote.refresh}
      footer={
        <StickyCTA style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
          {formError ? <Notice tone="bad" text={formError} /> : null}
          <Button title={t('help.send')} icon="send" size="big" block loading={sending} onPress={send} />
        </StickyCTA>
      }
      contentStyle={{ gap: 14 }}
    >
      <LoadGate remote={remote}>
        {notice ? <Notice tone="good" text={notice} /> : null}
        {tickets.length ? (
          <View style={{ gap: 10 }}>
            <KText variant="h2" accessibilityRole="header">
              {t('help.yourRequests')}
            </KText>
            {tickets.map((tk) => (
              <TicketCard
                key={tk.id}
                ticket={tk}
                onOpen={() => openThread(tk)}
                action={
                  tk.category === 'payout'
                    ? { label: t('help.openWallet'), onPress: () => switchTab('EarningsPayouts') }
                    : tk.orderCode
                      ? { label: t('help.openOrder'), onPress: () => navigate('OrderDetail', { orderId: tk.orderCode }) }
                      : null
                }
              />
            ))}
          </View>
        ) : (
          <Card tone="sunken" flat>
            <KText variant="body">{t('help.emptyTickets')}</KText>
          </Card>
        )}
      </LoadGate>

      <KText variant="h2" accessibilityRole="header" style={{ marginTop: 6 }}>
        {t('help.newRequest')}
      </KText>
      <Field label={t('help.about')}>
        <CategoryTiles
          value={category}
          onChange={(c) => {
            setCategory(c);
            setFormError(null);
          }}
        />
      </Field>
      <Field label={t('help.whichOrder')}>
        <OrderField order={order} onPress={() => setPicker(true)} />
      </Field>
      <Input
        label={t('help.tellUs')}
        value={message}
        onChangeText={(v) => {
          setMessage(v);
          if (formError) setFormError(null);
        }}
        placeholder={t('help.tellUsPlaceholder')}
        multiline
        maxLength={2000}
      />
      <Field label={t('help.photosOptional')}>
        <View style={styles.photos}>
          {[0, 1, 2].map((i) => (
            <PhotoSlot
              key={i}
              label={t('help.addPhoto')}
              source={photos[i]}
              hint={uploading === i ? t('pickup.uploading') : undefined}
              height={84}
              style={{ flex: 1 }}
              onPress={() => addPhoto(Math.min(i, photos.length), photos, setPhotos)}
              onRemove={photos[i] ? () => setPhotos(photos.filter((_, n) => n !== i)) : undefined}
            />
          ))}
        </View>
      </Field>
      <TrustStrip icon="lock" text={t('help.supportOnly')} />

      <OrderPickerSheet
        visible={picker}
        orders={orders}
        selectedId={order?.id ?? null}
        onClose={() => setPicker(false)}
        onPick={(o) => {
          setOrderKey(o?.id ?? null);
          setPicker(false);
        }}
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  photos: { flexDirection: 'row', gap: 8 },
  replyRow: { flexDirection: 'row', gap: 8 },
});
