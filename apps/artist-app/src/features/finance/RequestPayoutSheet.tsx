/**
 * A9 request-payout sheet: amount, the sales it covers, and where it goes.
 * Money moves only after a KalaSetu admin approves it with a UTR.
 */
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { formatINR } from '../../../../../shared/src/utils/format';
import { Button, Card, CheckRow, KeyValue, KText, TrustStrip } from '../../../../../shared/src/ui';
import { artistApi, type LedgerEntry, type Payout, type PayoutMethod } from '../../../../../shared/src/api';
import { t } from '../../i18n';
import { Notice, Sheet, errorMessage } from '../orders/kit';

export const RequestPayoutSheet: React.FC<{
  visible: boolean;
  amount: number;
  entries: LedgerEntry[];
  methods: PayoutMethod[];
  defaultMethodId?: string | null;
  onClose: () => void;
  onDone: (payout: Payout, method: PayoutMethod | undefined) => void;
}> = ({ visible, amount, entries, methods, defaultMethodId, onClose, onDone }) => {
  const usable = methods.filter((m) => m.verified);
  const [methodId, setMethodId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    setMethodId(defaultMethodId ?? usable.find((m) => m.isDefault)?.id ?? usable[0]?.id ?? null);
    // Reset when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const payout = await artistApi.requestPayout(methodId ? { payoutMethodId: methodId } : {});
      onDone(payout, methods.find((m) => m.id === (methodId ?? payout.method?.id)) ?? payout.method);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      title={t('wallet.sheetTitle')}
      onClose={onClose}
      footer={
        <>
          {error ? <Notice tone="bad" text={error} /> : null}
          <Button
            title={t('wallet.sheetConfirm', { amount: formatINR(amount) })}
            variant="trust"
            size="big"
            block
            loading={busy}
            disabled={!methodId && usable.length > 0}
            onPress={submit}
          />
        </>
      }
    >
      <Card flat>
        <KeyValue label={t('wallet.sheetAmount')} value={formatINR(amount)} total style={{ borderTopWidth: 0, marginTop: 0, paddingTop: 4 }} />
        {entries.length ? (
          <View style={{ marginTop: 4 }}>
            <KText variant="caption">{t('wallet.sheetSales')}</KText>
            {entries.map((e) => (
              <KeyValue key={e.id} label={`${e.orderCode} · ${e.artworkTitle}`} value={formatINR(e.amount)} />
            ))}
          </View>
        ) : null}
      </Card>

      {methods.length ? (
        <View style={{ gap: 8 }} accessibilityRole="radiogroup">
          <KText variant="label">{t('wallet.sheetSendTo')}</KText>
          {methods.map((m) => (
            <CheckRow
              key={m.id}
              radio
              label={m.label}
              sublabel={m.verified ? (m.type === 'bank' ? t('profile.bank') : t('profile.upi')) : t('wallet.sheetUnverified')}
              checked={methodId === m.id}
              disabled={!m.verified}
              onToggle={() => setMethodId(m.id)}
            />
          ))}
        </View>
      ) : null}

      <TrustStrip icon="shield" text={t('wallet.sheetNote')} />
    </Sheet>
  );
};
