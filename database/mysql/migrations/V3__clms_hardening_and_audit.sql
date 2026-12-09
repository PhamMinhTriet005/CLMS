-- CLMS hardening migration: device friendly names, SR2 uncertainty alerts,
-- safe-zone rollback audit action, and immutable security audit logging.
USE clms;

ALTER TABLE child_tracking_device
    ADD COLUMN device_name VARCHAR(100) NULL AFTER device_type;

ALTER TABLE alert_events
    DROP CHECK chk_alert_type,
    ADD CONSTRAINT chk_alert_type CHECK (
        alert_type IN (
            'SOS',
            'ZONE_ENTRY',
            'ZONE_EXIT',
            'LOW_BATTERY',
            'DEVICE_OFFLINE',
            'LOCATION_UNCERTAIN',
            'SAFE_ZONE_INVALID'
        )
    );

ALTER TABLE safe_zone_audit_log
    DROP CHECK chk_zone_audit_action,
    ADD CONSTRAINT chk_zone_audit_action CHECK (
        action IN ('CREATE', 'UPDATE', 'DEACTIVATE', 'ROLLBACK')
    );

CREATE TABLE security_audit_log (
    audit_id CHAR(36) NOT NULL,
    parent_id CHAR(36) NULL,
    child_id CHAR(36) NULL,
    action VARCHAR(48) NOT NULL,
    resource_type VARCHAR(32) NOT NULL,
    resource_id VARCHAR(64) NULL,
    metadata JSON NULL,
    occurred_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (audit_id),
    KEY ix_security_audit_parent_time (parent_id, occurred_at),
    KEY ix_security_audit_child_time (child_id, occurred_at),
    CONSTRAINT fk_security_audit_parent FOREIGN KEY (parent_id) REFERENCES parent_account(parent_id),
    CONSTRAINT fk_security_audit_child FOREIGN KEY (child_id) REFERENCES child(child_id),
    CONSTRAINT chk_security_audit_action CHECK (CHAR_LENGTH(TRIM(action)) > 0),
    CONSTRAINT chk_security_audit_resource CHECK (CHAR_LENGTH(TRIM(resource_type)) > 0)
) ENGINE=InnoDB;

DELIMITER $$

CREATE TRIGGER trg_security_audit_no_update
BEFORE UPDATE ON security_audit_log
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Security audit records are immutable';
END$$

CREATE TRIGGER trg_security_audit_no_delete
BEFORE DELETE ON security_audit_log
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Security audit records are immutable';
END$$

DELIMITER ;
