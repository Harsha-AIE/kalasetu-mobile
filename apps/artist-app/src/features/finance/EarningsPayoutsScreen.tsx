/**
 * A9 Wallet, "Paisa Kahan Hai". The client's two totals (Total earned,
 * Remaining payments) lead, then the four buckets in the order money travels
 * (On hold -> Available -> Requested -> Paid), the request-payout sheet, and
 * the client's Recent sales | Payout history tabs.
 */
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { font } from '../../../../../shared/src/theme/typography';
import { formatINR } from '../../../../../shared/src/utils/format';
import {
  AppBar,
  Button,
  Card,
  EmptyState,
  IconButton,
  KText,
  RowLink,
  Screen,
  Segmented,
} from '../../../../../shared/src/ui';
import { artistApi, type ArtistOrder, type LedgerEntry, type PayoutMethod, type Wallet } from '../../../../../shared/src/api';
import { useAppNavigation } from '../../navigation';
import { useArtistSettingsStore } from '../../store';
import { t } from '../../i18n';
import { LoadGate, Notice, useRemote } from '../orders/kit';
import { Breakdown, Bucket, PayoutRow, SaleRow } from './walletParts';
import { RequestPayoutSheet } from './RequestPayoutSheet';

type WalletTab = 'sales' | 'payouts';

const loadWallet = async () => {
  const [wallet, orders, payouts, methods] = await Promise.all([
    artistApi.wallet(),
    artistApi.orders().catch(() => null),
    artistApi.payouts().catch(() => []),
    artistApi.payoutMethods().catch(() => [] as PayoutMethod[]),
  ]);
  return { wallet, orders: orders?.items ?? ([] as ArtistOrder[]), payouts, methods };
};

/** Newest activity first; money that still needs the artist's attention floats up. */
const ORDER_OF_STATE: Record<LedgerEntry['state'], number> = { available: 0, frozen: 1, requested: 2, on_hold: 3, paid: 4, cancelled: 5 };

