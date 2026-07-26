from typing import List, Dict, Any
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.database import get_db
from app.api.deps import get_current_active_artist
from app.schemas.user import User
from app.schemas.finance import PayoutTransaction

router = APIRouter()


@router.get("/balance", response_model=Dict[str, Any])
async def get_artist_financial_ledger(
    current_user: User = Depends(get_current_active_artist),
    db=Depends(get_db)
):
    """
    Retrieve artist financial balances (available balance, pending balance) and transaction logs.
    """
    artist_id = str(current_user.id)

    # 1. Fetch all orders for this artist
    cursor = db.orders.find({"artistId": artist_id})
    orders = await cursor.to_list(length=100)

    # 2. Fetch all payout transactions
    payout_cursor = db.payouts.find({"artistId": artist_id})
    payout_docs = await payout_cursor.to_list(length=100)
    payouts = [PayoutTransaction(**p) for p in payout_docs]

    # Calculate balances based on order statuses
    delivered_revenue = 0.0
    pending_revenue = 0.0

    for order in orders:
        price = order.get("price", 0.0)
        # Apply 1.5% artist commission deduction
        commission = price * 0.015
        net_amount = price - commission

        if order.get("status") == "delivered":
            delivered_revenue += net_amount
        else:
            pending_revenue += net_amount

    # Deduct already withdrawn amounts
    total_withdrawn_and_pending = 0.0
    for p in payouts:
        # Amount here is net of commission
        total_withdrawn_and_pending += p.amount + p.commissionDeducted

    available_balance = max(0.0, delivered_revenue - total_withdrawn_and_pending)
    pending_balance = pending_revenue



    # Sort payouts newest first
    sorted_payouts = sorted(payouts, key=lambda x: x.date, reverse=True)

    return {
        "balance": available_balance,
        "pendingBalance": pending_balance,
        "transactions": sorted_payouts
    }


@router.post("/withdraw", response_model=PayoutTransaction)
async def withdraw_artist_funds(
    current_user: User = Depends(get_current_active_artist),
    db=Depends(get_db)
):
    """
    Withdraw available artist earnings. Creates a payout transaction.
    """
    artist_id = str(current_user.id)

    # Get current balance details
    ledger = await get_artist_financial_ledger(current_user=current_user, db=db)
    available_balance = ledger["balance"]

    if available_balance <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Insufficient balance. Available balance must be greater than 0."
        )

    # Calculate commission (1.5% flat)
    commission = round(available_balance * 0.015, 2)
    net_payout = round(available_balance - commission, 2)

    new_payout = {
        "artistId": artist_id,
        "amount": net_payout,
        "date": datetime.now().strftime("%b %d, %Y"),
        "status": "pending",
        "commissionDeducted": commission
    }

    result = await db.payouts.insert_one(new_payout)
    payout_doc = await db.payouts.find_one({"_id": result.inserted_id})

    # Return payout transaction detail
    return PayoutTransaction(**payout_doc)
