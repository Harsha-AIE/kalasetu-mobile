/**
 * A10 Payout history and statements. Every paid entry carries its UTR, plus a
 * month picker, the monthly statement and PDF downloads in 56px rows.
 */
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { font } from '../../../../../shared/src/theme/typography';
import { formatINR } from '../../../../../shared/src/utils/format';
import { AppBar, Badge, Card, Chip, Icon, KeyValue, KText, Screen, type IconName } from '../../../../../shared/src/ui';
import { artistApi, type Statement, type StatementDownload } from '../../../../../shared/src/api';
import { useAppNavigation } from '../../navigation';
import { useArtistSettingsStore } from '../../store';
import { t } from '../../i18n';
import { LoadGate, Notice, formatMonth, useRemote } from '../orders/kit';
import { PayoutRow } from './walletParts';
import { downloadPdf } from './download';

const loadPayouts = async () => {
  const [wallet, payouts, months] = await Promise.all([
    artistApi.wallet().catch(() => null),
    artistApi.payouts(),
    artistApi.statementMonths().catch(() => [] as string[]),
  ]);
  return { wallet, payouts, months };
};

const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const DL_ICON: Record<StatementDownload['kind'], IconName> = {
  statement: 'download',
  commission_invoice: 'receipt',
  payout_receipt: 'file',
};

type RowState = 'idle' | 'busy' | 'soon' | 'failed';

export const PayoutHistoryScreen: React.FC = () => {
  const { goBack } = useAppNavigation();
  const commissionPercent = useArtistSettingsStore((s) => s.settings?.commissionPercent);
  const remote = useRemote(loadPayouts, []);
  const [picked, setPicked] = useState<string | null>(null);
  const [rows, setRows] = useState<Record<string, RowState>>({});

  const months = remote.data?.months ?? [];
  // The last full month is the useful default; the current one is still filling up.
  const month = picked ?? months.find((m) => m < currentMonth()) ?? months[0] ?? null;
  const statement = useRemote<Statement | null>(() => (month ? artistApi.statement(month) : Promise.resolve(null)), [month]);

  const wallet = remote.data?.wallet;
  const titles = useMemo(() => {
    const map: Record<string, string> = {};
    for (const e of wallet?.entries ?? []) map[e.orderCode] = e.artworkTitle;
    return map;
  }, [wallet?.entries]);

  const payouts = remote.data?.payouts ?? [];
  const paidThisYear = wallet?.buckets.paidThisYear ?? payouts.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amount, 0);
  const account = wallet?.defaultPayoutMethod?.label;

  const download = async (d: StatementDownload) => {
    const key = `${d.kind}:${d.url}`;
    setRows((r) => ({ ...r, [key]: 'busy' }));
    const res = await downloadPdf(d);
    setRows((r) => ({ ...r, [key]: res === 'coming_soon' ? 'soon' : res === 'failed' ? 'failed' : 'idle' }));
  };

  const s = statement.data;
  const pct = s && s.salesTotal > 0 ? Math.round((s.commissionTotal / s.salesTotal) * 100) : (commissionPercent ?? 10);
  const anySoon = Object.values(rows).includes('soon');
  const anyFailed = Object.values(rows).includes('failed');

  return (
    <Screen
      header={<AppBar title={t('payouts.title')} onBack={goBack} backLabel={t('common.back')} />}
      refreshing={remote.refreshing}
      onRefresh={() => {
        remote.refresh();
        statement.reload();
      }}
      contentStyle={{ gap: 14 }}
    >
      <LoadGate remote={remote}>
        <Card tone="trust" flat>
          <KText variant="caption" color="forestDeep">
            {t('payouts.paidThisYear')}
          </KText>
          <KText style={styles.big}>{formatINR(paidThisYear)}</KText>
          <KText variant="caption" color="ink">
            {account
              ? t('payouts.toAccount', { account, count: wallet?.lifetimeSales ?? 0 })
              : t('payouts.salesInAll', { count: wallet?.lifetimeSales ?? 0 })}
          </KText>
        </Card>

        <KText variant="h2" accessibilityRole="header">
          {t('payouts.entries')}
        </KText>
        {payouts.length ? (
          <Card flat padding={0} style={{ paddingHorizontal: 14 }}>
            {payouts.map((p, i) => (
              <PayoutRow key={p.id} payout={p} titles={titles} last={i === payouts.length - 1} />
            ))}
          </Card>
        ) : (
          <KText variant="caption">{t('payouts.empty')}</KText>
        )}

        {months.length ? (
          <>
            <KText variant="h2" accessibilityRole="header" style={{ marginTop: 6 }}>
              {t('payouts.statement')}
            </KText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {months.map((m) => (
                <Chip key={m} label={formatMonth(m)} selected={m === month} onPress={() => setPicked(m)} />
              ))}
            </ScrollView>

            {statement.loading && !s ? (
              <ActivityIndicator color={Colors.terracotta} style={{ marginVertical: 24 }} />
            ) : s && month ? (
              <>
                <Card flat>
                  <KText variant="h3">{formatMonth(month, true)}</KText>
                  {s.lines.length ? (
                    <View style={{ marginTop: 4 }}>
                      <KeyValue
                        label={t('payouts.salesLine', { count: s.lines.length, titles: s.lines.map((l) => l.artworkTitle).join(', ') })}
                        value={formatINR(s.salesTotal)}
                      />
                      <KeyValue label={t('payouts.commission', { percent: pct })} value={`− ${formatINR(s.commissionTotal)}`} negative />
                      <KeyValue label={t('payouts.youEarned')} value={formatINR(s.netTotal)} total />
                      {s.paidTotal > 0 ? <KeyValue label={t('payouts.paidToYou')} value={formatINR(s.paidTotal)} /> : null}
                    </View>
                  ) : (
                    <KText variant="caption" style={{ marginTop: 4 }}>
                      {s.paidTotal > 0
                        ? `${t('payouts.statementEmpty', { month: formatMonth(month, true) })} ${t('payouts.paidToYou')}: ${formatINR(s.paidTotal)}`
                        : t('payouts.statementEmpty', { month: formatMonth(month, true) })}
                    </KText>
                  )}
                </Card>

                <KText variant="h2" accessibilityRole="header" style={{ marginTop: 6 }}>
                  {t('payouts.downloads')}
                </KText>
                {s.downloads.length ? (
                  <View style={{ gap: 10 }}>
                    {s.downloads.map((d) => {
                      const key = `${d.kind}:${d.url}`;
                      return <DownloadRow key={key} item={d} state={rows[key] ?? 'idle'} onPress={() => download(d)} />;
                    })}
                    {anySoon ? <Notice tone="info" text={t('payouts.comingSoonBody')} /> : null}
                    {anyFailed ? <Notice tone="bad" text={t('payouts.downloadFailed')} /> : null}
                  </View>
                ) : (
                  <KText variant="caption">{t('payouts.downloadsEmpty')}</KText>
                )}
              </>
            ) : statement.error ? (
              <Notice tone="bad" text={statement.error} />
            ) : null}
          </>
        ) : null}
      </LoadGate>
    </Screen>
  );
};

