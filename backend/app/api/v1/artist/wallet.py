"""Wallet "Paisa Kahan Hai" (A9), payouts (A10), statements and the dashboard (A3). OWNER: BE-MONEY.

Logic in app/services/ledger.py. Every read releases due holds first (release on read).
PDF routes answer 501 `pdf_unavailable` until ReportLab is installed (see services/documents.py).
"""

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Path, status
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_current_artist
from app.core.database import get_db
from app.core.errors import not_found
from app.schemas.ledger import LedgerEntry, LedgerState, Payout, PayoutRequestInput, Statement, Wallet
from app.schemas.order import Invoice
from app.schemas.views import ArtistDashboard, DashboardTiles
from app.services import catalog, documents, ledger
from app.services import orders as order_service
from app.services.settings import get_settings
from app.services.users import first_name, is_verified_artist, verification_view

router = APIRouter()

MONTH = Path(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
_FAR = datetime.max.replace(tzinfo=timezone.utc)


@router.get("/dashboard", response_model=ArtistDashboard, summary="A3 dashboard")
async def dashboard(artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    artist_id = str(artist["_id"])
    s = await get_settings(db)
    wallet = await ledger.wallet_view(db, artist)
    orders = await order_service.artist_order_list(db, artist)
    pickups = [o for o in orders.items if o.status in ("placed", "pickup_scheduled", "ready_for_pickup")]
    pickups.sort(key=lambda o: o.pickup.windowStart or _FAR)
    stats = catalog.artist_stats(artist)
    live_docs = await db.artworks.find({"artistId": catalog.id_in(artist_id), "status": "live"}).sort("createdAt", -1).to_list(12)
    story = await catalog.story_view(db, artist_id)
    next_chapter = next((c.key for c in story.chapters if c.status != "published"), None)
    return ArtistDashboard(
        greetingName=first_name(artist.get("name")),
        tiles=DashboardTiles(
            verified=is_verified_artist(artist),
            listings=await db.artworks.count_documents({"artistId": catalog.id_in(artist_id), "status": "live"}),
            rating=float(stats.get("rating") or 0),
            reviewCount=int(stats.get("reviewCount") or 0),
        ),
        verification=verification_view((artist.get("artistProfile") or {}).get("verification")),
        todayTask=pickups[0] if pickups else None,
        wallet=wallet.buckets,
        totalEarned=wallet.totalEarned,
        remainingPayments=wallet.remainingPayments,
        storyProgressPercent=story.progressPercent,
        nextStoryChapter=next_chapter,
        recentOrders=orders.items[:5],
        artworks=[catalog.artwork_view(d, s) for d in live_docs],
    )


@router.get("/wallet", response_model=Wallet)
async def get_wallet(artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await ledger.wallet_view(db, artist)


@router.get("/wallet/entries", response_model=list[LedgerEntry])
async def list_entries(state: Optional[LedgerState] = None, artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await ledger.list_entries(db, str(artist["_id"]), state)


@router.post("/payouts", response_model=Payout, status_code=status.HTTP_201_CREATED, summary="Request payout")
async def request_payout(payload: PayoutRequestInput, artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    return ledger.payout_view(await ledger.request_payout(db, artist, payload.payoutMethodId))


@router.get("/payouts", response_model=list[Payout], summary="Payout history with UTR")
async def list_payouts(artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await ledger.list_payouts(db, artist_id=str(artist["_id"]))


async def _own_payout(db: AsyncIOMotorDatabase, artist: dict, payout_id: str) -> dict:
    doc = await ledger.get_payout_doc(db, payout_id)
    if str(doc["artistId"]) != str(artist["_id"]):
        raise not_found("Payout")
    return doc


@router.get("/payouts/{payout_id}", response_model=Payout, summary="Payout receipt")
async def get_payout(payout_id: str, artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    return ledger.payout_view(await _own_payout(db, artist, payout_id))


@router.get("/payouts/{payout_id}/receipt.pdf", response_class=Response, summary="Payout receipt PDF (501 pdf_unavailable without ReportLab)")
async def get_payout_pdf(payout_id: str, artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    p = ledger.payout_view(await _own_payout(db, artist, payout_id))
    return Response(documents.payout_receipt_pdf(p), media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="payout-{p.id}.pdf"'})


@router.get("/statements", response_model=list[str], summary="Months with activity, newest first")
async def list_statement_months(artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await ledger.statement_months(db, str(artist["_id"]))


@router.get("/statements/{month}", response_model=Statement)
async def get_statement(month: str = MONTH, artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await ledger.statement_view(db, str(artist["_id"]), month, pdf_available=documents.pdf_available())


@router.get("/statements/{month}/pdf", response_class=Response, summary="Statement PDF (501 pdf_unavailable without ReportLab)")
async def get_statement_pdf(month: str = MONTH, artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    st = await ledger.statement_view(db, str(artist["_id"]), month)
    return Response(documents.statement_pdf(st, artist.get("name") or ""), media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="statement-{month}.pdf"'})


@router.get("/statements/{month}/commission-invoice", response_model=Invoice)
async def get_commission_invoice(month: str = MONTH, artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await ledger.commission_invoice(db, artist, month)


@router.get("/statements/{month}/commission-invoice/pdf", response_class=Response, summary="Commission GST invoice PDF (501 pdf_unavailable without ReportLab)")
async def get_commission_invoice_pdf(month: str = MONTH, artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    inv = await ledger.commission_invoice(db, artist, month)
    return Response(documents.invoice_pdf(inv), media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="{inv.invoiceNumber}.pdf"'})
