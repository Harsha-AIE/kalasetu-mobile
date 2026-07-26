import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import settings

async def reset():
    print(f"Connecting to {settings.MONGODB_URL}...")
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    db = client[settings.MONGODB_DB_NAME]
    
    collections = await db.list_collection_names()
    print(f"Found collections: {collections}")
    
    for coll in collections:
        await db[coll].drop()
        print(f"Dropped collection: {coll}")
        
    print("Database collections dropped successfully.")
    
if __name__ == "__main__":
    asyncio.run(reset())