const DownloadRow: React.FC<{ item: StatementDownload; state: RowState; onPress: () => void }> = ({ item, state, onPress }) => {
  const sub = state === 'busy' ? t('payouts.downloading') : t('payouts.pdf');
  return (
    <Pressable
      onPress={onPress}
      disabled={state === 'busy'}
      accessibilityRole="button"
      accessibilityLabel={`${item.label}, ${state === 'soon' ? t('payouts.comingSoon') : t('payouts.pdf')}`}
      accessibilityState={{ busy: state === 'busy' }}
      style={({ pressed }) => [styles.dl, pressed && { backgroundColor: Colors.creamDeep }]}
    >
      <Icon name={DL_ICON[item.kind] ?? 'file'} size={22} color={Colors.terracottaDeep} />
      <View style={{ flex: 1 }}>
        <KText variant="body" weight={600} color="ink">
          {item.label}
        </KText>
        <KText variant="caption" style={{ fontSize: 13 }}>
          {sub}
        </KText>
      </View>
      {state === 'busy' ? (
        <ActivityIndicator color={Colors.terracotta} />
      ) : state === 'soon' ? (
        <Badge small tone="pending" label={t('payouts.comingSoon')} />
      ) : (
        <Icon name="download" size={20} color={Colors.muted} />
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  big: { ...font('serif', 600), fontSize: 32, lineHeight: 40, color: Colors.forestDeep },
  chips: { gap: 8, paddingRight: 16 },
  dl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    backgroundColor: Colors.paper,
  },
});
