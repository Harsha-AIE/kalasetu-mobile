import asyncio
import logging
from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Seeding Data
SEED_USERS = [
    {
        "id": "usr-123",
        "name": "Arjun Sharma",
        "phone": "+919876543210",
        "role": "consumer",
        "avatar": "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80"
    },
    {
        "id": "artist-1",
        "name": "Sunita Devi",
        "phone": "+918765432109",
        "role": "artist",
        "avatar": "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=100&auto=format&fit=crop&q=80"
    },
    {
        "id": "artist-2",
        "name": "Rajesh Kumar",
        "phone": "+917654321098",
        "role": "artist",
        "avatar": "https://images.unsplash.com/photo-1568252542512-9fe8fe9c87bb?w=100&auto=format&fit=crop&q=80"
    }
]

SEED_ARTWORKS = [
    {
        "id": "art-1",
        "title": "Tanjore Masterpiece",
        "artistId": "artist-1",
        "artistName": "Sunita Devi",
        "medium": "Gold foil on Teakwood, Natural Stone Pigments",
        "dimensions": "18 x 24 inches",
        "price": 45000.0,
        "status": "live",
        "image": "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=600&auto=format&fit=crop&q=80",
        "description": "A classical Tanjore painting created using pure 22-carat gold foil and semi-precious Jaipur gemstones. Features an intricate relief depiction of Lord Krishna, radiating deep spiritual warmth and traditional Indian craft grandeur.",
        "category": "Traditional",
        "viewsDaily": 42,
        "rating": 5.0,
        "sales": 1,
        "authentic": True,
        "inStock": True
    },
    {
        "id": "art-2",
        "title": "Tree of Life",
        "artistId": "artist-1",
        "artistName": "Sunita Devi",
        "medium": "Handmade paper, Natural Pigments",
        "dimensions": "22 x 30 inches",
        "price": 15000.0,
        "status": "live",
        "image": "https://images.unsplash.com/photo-1580136579312-94651dfd596d?w=600&auto=format&fit=crop&q=80",
        "description": "This exquisite Madhubani painting, titled \"Tree of Life\", represents the deep-rooted connection between all forms of life. Sunita Devi employs traditional motifs including delicate floral patterns and symbolic animals extracted from local leaves, roots, and minerals.",
        "category": "Folk Art",
        "viewsDaily": 28,
        "rating": 5.0,
        "sales": 1,
        "authentic": True,
        "inStock": True
    },
    {
        "id": "art-3",
        "title": "Eternal Dance",
        "artistId": "artist-2",
        "artistName": "Rajesh Kumar",
        "medium": "Acrylic on Canvas",
        "dimensions": "36 x 36 inches",
        "price": 12500.0,
        "status": "live",
        "image": "https://images.unsplash.com/photo-1605721911519-3dfeb3be25e7?w=600&auto=format&fit=crop&q=80",
        "description": "A premium contemporary piece utilizing striking red and gold palette transitions. Emphasizes the spiritual energy of classical Kathakali rhythms rendered in fluid, modern acrylic textures.",
        "category": "Contemporary",
        "viewsDaily": 14,
        "rating": 0.0,
        "sales": 0,
        "authentic": True,
        "inStock": True
    },
    {
        "id": "art-4",
        "title": "Madhubani Forest",
        "artistId": "artist-1",
        "artistName": "Sunita Devi",
        "medium": "Handmade Khadi Sheet, Charcoal Ink",
        "dimensions": "12 x 18 inches",
        "price": 8900.0,
        "status": "live",
        "image": "https://images.unsplash.com/photo-1579783922594-0b68f440675b?w=600&auto=format&fit=crop&q=80",
        "description": "An elegant monochrome rendering of traditional Madhubani wildlife using precision nib-pens and organic charcoal inks. Evokes rustic, natural tranquility suited for minimalist living spaces.",
        "category": "Folk Art",
        "viewsDaily": 19,
        "rating": 0.0,
        "sales": 0,
        "authentic": True,
        "inStock": True
    },
    {
        "id": "art-5",
        "title": "Bronze Ganesha Sculpture",
        "artistId": "artist-2",
        "artistName": "Rajesh Kumar",
        "medium": "Lost-wax Bronze Casting",
        "dimensions": "8 x 8 x 14 inches",
        "price": 25000.0,
        "status": "live",
        "image": "https://images.unsplash.com/photo-1568252542512-9fe8fe9c87bb?w=600&auto=format&fit=crop&q=80",
        "description": "A solid bronze deity sculpture handmade in Chola dynasty style using historical lost-wax casting methods. Carefully hand-polished to reveal complex patina gradients.",
        "category": "Traditional",
        "viewsDaily": 35,
        "rating": 0.0,
        "sales": 0,
        "authentic": True,
        "inStock": True
    },
    {
        "id": "art-6",
        "title": "Gulmohar Bloom",
        "artistId": "artist-1",
        "artistName": "Sunita Devi",
        "medium": "Digital Vector Canvas print",
        "dimensions": "24 x 24 inches",
        "price": 3500.0,
        "status": "live",
        "image": "https://images.unsplash.com/photo-1547891654-e66ed7edd96c?w=600&auto=format&fit=crop&q=80",
        "description": "A high-definition premium vector canvas print representing blooming Gulmohar branches in vivid, contemporary hues. Signed and numbered limited edition (1 of 50).",
        "category": "Digital Art",
        "viewsDaily": 24,
        "rating": 0.0,
        "sales": 1,
        "authentic": False,
        "inStock": True
    },
    {
        "id": "art-7",
        "title": "Saffron Skies",
        "artistId": "artist-1",
        "artistName": "Sunita Devi",
        "medium": "Oil on Canvas",
        "dimensions": "30 x 40 inches",
        "price": 14000.0,
        "status": "draft",
        "image": "https://images.unsplash.com/photo-1579762715118-a6f1d4b934f1?w=600&auto=format&fit=crop&q=80",
        "description": "Draft painting depicting high mountain monestaries against glowing saffron sky gradients.",
        "category": "Contemporary",
        "viewsDaily": 0,
        "rating": 0.0,
        "sales": 0,
        "authentic": True,
        "inStock": False
    }
]

