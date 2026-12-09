
const clms = db.getSiblingDB("clms");
const now = new Date();
const older = new Date(now.getTime() - 60_000);
const childA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const childB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const deviceA = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const deviceB = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

clms.location_history.insertMany([
  {
    childId: childA,
    childDeviceId: deviceA,
    timestamp: older,
    location: { type: "Point", coordinates: [106.6578, 10.7721] },
    accuracy: 5.2,
    altitude: null,
    speed: 0.4,
    batteryLevel: 85,
    networkStatus: "CONNECTED",
    locationSource: "GPS"
  },
  {
    childId: childA,
    childDeviceId: deviceA,
    timestamp: now,
    location: { type: "Point", coordinates: [106.6581, 10.7724] },
    accuracy: 4.8,
    altitude: null,
    speed: 0.8,
    batteryLevel: 83,
    networkStatus: "CONNECTED",
    locationSource: "GPS"
  },
  {
    childId: childB,
    childDeviceId: deviceB,
    timestamp: now,
    location: { type: "Point", coordinates: [106.6592, 10.7732] },
    accuracy: 6.1,
    altitude: 12.0,
    speed: 0.0,
    batteryLevel: 91,
    networkStatus: "CONNECTED",
    locationSource: "FUSED"
  }
]);

clms.latest_child_location.insertMany([
  {
    _id: deviceA,
    childId: childA,
    childDeviceId: deviceA,
    timestamp: now,
    location: { type: "Point", coordinates: [106.6581, 10.7724] },
    accuracy: 4.8,
    batteryLevel: 83,
    networkStatus: "CONNECTED",
    locationSource: "GPS"
  },
  {
    _id: deviceB,
    childId: childB,
    childDeviceId: deviceB,
    timestamp: now,
    location: { type: "Point", coordinates: [106.6592, 10.7732] },
    accuracy: 6.1,
    batteryLevel: 91,
    networkStatus: "CONNECTED",
    locationSource: "FUSED"
  }
]);

clms.device_telemetry.insertMany([
  {
    childId: childA,
    childDeviceId: deviceA,
    communicationTimestamp: now,
    batteryLevel: 83,
    networkStatus: "CONNECTED",
    deviceActivity: "MOVING"
  },
  {
    childId: childB,
    childDeviceId: deviceB,
    communicationTimestamp: now,
    batteryLevel: 91,
    networkStatus: "CONNECTED",
    deviceActivity: "STATIONARY"
  }
]);
