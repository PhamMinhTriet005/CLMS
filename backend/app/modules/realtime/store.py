"""Location history and latest-location persistence backends (MongoDB & in-memory)."""

from abc import ABC, abstractmethod
from copy import deepcopy
from datetime import datetime
from typing import Any

from pymongo import ASCENDING, DESCENDING


async def _ensure_sparse_unique_index(collection: Any, field: str, name: str) -> None:
    # Older import scripts wrote explicit null values. MongoDB includes null in a
    # unique index, so normalize those values to a missing field before indexing.
    await collection.update_many({field: None}, {"$unset": {field: ""}})

    expected_key = [(field, ASCENDING)]
    indexes = await collection.index_information()
    for index_name, definition in indexes.items():
        if list(definition.get("key", [])) != expected_key:
            continue
        if definition.get("unique") is True and definition.get("sparse") is True:
            return
        await collection.drop_index(index_name)

    await collection.create_index(field, name=name, unique=True, sparse=True)


async def _ensure_index(collection: Any, keys: list[tuple[str, int]], name: str) -> None:
    indexes = await collection.index_information()
    if any(list(definition.get("key", [])) == keys for definition in indexes.values()):
        return
    await collection.create_index(keys, name=name)


class LocationStore(ABC):
    """Abstract location storage interface supporting MongoDB and in-memory testing."""

    backend_name = "unknown"

    @abstractmethod
    async def initialize(self) -> None:
        """Initialize connections and required indexes."""

    @abstractmethod
    async def close(self) -> None:
        """Release underlying database connections."""

    @abstractmethod
    async def healthcheck(self) -> bool:
        """Return `True` if the storage backend is reachable."""

    @abstractmethod
    async def save_telemetry(self, document: dict[str, Any]) -> bool:
        """Persist telemetry idempotently by `messageId`, returning `False` on duplicate."""

    @abstractmethod
    async def get_latest(self, child_id: str) -> dict[str, Any] | None:
        """Return the latest location document for `child_id`."""

    @abstractmethod
    async def get_history(
        self, child_id: str, start: datetime | None, end: datetime | None, limit: int
    ) -> list[dict[str, Any]]:
        """Return descending timestamped location history for `child_id`."""


class MemoryLocationStore(LocationStore):
    """Deterministic in-memory location store used during unit and integration tests."""

    backend_name = "memory"

    def __init__(self) -> None:
        self._history: list[dict[str, Any]] = []
        self._latest: dict[str, dict[str, Any]] = {}
        self._message_ids: set[str] = set()

    async def initialize(self) -> None:
        """No-op initialization for in-memory store."""
        return None

    async def close(self) -> None:
        """No-op cleanup for in-memory store."""
        return None

    async def healthcheck(self) -> bool:
        """Always report healthy for the in-memory store."""
        return True

    async def save_telemetry(self, document: dict[str, Any]) -> bool:
        """Store telemetry in memory unless `messageId` was already processed."""
        if document["messageId"] in self._message_ids:
            return False
        self._message_ids.add(document["messageId"])
        saved = deepcopy(document)
        self._history.append(saved)
        previous = self._latest.get(document["childId"])
        if previous is None or previous["timestamp"] <= document["timestamp"]:
            self._latest[document["childId"]] = saved
        return True

    async def get_latest(self, child_id: str) -> dict[str, Any] | None:
        """Return the latest stored document for `child_id`."""
        value = self._latest.get(child_id)
        return deepcopy(value) if value else None

    async def get_history(
        self, child_id: str, start: datetime | None, end: datetime | None, limit: int
    ) -> list[dict[str, Any]]:
        """Return filtered historical telemetry sorted newest-first."""
        values = [item for item in self._history if item["childId"] == child_id]
        if start:
            values = [item for item in values if item["timestamp"] >= start]
        if end:
            values = [item for item in values if item["timestamp"] <= end]
        values.sort(key=lambda item: item["timestamp"], reverse=True)
        return deepcopy(values[:limit])


class MongoLocationStore(LocationStore):
    """MongoDB Atlas / Motor persistence backend for location and telemetry documents."""

    backend_name = "mongodb"

    def __init__(self, url: str, database_name: str, client: Any | None = None) -> None:
        if client is None:
            from motor.motor_asyncio import AsyncIOMotorClient

            client = AsyncIOMotorClient(url, serverSelectionTimeoutMS=3000, tz_aware=True)
        self._client = client
        self._db = self._client[database_name]

    async def initialize(self) -> None:
        """Ping MongoDB and ensure required unique and query indexes exist."""
        await self._client.admin.command("ping")
        await _ensure_sparse_unique_index(
            self._db.location_history,
            "messageId",
            "uq_location_history_message_id",
        )
        await _ensure_index(
            self._db.location_history,
            [("childId", ASCENDING), ("timestamp", DESCENDING)],
            "ix_location_history_child_time",
        )
        await _ensure_sparse_unique_index(
            self._db.latest_child_location,
            "childId",
            "uq_latest_child_location_child_id",
        )
        await _ensure_sparse_unique_index(
            self._db.device_telemetry,
            "messageId",
            "uq_device_telemetry_message_id",
        )
        await _ensure_index(
            self._db.device_telemetry,
            [("childDeviceId", ASCENDING), ("communicationTimestamp", DESCENDING)],
            "ix_device_telemetry_device_time",
        )

    async def close(self) -> None:
        """Close the Motor client connection pool."""
        self._client.close()

    async def healthcheck(self) -> bool:
        """Ping MongoDB and return `True` if responsive."""
        return bool((await self._client.admin.command("ping"))["ok"])

    async def save_telemetry(self, document: dict[str, Any]) -> bool:
        """Insert location history idempotently and update telemetry & latest views."""
        from pymongo.errors import DuplicateKeyError

        history = deepcopy(document)
        telemetry = {
            "messageId": document["messageId"],
            "childId": document["childId"],
            "childDeviceId": document["childDeviceId"],
            "communicationTimestamp": document["timestamp"],
            "batteryLevel": document.get("batteryLevel"),
            "networkStatus": document.get("networkStatus"),
            "gpsAccuracy": document["accuracy"],
            "deviceActivity": document.get("activity"),
        }
        try:
            await self._db.location_history.insert_one(history)
        except DuplicateKeyError:
            return False
        await self._db.device_telemetry.update_one(
            {"messageId": document["messageId"]}, {"$setOnInsert": telemetry}, upsert=True
        )
        await self._db.latest_child_location.update_one(
            {"_id": document["childId"]},
            {"$set": deepcopy(document)},
            upsert=True,
        )
        return True

    async def get_latest(self, child_id: str) -> dict[str, Any] | None:
        """Fetch the latest location document for `child_id`."""
        return await self._db.latest_child_location.find_one({"childId": child_id}, {"_id": 0})

    async def get_history(
        self, child_id: str, start: datetime | None, end: datetime | None, limit: int
    ) -> list[dict[str, Any]]:
        """Query location history for `child_id` sorted newest-first."""
        query: dict[str, Any] = {"childId": child_id}
        if start or end:
            query["timestamp"] = {}
            if start:
                query["timestamp"]["$gte"] = start
            if end:
                query["timestamp"]["$lte"] = end
        cursor = (
            self._db.location_history.find(query, {"_id": 0}).sort("timestamp", -1).limit(limit)
        )
        return await cursor.to_list(length=limit)
