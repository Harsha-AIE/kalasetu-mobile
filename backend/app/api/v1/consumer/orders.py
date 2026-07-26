from typing import List
from datetime import datetime
import random
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.database import get_db
from app.api.deps import get_current_active_consumer
from app.schemas.user import User
from app.schemas.order import Order, OrderCreate, TrackingStep
from bson import ObjectId

router = APIRouter()


@router.post("/place", response_model=Order)
async def place_order(
    payload: OrderCreate,
    current_user: User = Depends(get_current_active_consumer),
    db=Depends(get_db)
):
    """
    Checkout and place a new order for an artwork.
    Calculates shipping fees, creates tracking steps, and registers the transaction.
    """
    artwork_id = payload.artworkId

    # Find the artwork
    try:
        art_query = {"_id": ObjectId(artwork_id)}
    except Exception:
        art_query = {"id": artwork_id}

    artwork_doc = await db.artworks.find_one(art_query)
    if not artwork_doc:
        # Retry with standard id string
        artwork_doc = await db.artworks.find_one({"id": artwork_id})
        if not artwork_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Artwork {artwork_id} not found."
            )

    if not artwork_doc.get("inStock", True):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Artwork is out of stock."
        )

    # Calculate price + shipping
    subtotal = artwork_doc["price"]
    shipping_fee = 500 if subtotal > 30000 else 1000
    total_price = subtotal + shipping_fee

    # Setup Order attributes
    order_number = f"KS-{random.randint(1000, 9999)}"
    now = datetime.now()
    date_str = now.strftime("%b %d, %Y")
    time_str = now.strftime("%b %d, %Y • %I:%M %p")

    # Build standard tracking timeline
    timeline = [
        TrackingStep(status="placed", label="Order Placed", timestamp=time_str, completed=True),
        TrackingStep(status="collected", label="Artwork Collected from Artist", timestamp="Pending collection", completed=False),
        TrackingStep(status="transit", label="In Transit", timestamp="Pending dispatch", completed=False),
        TrackingStep(status="out_for_delivery", label="Out for Delivery", timestamp="Pending transit", completed=False),
        TrackingStep(status="delivered", label="Delivered", timestamp="Pending delivery", completed=False),
    ]

    new_order = {
        "orderNumber": order_number,
        "artworkId": artwork_id,
        "artworkTitle": artwork_doc["title"],
        "artworkImage": artwork_doc["image"],
        "artistName": artwork_doc["artistName"],
        "price": total_price,
        "date": date_str,
        "artistId": artwork_doc["artistId"],
        "consumerId": str(current_user.id),
        "status": "placed",
        "shippingAddress": payload.shippingAddress.model_dump(),
        "paymentMethod": payload.paymentMethod,
        "trackingTimeline": [step.model_dump() for step in timeline]
    }

    # Store order in DB
    result = await db.orders.insert_one(new_order)
    order_doc = await db.orders.find_one({"_id": result.inserted_id})

    # Mark artwork as out of stock and increase its sales
    await db.artworks.update_one(
        {"_id": artwork_doc["_id"]},
        {"$set": {"inStock": False}, "$inc": {"sales": 1}}
    )

    return Order(**order_doc)


@router.get("", response_model=List[Order])
async def get_consumer_orders(
    current_user: User = Depends(get_current_active_consumer),
    db=Depends(get_db)
):
    """
    Retrieve all orders placed by the currently logged-in consumer.
    """
    cursor = db.orders.find({"consumerId": str(current_user.id)})
    orders = await cursor.to_list(length=100)
    return [Order(**ord) for ord in orders]


@router.get("/{order_id}", response_model=Order)
async def get_consumer_order_by_id(
    order_id: str,
    current_user: User = Depends(get_current_active_consumer),
    db=Depends(get_db)
):
    """
    Retrieve details of a specific order by ID.
    """
    try:
        order_query = {"_id": ObjectId(order_id), "consumerId": str(current_user.id)}
    except Exception:
        order_query = {"id": order_id, "consumerId": str(current_user.id)}

    order_doc = await db.orders.find_one(order_query)
    if not order_doc:
        # Fallback search by ID string
        order_doc = await db.orders.find_one({"id": order_id, "consumerId": str(current_user.id)})
        if not order_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Order {order_id} not found."
            )
            
    return Order(**order_doc)
