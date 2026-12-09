-- CLMS device ownership & manual child-linking migration.
-- Allows a parent-authenticated child device to register first without a child_id,
-- then be linked or reassigned manually to a child profile on the parent portal.
USE clms;

ALTER TABLE child_device_pairing
    DROP FOREIGN KEY fk_pairing_device_child;

ALTER TABLE alert_events
    DROP FOREIGN KEY fk_alert_device_child;

ALTER TABLE child_tracking_device
    MODIFY COLUMN child_id CHAR(36) NULL,
    ADD COLUMN registered_by_parent_id CHAR(36) NULL AFTER child_id,
    ADD KEY ix_tracking_device_parent (registered_by_parent_id, device_status),
    ADD CONSTRAINT fk_tracking_device_parent
        FOREIGN KEY (registered_by_parent_id) REFERENCES parent_account(parent_id);

UPDATE child_tracking_device AS d
SET registered_by_parent_id = (
    SELECT p.parent_id
    FROM child_device_pairing AS p
    WHERE p.child_device_id = d.child_device_id
    ORDER BY p.paired_at ASC
    LIMIT 1
)
WHERE d.registered_by_parent_id IS NULL;

ALTER TABLE child_device_pairing
    ADD CONSTRAINT fk_pairing_device
        FOREIGN KEY (child_device_id) REFERENCES child_tracking_device(child_device_id);

ALTER TABLE alert_events
    ADD CONSTRAINT fk_alert_device
        FOREIGN KEY (child_device_id) REFERENCES child_tracking_device(child_device_id);