SEED_ORDERS = [
    {
        "id": "ord-1",
        "orderNumber": "KS-9823",
        "artworkId": "art-2",
        "artworkTitle": "Tree of Life",
        "artworkImage": "https://images.unsplash.com/photo-1580136579312-94651dfd596d?w=200&auto=format&fit=crop&q=80",
        "artistName": "Sunita Devi",
        "price": 15000.0,
        "date": "Oct 24, 2023",
        "artistId": "artist-1",
        "consumerId": "usr-123",
        "status": "transit",
        "shippingAddress": {
            "fullName": "Arjun Sharma",
            "address": "42, Heritage Enclave, Civil Lines",
            "city": "Jaipur",
            "pincode": "302001"
        },
        "paymentMethod": "UPI",
        "trackingTimeline": [
            {"status": "placed", "label": "Order Placed", "timestamp": "Oct 24, 2023 • 10:30 AM", "completed": True},
            {"status": "collected", "label": "Artwork Collected from Artist", "timestamp": "Oct 25, 2023 • 02:15 PM", "completed": True},
            {"status": "transit", "label": "In Transit", "timestamp": "Package reached regional hub in Jaipur", "completed": True},
            {"status": "out_for_delivery", "label": "Out for Delivery", "timestamp": "Estimated: Oct 28", "completed": False},
            {"status": "delivered", "label": "Delivered", "timestamp": "Pending delivery", "completed": False}
        ]
    },
    {
        "id": "ord-2",
        "orderNumber": "KS-892",
        "artworkId": "art-3",
        "artworkTitle": "Eternal Dance",
        "artworkImage": "https://images.unsplash.com/photo-1605721911519-3dfeb3be25e7?w=200&auto=format&fit=crop&q=80",
        "artistName": "Rajesh Kumar",
        "price": 12500.0,
        "date": "Oct 24, 2023",
        "artistId": "artist-2",
        "consumerId": "usr-123",
        "status": "placed",
        "shippingAddress": {
            "fullName": "Vikram Singh",
            "address": "7C, Ridge Road, Malabar Hill",
            "city": "Mumbai",
            "pincode": "400006"
        },
        "paymentMethod": "Card",
        "trackingTimeline": [
            {"status": "placed", "label": "Order Placed", "timestamp": "Oct 24, 2023 • 05:40 PM", "completed": True},
            {"status": "collected", "label": "Artwork Collected", "timestamp": "Pending artist verification", "completed": False},
            {"status": "transit", "label": "In Transit", "timestamp": "", "completed": False},
            {"status": "out_for_delivery", "label": "Out for Delivery", "timestamp": "", "completed": False},
            {"status": "delivered", "label": "Delivered", "timestamp": "", "completed": False}
        ]
    },
    {
        "id": "ord-3",
        "orderNumber": "KS-891",
        "artworkId": "art-6",
        "artworkTitle": "Gulmohar Bloom",
        "artworkImage": "https://images.unsplash.com/photo-1547891654-e66ed7edd96c?w=200&auto=format&fit=crop&q=80",
        "artistName": "Sunita Devi",
        "price": 8500.0,
        "date": "Oct 22, 2023",
        "artistId": "artist-1",
        "consumerId": "usr-123",
        "status": "collected",
        "shippingAddress": {
            "fullName": "Priya Iyer",
            "address": "Block 4, Kasturi Gardens, Indiranagar",
            "city": "Bengaluru",
            "pincode": "560038"
        },
        "paymentMethod": "NetBanking",
        "trackingTimeline": [
            {"status": "placed", "label": "Order Placed", "timestamp": "Oct 22, 2023 • 11:15 AM", "completed": True},
            {"status": "collected", "label": "Artwork Collected", "timestamp": "Oct 23, 2023 • 04:00 PM", "completed": True},
            {"status": "transit", "label": "In Transit", "timestamp": "Preparing dispatch from regional hub", "completed": False},
            {"status": "out_for_delivery", "label": "Out for Delivery", "timestamp": "", "completed": False},
            {"status": "delivered", "label": "Delivered", "timestamp": "", "completed": False}
        ]
    },
    {
        "id": "ord-4",
        "orderNumber": "KS-885",
        "artworkId": "art-1",
        "artworkTitle": "Tanjore Masterpiece",
        "artworkImage": "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=200&auto=format&fit=crop&q=80",
        "artistName": "Sunita Devi",
        "price": 15200.0,
        "date": "Oct 18, 2023",
        "artistId": "artist-1",
        "consumerId": "usr-123",
        "status": "delivered",
        "shippingAddress": {
            "fullName": "Rahul Bose",
            "address": "22, Salt Lake Sector 1",
            "city": "Kolkata",
            "pincode": "700064"
        },
        "paymentMethod": "UPI",
        "trackingTimeline": [
            {"status": "placed", "label": "Order Placed", "timestamp": "Oct 18, 2023 • 09:00 AM", "completed": True},
            {"status": "collected", "label": "Artwork Collected", "timestamp": "Oct 19, 2023 • 11:30 AM", "completed": True},
            {"status": "transit", "label": "In Transit", "timestamp": "Oct 20, 2023 • 06:12 PM", "completed": True},
            {"status": "out_for_delivery", "label": "Out for Delivery", "timestamp": "Oct 22, 2023 • 10:15 AM", "completed": True},
            {"status": "delivered", "label": "Delivered", "timestamp": "Oct 22, 2023 • 03:30 PM", "completed": True}
        ]
    }
]

