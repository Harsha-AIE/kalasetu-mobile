"""Admin dashboard (D1) and reports.

KPIs follow DATA.md "Admin data". Every figure is computed from the collections; the seed may
add a `demo_baseline` document (see services.admin_views.demo_baseline) so the demo matches the
design's platform-wide totals. A real deployment has no baseline.
"""

from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, Query
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import require_permission
from app.core.database import get_db
from app.core.permissions import Perm
from app.models.base import utcnow
from app.schemas.order import ORDER_STATUS_LABELS, Invoice
from app.schemas.views import AdminDashboard, AttentionItem, Kpi, SalesReport, SeriesPoint
from app.services.admin_views import demo_baseline, fmt_day, fmt_slot, month_start, to_ist
from app.services.money import format_inr
from app.services import orders as order_service
from app.services.site_queries import QUEUE_FILTER, verification_queue_docs, waitlist_stats
from app.services.users import verification_view

router = APIRouter()

PENDING_VERIFICATION = QUEUE_FILTER


async def _sum(db: AsyncIOMotorDatabase, coll: str, match: dict, field: str) -> tuple[int, int]:
    rows = await db[coll].aggregate([{"$match": match}, {"$group": {"_id": None, "n": {"$sum": 1}, "total": {"$sum": f"${field}"}}}]).to_list(1)
    return (int(rows[0]["n"]), int(rows[0]["total"] or 0)) if rows else (0, 0)


async def live_figures(db: AsyncIOMotorDatabase) -> dict:
    """The raw numbers behind the D1 KPIs, without any baseline. The seed uses this too."""
    start = month_start()
    month_orders = {"createdAt": {"$gte": start}, "status": {"$ne": "cancelled"}}
    held_n, held = await _sum(db, "ledger_entries", {"state": {"$in": ["on_hold", "frozen"]}}, "amount")
    frozen_n, frozen = await _sum(db, "ledger_entries", {"state": "frozen"}, "amount")
    pay_n, pay_total = await _sum(db, "payouts", {"status": "requested"}, "amount")
    orders_n, gross = await _sum(db, "orders", month_orders, "pricing.price")
    pipeline: dict[str, int] = {}
    async for row in db.orders.aggregate([{"$match": {"createdAt": {"$gte": start}}}, {"$group": {"_id": "$status", "n": {"$sum": 1}}}]):
        pipeline[row["_id"]] = row["n"]
    daily: dict[str, dict] = {}
    async for o in db.orders.find(month_orders, {"createdAt": 1, "pricing.price": 1}):
        key = to_ist(o["createdAt"]).date().isoformat()
        d = daily.setdefault(key, {"orders": 0, "gross": 0})
        d["orders"] += 1
        d["gross"] += int((o.get("pricing") or {}).get("price") or 0)
    return {
        "heldInEscrow": held,
        "frozen": frozen,
        "frozenCount": frozen_n,
        "payoutRequests": pay_n,
        "payoutTotal": pay_total,
        "openTickets": await db.support_tickets.count_documents({"status": {"$in": ["open", "replied"]}}),
        "openClaims": await db.damage_claims.count_documents({"status": "open"}),
        "pendingVerification": await db.users.count_documents(PENDING_VERIFICATION),
        "verifiedArtists": await db.users.count_documents({"role": "artist", "artistProfile.verification.status": "verified"}),
        "liveArtworks": await db.artworks.count_documents({"status": "live"}),
        "ordersThisMonth": orders_n,
        "grossThisMonth": gross,
        "pipeline": pipeline,
        "salesDaily": daily,
    }


