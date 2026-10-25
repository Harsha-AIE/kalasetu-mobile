import type { MoneyChip as MoneyChipValue, OrderStatus, OrderStep } from '../types/api';
import type { MoneyState } from './Chips';
import type { IconName } from './icons/paths';
import type { TimelineStep } from './Timeline';

/** Default English chip text for each API money chip. */
export const MONEY_CHIP_LABEL: Record<MoneyChipValue, string> = {
  held: 'Held',
  released: 'Released',
  requested: 'Requested',
  paid: 'Paid',
  frozen: 'Frozen',
  refunded: 'Refunded',
  cancelled: 'Cancelled',
};

/** API money chip -> MoneyChip component state. */
export const toMoneyState = (chip: MoneyChipValue | null | undefined): MoneyState => {
  switch (chip) {
    case 'held':
    case 'released':
    case 'requested':
    case 'paid':
    case 'frozen':
      return chip;
    case 'refunded':
      return 'paid';
    default:
      return 'soon';
  }
};

/** Icon in the timeline dot for each order status. */
export const ORDER_STEP_ICON: Record<OrderStatus, IconName> = {
  placed: 'receipt',
  pickup_scheduled: 'calendar',
  ready_for_pickup: 'package',
  in_transit: 'truck',
  out_for_delivery: 'map',
  delivered: 'package',
  completed: 'bank',
  damage_claim: 'alert',
  cancelled: 'x',
};

/**
 * Turns API order steps into <Timeline> steps. `moneyLabel` lets a screen
 * write its own chip text (e.g. "Held ₹15,750"); it defaults to the chip name.
 */
export function orderStepsToTimeline(
  steps: OrderStep[],
  options: { moneyLabel?: (step: OrderStep) => string | null; body?: (step: OrderStep) => string | null } = {},
): TimelineStep[] {
  return steps.map((s) => {
    const label = s.moneyChip ? options.moneyLabel?.(s) ?? MONEY_CHIP_LABEL[s.moneyChip] : null;
    return {
      key: s.status,
      title: s.label,
      body: options.body ? options.body(s) ?? undefined : s.note ?? undefined,
      state: s.done ? 'done' : s.current ? 'now' : 'future',
      icon: ORDER_STEP_ICON[s.status],
      money: s.moneyChip && label ? { state: toMoneyState(s.moneyChip), label } : undefined,
    };
  });
}
