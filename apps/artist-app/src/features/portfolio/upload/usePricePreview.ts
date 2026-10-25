import { useEffect, useMemo, useState } from 'react';
import { artistApi, type ArtistSettings, type PriceBreakdown, type ShippingMode } from '../../../../../../shared/src/api';

/**
 * Same formulas as the backend (API_CONTRACT "Money"): GST is added to the
 * price for the buyer, commission is taken on the price only. Rates come from
 * GET /artist/settings. Used only until the server preview answers.
 */
export const localBreakdown = (
  s: ArtistSettings,
  price: number,
  shippingMode: ShippingMode,
  widthIn?: number,
  heightIn?: number,
): PriceBreakdown => {
  const gst = Math.round((price * s.gstPercent) / 100);
  const commission = Math.round((price * s.commissionPercent) / 100);
  const longSide = Math.max(widthIn ?? 0, heightIn ?? 0);
  const sizeClass = longSide > s.smallMaxInches ? 'large' : 'small';
  const shippingFee = shippingMode === 'included' ? 0 : sizeClass === 'small' ? s.shippingSmall : s.shippingLarge;
  const buyerPrice = price + gst;
  return {
    price,
    gstPercent: s.gstPercent,
    gst,
    buyerPrice,
    shippingMode,
    sizeClass,
    shippingFee,
    total: buyerPrice + shippingFee,
    commissionPercent: s.commissionPercent,
    commission,
    artistNet: price - commission,
  };
};

/** Live A5 price breakdown: POST /artist/pricing/preview (debounced), with the settings-based figure meanwhile. */
export function usePricePreview(
  price: number | undefined,
  shippingMode: ShippingMode,
  widthIn: number | undefined,
  heightIn: number | undefined,
  settings: ArtistSettings | null,
) {
  const [remote, setRemote] = useState<PriceBreakdown | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!price || price <= 0) {
      setRemote(null);
      return;
    }
    let live = true;
    const id = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await artistApi.pricePreview({
          price,
          shippingMode,
          ...(widthIn ? { widthIn } : null),
          ...(heightIn ? { heightIn } : null),
        });
        if (live) setRemote(res);
      } catch {
        if (live) setRemote(null);
      } finally {
        if (live) setLoading(false);
      }
    }, 400);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [price, shippingMode, widthIn, heightIn]);

  const local = useMemo(
    () => (settings && price && price > 0 ? localBreakdown(settings, price, shippingMode, widthIn, heightIn) : null),
    [settings, price, shippingMode, widthIn, heightIn],
  );

  const fresh = remote && remote.price === price && remote.shippingMode === shippingMode ? remote : null;
  return { breakdown: fresh ?? local, updating: loading || (!!price && !fresh) };
}
