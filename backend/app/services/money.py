"""All money math lives here. Integer rupees in, integer rupees out.

Rules (BUILD_PLAN decisions 3-6):
- GST (default 5%) is added on top of the artist's price: buyerPrice = price + gst.
- Shipping is either included in the price (fee 0) or added at checkout:
  small (longest side <= smallMaxInches) or large, at the configured rates. No GST and no
  commission on shipping.
- Commission (default 10%) is taken once, on the artist's price only.
  artistNet = price - commission.
- Orders snapshot their breakdown at checkout, so later settings changes never alter them.

Rounding is half-up to whole rupees.
"""

from datetime import datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal
from typing import Iterable, Optional

from app.schemas.artwork import BuyerPricing, PriceBreakdown
from app.schemas.settings import PlatformSettings


def percent_of(amount: int, percent: float) -> int:
    value = Decimal(amount) * Decimal(str(percent)) / Decimal(100)
    return int(value.quantize(Decimal(1), rounding=ROUND_HALF_UP))


def size_class(width_in: Optional[float], height_in: Optional[float], s: PlatformSettings) -> str:
    longest = max(width_in or 0, height_in or 0)
    return "small" if longest <= s.smallMaxInches else "large"


def shipping_fee(shipping_mode: str, width_in: Optional[float], height_in: Optional[float], s: PlatformSettings) -> int:
    if shipping_mode == "included":
        return 0
    return s.shippingSmall if size_class(width_in, height_in, s) == "small" else s.shippingLarge


def gst_amount(price: int, s: PlatformSettings) -> int:
    return percent_of(price, s.gstPercent)


def commission_amount(price: int, commission_percent: float) -> int:
    return percent_of(price, commission_percent)


def commission_invoice_gst(commission: int, s: PlatformSettings) -> int:
    """GST charged on KalaSetu's commission invoice to the artist (a service, separate from the sale GST)."""
    return percent_of(commission, s.commissionGstPercent)


def price_breakdown(
    price: int,
    shipping_mode: str,
    width_in: Optional[float],
    height_in: Optional[float],
    s: PlatformSettings,
) -> PriceBreakdown:
    gst = gst_amount(price, s)
    fee = shipping_fee(shipping_mode, width_in, height_in, s)
    commission = commission_amount(price, s.commissionPercent)
    return PriceBreakdown(
        price=price,
        gstPercent=s.gstPercent,
        gst=gst,
        buyerPrice=price + gst,
        shippingMode=shipping_mode,
        sizeClass=size_class(width_in, height_in, s),
        shippingFee=fee,
        total=price + gst + fee,
        commissionPercent=s.commissionPercent,
        commission=commission,
        artistNet=price - commission,
    )


def buyer_pricing(breakdown: PriceBreakdown, previous_price: Optional[int] = None, s: Optional[PlatformSettings] = None) -> BuyerPricing:
    """Strip the commission for buyer-facing responses."""
    previous_buyer = None
    if previous_price and s and previous_price > breakdown.price:
        previous_buyer = previous_price + gst_amount(previous_price, s)
    return BuyerPricing(
        buyerPrice=breakdown.buyerPrice,
        gstIncluded=breakdown.gst,
        shippingMode=breakdown.shippingMode,
        shippingFee=breakdown.shippingFee,
        total=breakdown.total,
        previousBuyerPrice=previous_buyer,
    )


def artwork_breakdown(artwork: dict, s: PlatformSettings) -> Optional[PriceBreakdown]:
    """Breakdown for a raw artwork document, or None while it has no price yet."""
    if artwork.get("price") is None:
        return None
    return price_breakdown(
        int(artwork["price"]),
        artwork.get("shippingMode") or "included",
        artwork.get("widthIn"),
        artwork.get("heightIn"),
        s,
    )


def hold_until(delivered_at: datetime, s: PlatformSettings) -> datetime:
    return delivered_at + timedelta(days=s.payoutHoldDays)


def damage_window_ends(delivered_at: datetime, s: PlatformSettings) -> datetime:
    return delivered_at + timedelta(hours=s.damageWindowHours)


def sum_amounts(entries: Iterable[dict], key: str = "amount") -> int:
    return sum(int(e.get(key) or 0) for e in entries)


def format_inr(amount: int) -> str:
    """Indian digit grouping: 192300 -> "₹1,92,300"."""
    sign = "-" if amount < 0 else ""
    digits = str(abs(int(amount)))
    if len(digits) > 3:
        head, tail = digits[:-3], digits[-3:]
        groups = []
        while len(head) > 2:
            groups.insert(0, head[-2:])
            head = head[:-2]
        if head:
            groups.insert(0, head)
        digits = ",".join(groups + [tail])
    return f"{sign}₹{digits}"


def to_paise(amount: int) -> int:
    """Razorpay amounts are in paise. Rupees are always whole, so this is exact."""
    return int(amount) * 100


def from_paise(paise: int) -> int:
    """Paise back to whole rupees (half-up), for webhook amounts."""
    value = Decimal(int(paise)) / Decimal(100)
    return int(value.quantize(Decimal(1), rounding=ROUND_HALF_UP))


def line_total(breakdown: dict) -> int:
    """What the buyer paid for one order line (buyer price incl. GST + shipping)."""
    return int(breakdown.get("total") or 0)


def remaining_payable(total_earned: int, paid: int) -> int:
    """Client figure "Remaining payments": everything earned that has not reached the bank yet."""
    return max(int(total_earned) - int(paid), 0)