@router.get("/dashboard", response_model=AdminDashboard)
async def dashboard(admin: dict = Depends(require_permission(Perm.dashboard_view)), db: AsyncIOMotorDatabase = Depends(get_db)):
    f = await live_figures(db)
    base = await demo_baseline(db)
    add = base.get("kpis") or {}
    for key in ("heldInEscrow", "verifiedArtists", "liveArtworks", "ordersThisMonth", "grossThisMonth"):
        f[key] += int(add.get(key) or 0)
    wl = await waitlist_stats(db)
    now_local = to_ist(utcnow())
    month = f"{now_local:%B}"

    kpis = [
        Kpi(key="heldInEscrow", label="Held in escrow", value=f["heldInEscrow"], display=format_inr(f["heldInEscrow"]), hint=f"Includes {format_inr(f['frozen'])} frozen" if f["frozen"] else None),
        Kpi(key="payoutRequests", label="Payout requests", value=f["payoutRequests"], display=str(f["payoutRequests"]), hint=f"{format_inr(f['payoutTotal'])} waiting for approval"),
        Kpi(key="openTickets", label="Open support tickets", value=f["openTickets"], display=str(f["openTickets"]), hint=f"{f['openClaims']} damage claim{'s' if f['openClaims'] != 1 else ''}, urgent" if f["openClaims"] else None),
        Kpi(key="pendingVerification", label="Pending verification", value=f["pendingVerification"], display=str(f["pendingVerification"]), hint="Verification Desk queue"),
        Kpi(
            key="waitlist",
            label="Waitlist",
            value=wl.total,
            display=str(wl.total),
            hint=(f"{wl.weekGrowthPercent:+.0f}% this week · " if wl.weekGrowthPercent is not None else "") + f"{wl.artists} artists · {wl.buyers} buyers",
        ),
        Kpi(key="verifiedArtists", label="Verified artists", value=f["verifiedArtists"], display=str(f["verifiedArtists"]), hint="Passports issued"),
        Kpi(key="liveArtworks", label="Live artworks", value=f["liveArtworks"], display=str(f["liveArtworks"]), hint="All one-of-a-kind"),
        Kpi(key="ordersThisMonth", label=f"Orders in {month}", value=f["ordersThisMonth"], display=str(f["ordersThisMonth"]), hint=f"1 to {now_local.day} {now_local:%b}"),
        Kpi(key="grossThisMonth", label=f"{month} gross sales", value=f["grossThisMonth"], display=format_inr(f["grossThisMonth"]), hint="Before commission"),
    ]

    attention: list[AttentionItem] = []
    async for c in db.damage_claims.find({"status": "open"}).sort("openedAt", 1):
        attention.append(
            AttentionItem(
                kind="claim",
                severity="urgent",
                title=f"{c.get('ticketCode')} · Damage claim on {c.get('orderCode')}",
                detail=f"{c.get('buyerName')}, {len(c.get('photoUrls') or [])} photos, opened {fmt_day(c.get('openedAt'))} · Frozen {format_inr(c.get('frozenAmount') or 0)}",
                actionLabel="Review",
                link=f"/admin/orders/{c.get('orderCode')}",
            )
        )
    if f["payoutRequests"]:
        names = [p.get("artistName", "").split(" ")[0] async for p in db.payouts.find({"status": "requested"}, {"artistName": 1}).sort("requestedAt", 1)]
        attention.append(
            AttentionItem(
                kind="payouts",
                severity="normal",
                title=f"{f['payoutRequests']} payout request{'s' if f['payoutRequests'] != 1 else ''}",
                detail=f"{format_inr(f['payoutTotal'])} · {', '.join(n for n in names if n)}",
                actionLabel="Approve",
                link="/admin/escrow",
            )
        )
    if f["pendingVerification"]:
        queue = await verification_queue_docs(db, limit=1)
        detail = ""
        if queue:
            v = verification_view((queue[0].get("artistProfile") or {}).get("verification"))
            detail = f"{queue[0].get('name')} is {v.checksDone} of 5 checks done"
        attention.append(
            AttentionItem(
                kind="verification",
                severity="normal",
                title=f"{f['pendingVerification']} artist{'s' if f['pendingVerification'] != 1 else ''} awaiting verification",
                detail=detail,
                actionLabel="Open desk",
                link="/admin/verification",
            )
        )
    soon = utcnow() + timedelta(hours=48)
    async for o in db.orders.find({"status": "pickup_scheduled", "pickup.windowStart": {"$lte": soon}}).sort("pickup.windowStart", 1).limit(5):
        pk = o.get("pickup") or {}
        attention.append(
            AttentionItem(
                kind="pickup",
                severity="normal",
                title=f"{o.get('code')} · pickup {fmt_slot(pk.get('windowStart'), None).split(',')[0]}",
                detail=f"{fmt_slot(pk.get('windowStart'), pk.get('windowEnd'))} · {o.get('artistName')}",
                actionLabel="Track",
                link=f"/admin/orders/{o.get('code')}",
            )
        )
    in_review = await db.artworks.count_documents({"status": "pending_review"})
    if in_review:
        attention.append(
            AttentionItem(
                kind="artwork_review",
                severity="normal",
                title=f"{in_review} artwork{'s' if in_review != 1 else ''} waiting for review",
                detail="Check photos, details and the price-sanity flag before they go live",
                actionLabel="Review",
                link="/admin/artworks?status=pending_review",
            )
        )
    async for t in db.support_tickets.find({"priority": "urgent", "status": {"$in": ["open", "replied"]}, "category": {"$ne": "damage"}}).limit(3):
        attention.append(
            AttentionItem(kind="ticket", severity="urgent", title=f"{t.get('code')} · {t.get('subject')}", detail=f"{t.get('requesterName')} · opened {fmt_day(t.get('createdAt'))}", actionLabel="Open", link=f"/admin/support/{t.get('code')}")
        )

    pipeline = dict(f["pipeline"])
    for status, extra in (base.get("pipeline") or {}).items():
        pipeline[status] = pipeline.get(status, 0) + int(extra)
    pipeline = {s: pipeline[s] for s in ORDER_STATUS_LABELS if pipeline.get(s)}

    # Waitlist: 8 weekly buckets ending today (value = artists, secondary = buyers).
    today = to_ist(utcnow()).replace(hour=23, minute=59, second=59)
    weekly: list[SeriesPoint] = []
    for i in range(7, -1, -1):
        end = today - timedelta(days=7 * i)
        start = end - timedelta(days=7)
        rng = {"$gt": start, "$lte": end}
        artists = await db.waitlist.count_documents({"type": "artist", "createdAt": rng})
        buyers = await db.waitlist.count_documents({"type": "buyer", "createdAt": rng})
        weekly.append(SeriesPoint(label=f"{(start + timedelta(days=1)).day} {(start + timedelta(days=1)):%b}", value=artists, secondary=buyers))

    daily = dict(f["salesDaily"])
    for day, extra in (base.get("salesDaily") or {}).items():
        d = daily.setdefault(day, {"orders": 0, "gross": 0})
        d["orders"] += int(extra.get("orders") or 0)
        d["gross"] += int(extra.get("gross") or 0)
    sales: list[SeriesPoint] = []
    cumulative = 0
    first = to_ist(month_start()).date()
    for n in range(now_local.day):
        day = first + timedelta(days=n)
        d = daily.get(day.isoformat(), {"orders": 0, "gross": 0})
        cumulative += d["gross"]
        sales.append(SeriesPoint(label=f"{day.day} {day:%b}", value=d["orders"], secondary=cumulative))

    sources: list[SeriesPoint] = []
    labels = {"instagram": "Instagram", "whatsapp": "WhatsApp", "referral": "Artist referrals", "search": "Search"}
    async for row in db.waitlist.aggregate([{"$group": {"_id": "$source", "n": {"$sum": 1}}}, {"$sort": {"n": -1}}]):
        sources.append(SeriesPoint(label=labels.get(row["_id"], (row["_id"] or "Other").capitalize()), value=row["n"]))

    return AdminDashboard(
        kpis=kpis,
        attention=attention,
        pipeline=pipeline,
        waitlistWeekly=weekly,
        salesDaily=sales,
        waitlistSources=sources,
        navCounts={"verification": f["pendingVerification"], "payouts": f["payoutRequests"], "support": f["openTickets"]},
    )


