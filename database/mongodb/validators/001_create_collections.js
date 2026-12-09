const clms = db.getSiblingDB("clms");

clms.createCollection("location_history", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: [
        "childId",
        "childDeviceId",
        "timestamp",
        "location",
        "accuracy",
        "locationSource"
      ],
      properties: {
        messageId: { bsonType: ["string", "null"] },
        childId: { bsonType: "string", minLength: 1 },
        childDeviceId: { bsonType: "string", minLength: 1 },
        timestamp: { bsonType: "date" },
        location: {
          bsonType: "object",
          required: ["type", "coordinates"],
          properties: {
            type: { enum: ["Point"] },
            coordinates: {
              bsonType: "array",
              minItems: 2,
              maxItems: 2,
              items: { bsonType: "double" }
            }
          }
        },
        accuracy: {
          bsonType: ["double", "int", "long", "decimal", "null"],
          minimum: 0
        },
        altitude: {
          bsonType: ["double", "int", "long", "decimal", "null"]
        },
        speed: {
          bsonType: ["double", "int", "long", "decimal", "null"],
          minimum: 0
        },
        batteryLevel: {
          bsonType: ["int", "long", "null"],
          minimum: 0,
          maximum: 100
        },
        networkStatus: {
          bsonType: ["string", "null"]
        },
        activity: {
          bsonType: ["string", "null"]
        },
        locationSource: {
          enum: ["GPS", "NETWORK", "FUSED"]
        },
        zoneStates: {
          bsonType: ["object", "null"]
        },
        geofenceVotes: {
          bsonType: ["object", "null"]
        }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});

clms.createCollection("latest_child_location", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: [
        "_id",
        "childId",
        "childDeviceId",
        "timestamp",
        "location",
        "accuracy",
        "locationSource"
      ],
      properties: {
        _id: { bsonType: "string" },
        messageId: { bsonType: ["string", "null"] },
        childId: { bsonType: "string", minLength: 1 },
        childDeviceId: { bsonType: "string", minLength: 1 },
        timestamp: { bsonType: "date" },
        location: {
          bsonType: "object",
          required: ["type", "coordinates"],
          properties: {
            type: { enum: ["Point"] },
            coordinates: {
              bsonType: "array",
              minItems: 2,
              maxItems: 2,
              items: { bsonType: "double" }
            }
          }
        },
        accuracy: {
          bsonType: ["double", "int", "long", "decimal", "null"],
          minimum: 0
        },
        altitude: {
          bsonType: ["double", "int", "long", "decimal", "null"]
        },
        speed: {
          bsonType: ["double", "int", "long", "decimal", "null"],
          minimum: 0
        },
        batteryLevel: {
          bsonType: ["int", "long", "null"],
          minimum: 0,
          maximum: 100
        },
        networkStatus: {
          bsonType: ["string", "null"]
        },
        activity: {
          bsonType: ["string", "null"]
        },
        locationSource: {
          enum: ["GPS", "NETWORK", "FUSED"]
        },
        zoneStates: {
          bsonType: ["object", "null"]
        },
        geofenceVotes: {
          bsonType: ["object", "null"]
        }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});

clms.createCollection("device_telemetry", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["childId", "childDeviceId", "communicationTimestamp"],
      properties: {
        messageId: { bsonType: ["string", "null"] },
        childId: { bsonType: "string", minLength: 1 },
        childDeviceId: { bsonType: "string", minLength: 1 },
        communicationTimestamp: { bsonType: "date" },
        batteryLevel: {
          bsonType: ["int", "long", "null"],
          minimum: 0,
          maximum: 100
        },
        networkStatus: {
          bsonType: ["string", "null"]
        },
        gpsAccuracy: {
          bsonType: ["double", "int", "long", "decimal", "null"],
          minimum: 0
        },
        deviceActivity: {
          bsonType: ["string", "null"]
        }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});
