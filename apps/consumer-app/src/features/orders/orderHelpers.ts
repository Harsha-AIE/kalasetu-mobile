import type { ConsumerOrder, OrderStatus, OrderStep, PaymentMethod } from '../../../../../shared/src/api';
import type { StatusTone } from '../../../../../shared/src/theme/colors';
import type { IconName } from '../../../../../shared/src/ui';
import { ORDER_STEP_ICON } from '../../../../../shared/src/ui';
import { formatDate, formatINR, formatTime } from '../../../../../shared/src/utils/format';
import { t } from '../../i18n';

/** "Rajesh Kumar Jha" -> "Rajesh". */
export const firstName = (name?: string | null): string => (name ?? '').trim().split(/\s+/)[0] ?? '';

/** Badge tone for each order status. */
export const STATUS_TONE: Record<OrderStatus, StatusTone> = {
  placed: 'placed',
  pickup_scheduled: 'placed',
  ready_for_pickup: 'placed',
  in_transit: 'transit',
  out_for_delivery: 'transit',
  delivered: 'verified',
  completed: 'verified',
  damage_claim: 'rejected',
  cancelled: 'rejected',
};

export const statusIcon = (status: OrderStatus): IconName => ORDER_STEP_ICON[status];

export const statusLabel = (order: Pick<ConsumerOrder, 'status' | 'statusLabel'>): string =>
  t(`orders.status.${order.status}` as 'orders.status.placed') || order.statusLabel;

export const paymentMethodLabel = (method?: PaymentMethod | null): string => {
  switch (method) {
    case 'upi':
      return t('orders.methodUpi');
    case 'card':
      return t('orders.methodCard');
    case 'netbanking':
      return t('orders.methodNetbanking');
    default:
      return t('orders.methodRazorpay');
  }
};

/** Orders that are still on their way (or waiting on a claim). */
export const isActiveOrder = (o: ConsumerOrder) => !['completed', 'cancelled'].includes(o.status);

/**
 * Title for a timeline step. The first step and the current step show date and
 * time ("Placed · Mon 12 Oct, 10:24 am"); other finished steps show the date only.
 */
export const stepTitle = (step: OrderStep, index: number): string => {
  if (!step.at || !(step.done || step.current)) return step.label;
  const date = formatDate(step.at, true);
  const withTime = index === 0 || step.current;
  return withTime ? `${step.label} · ${date}, ${formatTime(step.at)}` : `${step.label} · ${date}`;
};

/**
 * Money chip text for a tracking step (Paisa Kahan Hai). Mirrors C10:
 * Held ₹X on the first step, "Still held" while in transit, then what happens
 * to the money at delivery and release.
 */
export const stepMoneyLabel = (order: ConsumerOrder, step: OrderStep, holdDays: number): string | null => {
  if (!step.moneyChip) return null;
  const amount = formatINR(order.pricing.total);
  if (step.moneyChip === 'frozen') return t('tracking.moneyFrozen', { amount });
  if (step.moneyChip === 'refunded') return t('tracking.moneyRefunded', { amount });
  if (step.moneyChip === 'cancelled') return t('tracking.moneyCancelled');
  const future = !step.done && !step.current;
  switch (step.status) {
    case 'placed':
      return t('tracking.moneyHeld', { amount });
    case 'out_for_delivery':
      return future ? t('tracking.moneyUntilDelivered') : t('tracking.moneyStillHeld');
    case 'delivered':
      return t('tracking.moneyHoldDays', { days: holdDays });
    case 'completed':
      if (future) return t('tracking.moneyReleaseThenPaid');
      return step.moneyChip === 'paid' ? t('tracking.moneyPaid') : t('tracking.moneyReleased');
    default:
      return t('tracking.moneyStillHeld');
  }
};

/** Hours left in the damage window, rounded up. 0 once closed or unknown. */
export const hoursLeft = (endsAt: string | null | undefined, now: number): number => {
  if (!endsAt) return 0;
  const ms = new Date(endsAt).getTime() - now;
  if (isNaN(ms) || ms <= 0) return 0;
  return Math.ceil(ms / 3_600_000);
};

/** "Sat 17 Oct, 5:42 pm" */
export const dateTime = (iso?: string | null): string =>
  iso ? `${formatDate(iso, true)}, ${formatTime(iso)}` : '';

/** Readable message from any thrown value. */
export const errorMessage = (err: unknown): string => {
  if (err && typeof err === 'object' && 'message' in err && typeof (err as any).message === 'string') {
    const msg = (err as any).message as string;
    if (/network request failed|failed to fetch/i.test(msg)) return t('common.errorNetwork');
    return msg;
  }
  return t('common.errorGeneric');
};
