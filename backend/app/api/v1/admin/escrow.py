"""Escrow & payouts: the Raksha Ledger (D7).

Thin routes over services.ledger (BE-MONEY), which owns every transition and audits it:
- approve needs a UTR: requested -> paid ("Anita Rao approved payout ₹16,650 to Amit Chitrakar")
- reject: requested -> available, reason required
- freeze / release: manual escrow control with a reason
"""

from typing import Optional

from fastapi import APIRouter, Depends, Query
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import require_permission
from app.core.database import get_db
from app.core.permissions import Perm
from app.schemas.common import Page, ReasonInput
from app.schemas.ledger import EscrowSummary, LedgerEntry, LedgerState, Payout, PayoutApprove, PayoutStatus
from app.services import ledger

router = APIRouter()


@router.get("/escrow/summary", response_model=EscrowSummary)
async def escrow_summary(admin: dict = Depends(require_permission(Perm.escrow_view)), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await ledger.escrow_summary(db)


@router.get("/escrow/entries", response_model=Page[LedgerEntry], summary="Held entries and release dates")
async def list_entries(
    state: Optional[LedgerState] = None,
    artistId: Optional[str] = None,
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    admin: dict = Depends(require_permission(Perm.escrow_view)),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    items, total = await ledger.list_entries_page(db, state=state, artist_id=artistId, page=page, page_size=pageSize)
    return Page[LedgerEntry](items=items, total=total, page=page, pageSize=pageSize)


@router.post("/escrow/entries/{entry_id}/freeze", response_model=LedgerEntry)
async def freeze_entry(entry_id: str, payload: ReasonInput, admin: dict = Depends(require_permission(Perm.escrow_freeze)), db: AsyncIOMotorDatabase = Depends(get_db)):
    entry = await ledger.find_entry(db, entry_id)
    return ledger.entry_view(await ledger.freeze_entry(db, entry["orderId"], None, admin, payload.reason))


@router.post("/escrow/entries/{entry_id}/release", response_model=LedgerEntry, summary="Unfreeze")
async def release_entry(entry_id: str, payload: ReasonInput, admin: dict = Depends(require_permission(Perm.escrow_freeze)), db: AsyncIOMotorDatabase = Depends(get_db)):
    entry = await ledger.find_entry(db, entry_id)
    return ledger.entry_view(await ledger.unfreeze_entry(db, entry["orderId"], admin, payload.reason))


@router.get("/payouts", response_model=list[Payout])
async def list_payouts(status: Optional[PayoutStatus] = "requested", admin: dict = Depends(require_permission(Perm.escrow_view)), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await ledger.list_payouts(db, status=status)


@router.post("/payouts/{payout_id}/approve", response_model=Payout, summary="Mark paid with the transfer reference (UTR)")
async def approve_payout(payout_id: str, payload: PayoutApprove, admin: dict = Depends(require_permission(Perm.payouts_approve)), db: AsyncIOMotorDatabase = Depends(get_db)):
    return ledger.payout_view(await ledger.approve_payout(db, payout_id, payload.utr, admin))


@router.post("/payouts/{payout_id}/reject", response_model=Payout)
async def reject_payout(payout_id: str, payload: ReasonInput, admin: dict = Depends(require_permission(Perm.payouts_approve)), db: AsyncIOMotorDatabase = Depends(get_db)):
    return ledger.payout_view(await ledger.reject_payout(db, payout_id, payload.reason, admin))
