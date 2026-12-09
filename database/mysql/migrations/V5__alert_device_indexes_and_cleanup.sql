-- CLMS database performance indexes and stale/duplicate alert cleanup.
-- Safe to apply both on fresh schemas and live production databases.
USE clms;

ALTER TABLE alert_events
    ADD KEY ix_alert_device_type_status_time (child_device_id, alert_type, alert_status, occurred_at),
    ADD KEY ix_alert_child_status_time (child_id, alert_status, occurred_at);

ALTER TABLE child_tracking_device
    ADD KEY ix_tracking_device_status_last_seen (device_status, last_seen_at);

ALTER TABLE child_device_pairing
    ADD KEY ix_pairing_device_status (child_device_id, pairing_status);

-- Auto-resolve non-resolved device health alerts for revoked/lost devices.
UPDATE alert_events AS a
JOIN child_tracking_device AS d ON d.child_device_id = a.child_device_id
SET a.alert_status = 'RESOLVED'
WHERE d.device_status <> 'ACTIVE'
  AND a.alert_status <> 'RESOLVED'
  AND a.alert_type IN ('DEVICE_OFFLINE', 'LOW_BATTERY', 'LOCATION_UNCERTAIN');

-- Collapse duplicate OPEN DEVICE_OFFLINE alerts per device, keeping only the newest one.
UPDATE alert_events AS a
JOIN (
    SELECT child_device_id, MAX(occurred_at) AS latest_time
    FROM alert_events
    WHERE alert_type = 'DEVICE_OFFLINE'
      AND alert_status = 'OPEN'
      AND child_device_id IS NOT NULL
    GROUP BY child_device_id
) AS latest ON latest.child_device_id = a.child_device_id
SET a.alert_status = 'RESOLVED'
WHERE a.alert_type = 'DEVICE_OFFLINE'
  AND a.alert_status = 'OPEN'
  AND a.occurred_at < latest.latest_time;
