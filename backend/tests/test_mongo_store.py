from datetime import UTC, datetime, timedelta

import pytest
from mongomock_motor import AsyncMongoMockClient

from app.modules.realtime.store import MongoLocationStore


@pytest.mark.asyncio
async def test_mongo_location_store_uses_partial_unique_indexes() -> None:
    client = AsyncMongoMockClient(tz_aware=True)
    database = client.clms_test
    store = MongoLocationStore("mongodb://unused", "clms_test", client=client)
    await store.initialize()

    history_indexes = await database.location_history.index_information()
    latest_indexes = await database.latest_child_location.index_information()
    telemetry_indexes = await database.device_telemetry.index_information()
    assert history_indexes["messageId_1"]["partialFilterExpression"] == {
        "messageId": {"$type": "string"}
    }
    assert latest_indexes["childId_1"]["partialFilterExpression"] == {
        "childId": {"$type": "string"}
    }
    assert telemetry_indexes["messageId_1"]["partialFilterExpression"] == {
        "messageId": {"$type": "string"}
    }
    await store.close()


@pytest.mark.asyncio
async def test_mongo_location_store_persists_latest_history_and_deduplicates() -> None:
    client = AsyncMongoMockClient(tz_aware=True)
    store = MongoLocationStore("mongodb://unused", "clms_test", client=client)
    await store.initialize()
    now = datetime.now(UTC)
    document = {
        "messageId": "mongo-message-0001",
        "childId": "child-1",
        "childDeviceId": "device-1",
        "timestamp": now,
        "location": {"type": "Point", "coordinates": [106.6578, 10.7721]},
        "accuracy": 5.0,
        "altitude": None,
        "speed": 1.0,
        "batteryLevel": 90,
        "networkStatus": "ONLINE",
        "locationSource": "GPS",
        "activity": "MOVING",
        "zoneStates": {},
        "geofenceVotes": {},
    }

    assert await store.save_telemetry(document) is True
    assert await store.save_telemetry(document) is False

    latest = await store.get_latest("child-1")
    assert latest is not None
    assert latest["childDeviceId"] == "device-1"
    assert latest["location"]["coordinates"] == [106.6578, 10.7721]

    history = await store.get_history(
        "child-1", now - timedelta(seconds=1), now + timedelta(seconds=1), 10
    )
    assert len(history) == 1
    telemetry = await client.clms_test.device_telemetry.find_one(
        {"messageId": "mongo-message-0001"}
    )
    assert telemetry["gpsAccuracy"] == 5.0
    await store.close()
