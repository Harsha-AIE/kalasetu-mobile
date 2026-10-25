import { formatDate, formatINR } from '../../../../../shared/src/utils/format';
import type { Artwork, ArtistOrder, MoneyChip as MoneyChipKind } from '../../../../../shared/src/api';
import type { MoneyState } from '../../../../../shared/src/ui';
import { t } from '../../i18n';

/** "10 am", "1:30 pm". */
export const shortTime = (iso?: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const h = d.getHours();
  const m = d.getMinutes();
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
};

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** "Pickup tomorrow, Sat 17 Oct" relative to the phone's date. */
export const pickupHeadline = (iso?: string | null): string | null => {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  const today = new Date();
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const date = formatDate(d, true);
  if (sameDay(d, today)) return t('dashboard.pickupToday', { date });
  if (sameDay(d, tomorrow)) return t('dashboard.pickupTomorrow', { date });
  return t('dashboard.pickupOn', { date });
};

export const pickupWindow = (order: ArtistOrder): string => {
  const from = shortTime(order.pickup?.windowStart);
  const to = shortTime(order.pickup?.windowEnd);
  return from && to ? t('dashboard.windowRange', { from, to }) : from;
};

/** API money chip -> UI kit chip state. */
export const moneyState = (chip?: MoneyChipKind | null): MoneyState => {
  switch (chip) {
    case 'held':
    case 'released':
    case 'requested':
    case 'paid':
    case 'frozen':
      return chip;
    default:
      return 'soon';
  }
};

export const moneyLabel = (state: MoneyState, amount?: number): string => {
  const word =
    state === 'held'
      ? t('money.held')
      : state === 'released'
        ? t('money.released')
        : state === 'requested'
          ? t('money.requested')
          : state === 'paid'
            ? t('money.paid')
            : state === 'frozen'
              ? t('money.frozen')
              : t('money.coming');
  return amount != null ? `${word} ${formatINR(amount)}` : word;
};

/** Front photo first, then any photo. */
export const coverOf = (artwork: Pick<Artwork, 'photos'>): string | undefined =>
  artwork.photos.find((p) => p.role === 'front')?.url ?? artwork.photos[0]?.url;

export const sizeText = (w?: number | null, h?: number | null): string | null =>
  w && h ? t('common.sizeInches', { w, h }) : null;
