import logging
from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import settings

logger = logging.getLogger(__name__)


class DatabaseManager:
    def __init__(self):
        self.client: AsyncIOMotorClient = None
        self.db = None

    async def connect_to_db(self) -> None:
        logger.info(f"Connecting to MongoDB database at: {settings.MONGODB_URL}")
        self.client = AsyncIOMotorClient(
            settings.MONGODB_URL,
            maxPoolSize=100,
            minPoolSize=10
        )
        self.db = self.client[settings.MONGODB_DB_NAME]
        logger.info("MongoDB connection established successfully.")

    async def close_db_connection(self) -> None:
        if self.client:
            logger.info("Closing MongoDB connection...")
            self.client.close()
            logger.info("MongoDB connection closed.")


db_manager = DatabaseManager()


async def get_db():
    """Dependency for getting the database instance."""
    return db_manager.db
