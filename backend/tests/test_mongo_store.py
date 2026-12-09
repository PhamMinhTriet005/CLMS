from datetime import UTC, datetime, timedelta

import pytest
from mongomock_motor import AsyncMongoMockClient

from app.modules.realtime.store import MongoLocationStore


@pytest.mark.asyncio
async def test_mongo_location_store_repairs_legacy_nulls_and_uses_sparse_indexes() -> None:
    client = AsyncMongoMockClient(tz_aware=True)
    database = client.clms_test
    await database.location_history.insert_many([{"messageId": None}, {"legacy": True}])
    await database.latest_child_location.insert_many([{"childId": None}, {"legacy": True}])
    await database.device_telemetry.insert_many([{"messageId": None}, {"legacy": True}])
    await database.location_history.create_index(
        [("childId", 1), ("timestamp", -1)], name="legacy_location_time_index"
    )
    await database.device_telemetry.create_index(
        [("childDeviceId", 1), ("communicationTimestamp", -1)],
        name="legacy_device_time_index",
    )

    store = MongoLocationStore("mongodb://unused", "clms_test", client=client)
    await store.initialize()

    history_indexes = await database.location_history.index_information()
    latest_indexes = await database.latest_child_location.index_information()
    telemetry_indexes = await database.device_telemetry.index_information()
    assert history_indexes["uq_location_history_message_id"]["unique"] is True
    assert history_indexes["uq_location_history_message_id"]["sparse"] is True
    assert latest_indexes["uq_latest_child_location_child_id"]["unique"] is True
    assert latest_indexes["uq_latest_child_location_child_id"]["sparse"] is True
    assert telemetry_indexes["uq_device_telemetry_message_id"]["unique"] is True
    assert telemetry_indexes["uq_device_telemetry_message_id"]["sparse"] is True
    assert "legacy_location_time_index" in history_indexes
    assert "ix_location_history_child_time" not in history_indexes
    assert "legacy_device_time_index" in telemetry_indexes
    assert "ix_device_telemetry_device_time" not in telemetry_indexes

    legacy_history = await database.location_history.find({}).to_list(length=10)
    legacy_latest = await database.latest_child_location.find({}).to_list(length=10)
    legacy_telemetry = await database.device_telemetry.find({}).to_list(length=10)
    assert all("messageId" not in document for document in legacy_history)
    assert all("childId" not in document for document in legacy_latest)
    assert all("messageId" not in document for document in legacy_telemetry)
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