@router.get("/reports/sales", response_model=SalesReport)
async def sales_report(
    fromDate: Optional[datetime] = Query(None, alias="from"),
    toDate: Optional[datetime] = Query(None, alias="to"),
    admin: dict = Depends(require_permission(Perm.analytics_view)),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    start = fromDate or month_start()
    end = toDate or utcnow()
    totals = {"orders": 0, "gross": 0, "commission": 0, "gst": 0, "shipping": 0}
    daily: dict[str, list[int]] = {}
    forms: dict[str, int] = {}
    async for o in db.orders.find({"createdAt": {"$gte": start, "$lte": end}, "status": {"$ne": "cancelled"}}):
        p = o.get("pricing") or {}
        price = int(p.get("price") or 0)
        totals["orders"] += 1
        totals["gross"] += price
        totals["commission"] += int(p.get("commission") or 0)
        totals["gst"] += int(p.get("gst") or 0)
        totals["shipping"] += int(p.get("shippingFee") or 0)
        key = to_ist(o["createdAt"]).date().isoformat()
        d = daily.setdefault(key, [0, 0])
        d[0] += 1
        d[1] += price
        form = (o.get("artwork") or {}).get("artForm") or "Other"
        forms[form] = forms.get(form, 0) + price
    return SalesReport(
        fromDate=start,
        toDate=end,
        orders=totals["orders"],
        gross=totals["gross"],
        commission=totals["commission"],
        gstCollected=totals["gst"],
        shippingCollected=totals["shipping"],
        averageOrder=round(totals["gross"] / totals["orders"]) if totals["orders"] else 0,
        daily=[SeriesPoint(label=k, value=v[0], secondary=v[1]) for k, v in sorted(daily.items())],
        byArtForm=[SeriesPoint(label=k, value=v) for k, v in sorted(forms.items(), key=lambda kv: -kv[1])],
    )


@router.get("/reports/gst", response_model=list[Invoice], summary="GST purchase invoices for orders placed in a month")
async def gst_report(
    month: str = Query(pattern=r"^\d{4}-(0[1-9]|1[0-2])$"),
    admin: dict = Depends(require_permission(Perm.analytics_view)),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    year, mon = (int(x) for x in month.split("-"))
    start = datetime(year, mon, 1).replace(tzinfo=to_ist(utcnow()).tzinfo)
    end = datetime(year + (mon == 12), mon % 12 + 1, 1).replace(tzinfo=start.tzinfo)
    return [await order_service.purchase_invoice(db, o) async for o in db.orders.find({"createdAt": {"$gte": start, "$lt": end}, "status": {"$ne": "cancelled"}}).sort("createdAt", 1)]
