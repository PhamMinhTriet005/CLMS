import asyncio

from app.core.config import settings
from app.modules.realtime.store import MongoLocationStore


async def main() -> None:
    if not settings.mongodb_url:
        raise SystemExit("CLMS_MONGODB_URL is not configured in backend/.env")

    store = MongoLocationStore(settings.mongodb_url, settings.mongodb_database)
    try:
        await store.initialize()
        if not await store.healthcheck():
            raise SystemExit("MongoDB healthcheck failed")
        print(f"MongoDB connection OK; database={settings.mongodb_database}")
    finally:
        await store.close()


if __name__ == "__main__":
    asyncio.run(main())