SEED_PAYOUTS = [
    {
        "artistId": "artist-1",
        "amount": 8400.0,
        "date": "Oct 18, 2023",
        "status": "completed",
        "commissionDeducted": 126.0
    },
    {
        "artistId": "artist-1",
        "amount": 4250.0,
        "date": "Oct 15, 2023",
        "status": "completed",
        "commissionDeducted": 64.0
    },
    {
        "artistId": "artist-1",
        "amount": 12750.0,
        "date": "Oct 12, 2023",
        "status": "completed",
        "commissionDeducted": 191.0
    }
]

SEED_REVIEWS = [
    {
        "artworkId": "art-2",
        "artworkTitle": "Madhubani Tree of Life",
        "artistName": "Sunita Devi",
        "rating": 5,
        "comment": "An absolutely stunning artwork. The colors are incredibly vibrant and the handmade texture adds a beautiful organic feel to our living room. It was shipped with perfect safety packing. Highly recommended!",
        "imageUris": ["https://images.unsplash.com/photo-1580136579312-94651dfd596d?w=100&auto=format&fit=crop&q=80"],
        "createdAt": "Oct 26, 2023"
    }
]


async def run_seed():
    logger.info("Connecting to MongoDB for seeding...")
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    db = client[settings.MONGODB_DB_NAME]

    # Clean existing collections
    collections = ["users", "artworks", "orders", "payouts", "reviews", "suggested_categories", "support_tickets"]
    for col in collections:
        logger.info(f"Clearing collection: {col}")
        await db[col].delete_many({})

    # Seed Users
    logger.info("Inserting users...")
    await db.users.insert_many(SEED_USERS)

    # Seed Artworks
    logger.info("Inserting artworks...")
    await db.artworks.insert_many(SEED_ARTWORKS)

    # Seed Orders
    logger.info("Inserting orders...")
    await db.orders.insert_many(SEED_ORDERS)

    # Seed Payouts
    logger.info("Inserting payouts...")
    await db.payouts.insert_many(SEED_PAYOUTS)

    # Seed Reviews
    logger.info("Inserting reviews...")
    await db.reviews.insert_many(SEED_REVIEWS)

    logger.info("Database seeding completed successfully!")
    client.close()


if __name__ == "__main__":
    asyncio.run(run_seed())
