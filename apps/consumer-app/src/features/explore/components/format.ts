import { useEffect } from 'react';
import type { BuyerPricing } from '../../../../../../shared/src/api';
import { formatINR } from '../../../../../../shared/src/utils/format';
import { t } from '../../../i18n';
import { useCatalogStore } from '../../../store';

export { formatINR };

/** "Rajesh Kumar Jha" -> "Rajesh". */
export const firstName = (name?: string | null): string => (name ?? '').trim().split(/\s+/)[0] ?? '';

/** "22 × 30 in", or '' when the size is unknown. */
export const sizeText = (w?: number | null, h?: number | null): string =>
  w && h ? t('common.sizeInches', { w, h }) : '';

/** "Shipping included" or "Shipping ₹600, added at checkout". */
export const shippingText = (p: Pick<BuyerPricing, 'shippingMode' | 'shippingFee'>): string =>
  p.shippingMode === 'included' || !p.shippingFee
    ? t('common.shippingIncluded')
    : t('common.shippingAtCheckout', { amount: formatINR(p.shippingFee) });

/** Artwork price before GST (buyerPrice already includes GST). */
export const priceBeforeGst = (p: Pick<BuyerPricing, 'buyerPrice' | 'gstIncluded'>): number =>
  p.buyerPrice - p.gstIncluded;

/** Joins the non-empty parts with " · ". */
export const joinMeta = (...parts: (string | null | undefined | false)[]): string =>
  parts.filter((p): p is string => !!p).join(' · ');

/**
 * GST rate and damage window from /public/settings (loaded once by App.tsx).
 * Falls back to deriving the GST rate from a price when settings are not in yet.
 */
export function usePlatformRules(sample?: Pick<BuyerPricing, 'buyerPrice' | 'gstIncluded'> | null) {
  const settings = useCatalogStore((s) => s.settings);
  const load = useCatalogStore((s) => s.load);
  useEffect(() => {
    if (!settings) load();
  }, [settings, load]);

  let gstPercent = settings?.gstPercent;
  if (gstPercent == null && sample && sample.buyerPrice > sample.gstIncluded) {
    gstPercent = Math.round((sample.gstIncluded * 100) / (sample.buyerPrice - sample.gstIncluded));
  }
  return {
    settings,
    gstPercent: gstPercent ?? null,
    damageHours: settings?.damageWindowHours ?? null,
  };
}

/** Readable message from an ApiError or anything thrown. */
export const errorMessage = (err: unknown, fallback = t('common.errorGeneric')): string => {
  if (err && typeof err === 'object' && 'message' in err && typeof (err as any).message === 'string') {
    const m = (err as any).message as string;
    if (/network request failed|failed to fetch/i.test(m)) return t('common.errorNetwork');
    return m || fallback;
  }
  return fallback;
};
