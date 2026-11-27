import asyncio
import os

from bson.json_util import dumps
from dotenv import load_dotenv
from pymongo import AsyncMongoClient

load_dotenv()


async def main():
    uri = os.getenv("MONGO_URL", "mongodb://localhost:27017")
    client = AsyncMongoClient(uri)

    try:
        await client.admin.command("ping")
        print("Connected successfully!\n")

        async for db_info in await client.list_databases():
            print(db_info)

        print("\n=== Collections in 'clms' ===")
        async for collection_info in await client.get_database("clms").list_collections():
            print(f"\n--- {collection_info['name']} ({collection_info.get('type', 'collection')}) ---")
            print(dumps(collection_info, indent=2))
        print("\n=== Data in each collection ===")
        async for collection_info in await client.get_database("clms").list_collections():
            col_name = collection_info['name']
            print(f"\n--- Data in collection '{col_name}' ---")
            async for document in client.get_database("clms")[col_name].find():
                print(dumps(document, indent=2))
        
        
    finally:
        await client.close()


if __name__ == "__main__":
    asyncio.run(main())