export const EarningsPayoutsScreen: React.FC = () => {
  const { navigate, canGoBack, goBack } = useAppNavigation();
  const holdDays = useArtistSettingsStore((s) => s.settings?.payoutHoldDays ?? 7);
  const remote = useRemote(loadWallet, []);
  const [tab, setTab] = useState<WalletTab>('sales');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const data = remote.data;
  const wallet: Wallet | undefined = data?.wallet;

  const images = useMemo(() => {
    const map: Record<string, string | null | undefined> = {};
    for (const o of data?.orders ?? []) map[o.code] = o.artwork.imageUrl;
    return map;
  }, [data?.orders]);

  const titles = useMemo(() => {
    const map: Record<string, string> = {};
    for (const e of wallet?.entries ?? []) map[e.orderCode] = e.artworkTitle;
    return map;
  }, [wallet?.entries]);

  const entries = useMemo(
    () =>
      [...(wallet?.entries ?? [])].sort(
        (a, b) => ORDER_OF_STATE[a.state] - ORDER_OF_STATE[b.state] || (a.createdAt < b.createdAt ? 1 : -1),
      ),
    [wallet?.entries],
  );
  // Breakdown defaults to the biggest sale still on its way, like the design's Tree of Life example.
  const selected =
    entries.find((e) => e.id === selectedId) ??
    [...entries].filter((e) => e.state === 'on_hold').sort((a, b) => b.gross - a.gross)[0] ??
    entries[0];

  const b = wallet?.buckets;
  const account = wallet?.defaultPayoutMethod?.label;
  const available = b?.available ?? 0;
  const blocked = wallet?.payoutBlockedReason ?? (wallet && !wallet.canRequestPayout ? 'nothing_available' : null);

  let requestSub: string | undefined = account ? t('wallet.toAccount', { account }) : undefined;
  if (blocked === 'no_payout_method') requestSub = t('wallet.noAccount');
  else if (blocked === 'below_min_payout') requestSub = t('wallet.belowMinimum', { amount: formatINR(wallet?.minPayoutAmount ?? 0) });
  else if (blocked === 'payout_already_requested') requestSub = t('wallet.requestedSub');
  else if (blocked === 'nothing_available') requestSub = t('wallet.availableEmpty');

  const availableEntries = entries.filter((e) => e.state === 'available');

  return (
    <Screen
      refreshing={remote.refreshing}
      onRefresh={remote.refresh}
      header={
        <AppBar
          large
          title={t('wallet.title')}
          onBack={canGoBack ? goBack : undefined}
          backLabel={t('common.back')}
          right={<IconButton icon="receipt" label={t('wallet.statementsLink')} size={48} onPress={() => navigate('PayoutHistory')} />}
        />
      }
      contentStyle={{ gap: 14 }}
    >
      <LoadGate remote={remote}>
        {data && wallet && b ? (
          <>
            <KText variant="caption" style={{ marginTop: -6 }}>
              {t('wallet.subtitle')}
            </KText>

            {/* Client drawing: the two totals first. */}
            <View style={styles.totals} accessible accessibilityLabel={`${t('wallet.totalEarned')} ${formatINR(wallet.totalEarned)}. ${t('wallet.remaining')} ${formatINR(wallet.remainingPayments)}`}>
              <View style={{ flex: 1 }}>
                <KText variant="caption" color="onMaroon">
                  {t('wallet.totalEarned')}
                </KText>
                <KText style={styles.total} numberOfLines={1} adjustsFontSizeToFit>
                  {formatINR(wallet.totalEarned)}
                </KText>
              </View>
              <View style={styles.totalsRule} />
              <View style={{ flex: 1 }}>
                <KText variant="caption" color="onMaroon">
                  {t('wallet.remaining')}
                </KText>
                <KText style={[styles.total, { color: Colors.marigold }]} numberOfLines={1} adjustsFontSizeToFit>
                  {formatINR(wallet.remainingPayments)}
                </KText>
              </View>
            </View>

            <View style={styles.grid}>
              <View style={styles.gridRow}>
                <Bucket
                  n={1}
                  state="held"
                  title={t('wallet.onHold')}
                  amount={b.onHold}
                  sub={
                    b.upcoming > 0
                      ? `${t('wallet.onHoldSub', { days: holdDays })}. ${t('wallet.upcomingSub', { amount: formatINR(b.upcoming) })}`
                      : t('wallet.onHoldSub', { days: holdDays })
                  }
                />
                <Bucket
                  n={2}
                  state="released"
                  title={t('wallet.available')}
                  amount={b.available}
                  sub={b.available > 0 ? t('wallet.availableSub') : t('wallet.availableEmpty')}
                  hot={b.available > 0}
                />
              </View>
              <View style={styles.gridRow}>
                <Bucket
                  n={3}
                  state="requested"
                  title={t('wallet.requested')}
                  amount={b.requested}
                  sub={b.requested > 0 ? t('wallet.requestedSub') : t('wallet.requestedEmpty')}
                />
                <Bucket n={4} state="paid" title={t('wallet.paid')} amount={b.paidThisYear} sub={t('wallet.paidSub', { count: wallet.lifetimeSales })} />
              </View>
            </View>

            {b.frozen > 0 ? <Notice tone="bad" text={t('wallet.frozen', { amount: formatINR(b.frozen) })} /> : null}

            {notice ? <Notice tone="good" text={notice} /> : null}
            <Button
              title={t('wallet.requestPayout', { amount: formatINR(available) })}
              subtitle={requestSub}
              size="big"
              block
              disabled={!wallet.canRequestPayout && blocked !== 'no_payout_method'}
              variant={blocked === 'no_payout_method' ? 'secondary' : 'primary'}
              onPress={() => (blocked === 'no_payout_method' ? navigate('Profile') : setSheet(true))}
            />

            <Segmented<WalletTab>
              tall
              value={tab}
              onChange={setTab}
              options={[
                { key: 'sales', label: t('wallet.tabSales') },
                { key: 'payouts', label: t('wallet.tabPayouts') },
              ]}
              style={{ marginTop: 6 }}
            />

            {tab === 'sales' ? (
              entries.length ? (
                <>
                  <KText variant="h2" accessibilityRole="header">
                    {t('wallet.eachSale')}
                  </KText>
                  <View>
                    {entries.map((e, i) => (
                      <SaleRow
                        key={e.id}
                        entry={e}
                        image={images[e.orderCode]}
                        holdDays={holdDays}
                        selected={selected?.id === e.id && entries.length > 1}
                        last={i === entries.length - 1}
                        onPress={() => setSelectedId(e.id)}
                      />
                    ))}
                  </View>
                  {selected ? (
                    <>
                      <Breakdown entry={selected} />
                      {entries.length > 1 ? <KText variant="caption">{t('wallet.tapSale')}</KText> : null}
                    </>
                  ) : null}
                </>
              ) : (
                <EmptyState icon="wallet" title={t('wallet.eachSale')} body={t('wallet.noSales')} />
              )
            ) : (
              <>
                {data.payouts.length ? (
                  <Card flat padding={0} style={{ paddingHorizontal: 14 }}>
                    {data.payouts.slice(0, 5).map((p, i, arr) => (
                      <PayoutRow key={p.id} payout={p} titles={titles} last={i === arr.length - 1} />
                    ))}
                  </Card>
                ) : (
                  <EmptyState icon="bank" title={t('wallet.history')} body={t('wallet.payoutsEmpty')} />
                )}
                <Card flat padding={0}>
                  <RowLink
                    icon="receipt"
                    title={t('wallet.statementsLink')}
                    subtitle={t('wallet.statementsLinkSub')}
                    last
                    onPress={() => navigate('PayoutHistory')}
                  />
                </Card>
              </>
            )}

            <RequestPayoutSheet
              visible={sheet}
              amount={available}
              entries={availableEntries}
              methods={data.methods}
              defaultMethodId={wallet.defaultPayoutMethod?.id}
              onClose={() => setSheet(false)}
              onDone={(_payout, method) => {
                setSheet(false);
                setNotice(t('wallet.payoutRequested', { account: method?.label ?? account ?? '' }));
                remote.reload();
              }}
            />
          </>
        ) : null}
      </LoadGate>
    </Screen>
  );
};

const styles = StyleSheet.create({
  totals: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 14,
    backgroundColor: Colors.maroon,
    borderRadius: Radius.lg,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  totalsRule: { width: 1, backgroundColor: 'rgba(246,229,205,0.3)' },
  total: { ...font('serif', 600), fontSize: 28, lineHeight: 34, color: Colors.white },
  grid: { gap: 10 },
  gridRow: { flexDirection: 'row', gap: 10 },
});
