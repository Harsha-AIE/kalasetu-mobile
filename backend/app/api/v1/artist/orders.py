from typing import List
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.database import get_db
from app.api.deps import get_current_active_artist
from app.schemas.user import User
from app.schemas.order import Order, OrderStatusUpdate
from bson import ObjectId

router = APIRouter()


@router.get("", response_model=List[Order])
async def get_artist_sales_orders(
    current_user: User = Depends(get_current_active_artist),
    db=Depends(get_db)
):
    """
    Retrieve all orders placed for artworks owned by this artist.
    """
    cursor = db.orders.find({"artistId": str(current_user.id)})
    orders = await cursor.to_list(length=100)
    return [Order(**ord) for ord in orders]


@router.put("/{order_id}/status", response_model=Order)
async def update_order_dispatch_status(
    order_id: str,
    payload: OrderStatusUpdate,
    current_user: User = Depends(get_current_active_artist),
    db=Depends(get_db)
):
    """
    Update the tracking status of an order (e.g., dispatch, transit, delivery).
    Recalculates the tracking timeline milestones and marks preceding steps complete.
    """
    new_status = payload.status
    custom_timestamp = payload.timelineText

    try:
        order_query = {"_id": ObjectId(order_id), "artistId": str(current_user.id)}
    except Exception:
        order_query = {"id": order_id, "artistId": str(current_user.id)}

    order_doc = await db.orders.find_one(order_query)
    if not order_doc:
        # Fallback to string search
        order_doc = await db.orders.find_one({"id": order_id, "artistId": str(current_user.id)})
        if not order_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Order {order_id} not found or you are not authorized to edit it."
            )

    # Sequence list of statuses
    status_order = ["placed", "collected", "transit", "out_for_delivery", "delivered"]
    if new_status not in status_order:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status '{new_status}' provided."
        )

    current_idx = status_order.index(new_status)
    now_str = datetime.now().strftime("%b %d, %Y • %I:%M %p")

    # Update timeline steps
    timeline = order_doc.get("trackingTimeline", [])
    updated_timeline = []

    for step in timeline:
        step_status = step.get("status")
        if step_status not in status_order:
            updated_timeline.append(step)
            continue
            
        step_idx = status_order.index(step_status)

        if step_status == new_status:
            step["completed"] = True
            step["timestamp"] = custom_timestamp or now_str
        elif step_idx < current_idx:
            # Mark preceding steps as completed
            step["completed"] = True
            if "Pending" in step.get("timestamp", "") or not step.get("timestamp"):
                step["timestamp"] = now_str
        
        updated_timeline.append(step)

    # Perform DB Update
    await db.orders.update_one(
        {"_id": order_doc["_id"]},
        {
            "$set": {
                "status": new_status,
                "trackingTimeline": updated_timeline
            }
        }
    )

    updated_order_doc = await db.orders.find_one({"_id": order_doc["_id"]})
    return Order(**updated_order_doc)
