from fastapi import APIRouter
from app.api.v1.consumer import auth as consumer_auth, explore, orders as consumer_orders, reviews
from app.api.v1.artist import auth as artist_auth, dashboard, portfolio, orders as artist_orders, finance, support
from app.api.v1 import storage

api_router = APIRouter()

# Consumer endpoints
api_router.include_router(consumer_auth.router, prefix="/consumer/auth", tags=["Consumer Auth"])
api_router.include_router(explore.router, prefix="/consumer/explore", tags=["Consumer Explore"])
api_router.include_router(consumer_orders.router, prefix="/consumer/orders", tags=["Consumer Orders"])
api_router.include_router(reviews.router, prefix="/consumer/reviews", tags=["Consumer Reviews"])

# Artist endpoints
api_router.include_router(artist_auth.router, prefix="/artist/auth", tags=["Artist Auth"])
api_router.include_router(dashboard.router, prefix="/artist/dashboard", tags=["Artist Dashboard"])
api_router.include_router(portfolio.router, prefix="/artist/portfolio", tags=["Artist Portfolio"])
api_router.include_router(artist_orders.router, prefix="/artist/orders", tags=["Artist Orders"])
api_router.include_router(finance.router, prefix="/artist/finance", tags=["Artist Finance"])
api_router.include_router(support.router, prefix="/artist/support", tags=["Artist Support"])

# Shared storage upload endpoints
api_router.include_router(storage.router, prefix="/storage", tags=["Storage Upload"])
