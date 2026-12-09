const clms = db.getSiblingDB("clms");

clms.location_history.createIndex(
  { messageId: 1 },
  { name: "uq_location_history_message_id", unique: true, sparse: true }
);
clms.location_history.createIndex({ location: "2dsphere" }, { name: "ix_location_history_geo" });
clms.location_history.createIndex(
  { childId: 1, timestamp: -1 },
  { name: "ix_location_history_child_time" }
);
clms.location_history.createIndex(
  { childDeviceId: 1, timestamp: -1 },
  { name: "ix_location_history_device_time" }
);
clms.location_history.createIndex(
  { childId: 1, childDeviceId: 1, timestamp: -1 },
  { name: "ix_location_history_child_device_time" }
);

clms.latest_child_location.createIndex(
  { childId: 1 },
  { name: "uq_latest_child_location_child_id", unique: true, sparse: true }
);
clms.latest_child_location.createIndex({ location: "2dsphere" }, { name: "ix_latest_location_geo" });
clms.latest_child_location.createIndex(
  { childId: 1, timestamp: -1 },
  { name: "ix_latest_location_child_time" }
);

clms.device_telemetry.createIndex(
  { messageId: 1 },
  { name: "uq_device_telemetry_message_id", unique: true, sparse: true }
);
clms.device_telemetry.createIndex(
  { childDeviceId: 1, communicationTimestamp: -1 },
  { name: "ix_device_telemetry_device_time" }
);
clms.device_telemetry.createIndex(
  { childId: 1, communicationTimestamp: -1 },
  { name: "ix_device_telemetry_child_time" }
);
