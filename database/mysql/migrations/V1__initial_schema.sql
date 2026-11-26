-- CLMS initial schema. Requires MySQL 8.0.16+ for enforced CHECK constraints.
CREATE DATABASE IF NOT EXISTS clms CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE clms;

CREATE TABLE parent_account (
    parent_id CHAR(36) NOT NULL,
    username VARCHAR(64) COLLATE utf8mb4_0900_as_ci NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    email VARCHAR(254) NULL,
    full_name VARCHAR(160) NOT NULL,
    phone_number VARCHAR(32) NULL,
    account_status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (parent_id),
    CONSTRAINT uq_parent_account_username UNIQUE (username),
    CONSTRAINT chk_parent_username_nonempty CHECK (CHAR_LENGTH(TRIM(username)) > 0),
    CONSTRAINT chk_parent_password_hash_nonempty CHECK (CHAR_LENGTH(TRIM(password_hash)) > 0),
    CONSTRAINT chk_parent_account_status CHECK (account_status IN ('ACTIVE', 'SUSPENDED', 'CLOSED'))
) ENGINE=InnoDB;

CREATE TABLE child (
    child_id CHAR(36) NOT NULL,
    full_name VARCHAR(160) NOT NULL,
    birth_date DATE NULL,
    child_status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (child_id),
    CONSTRAINT chk_child_status CHECK (child_status IN ('ACTIVE', 'INACTIVE', 'ARCHIVED'))
) ENGINE=InnoDB;

CREATE TABLE parent_child_access (
    parent_id CHAR(36) NOT NULL,
    child_id CHAR(36) NOT NULL,
    relationship_type VARCHAR(32) NOT NULL,
    access_role VARCHAR(16) NOT NULL DEFAULT 'GUARDIAN',
    access_status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    granted_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    accepted_at TIMESTAMP(6) NULL,
    revoked_at TIMESTAMP(6) NULL,
    PRIMARY KEY (parent_id, child_id),
    KEY ix_parent_child_access_child (child_id, access_status),
    CONSTRAINT fk_parent_child_access_parent FOREIGN KEY (parent_id) REFERENCES parent_account(parent_id),
    CONSTRAINT fk_parent_child_access_child FOREIGN KEY (child_id) REFERENCES child(child_id),
    CONSTRAINT chk_access_role CHECK (access_role IN ('GUARDIAN', 'VIEWER')),
    CONSTRAINT chk_access_status CHECK (access_status IN ('PENDING', 'ACTIVE', 'REVOKED')),
    CONSTRAINT chk_access_timestamps CHECK (
        (access_status <> 'ACTIVE' OR accepted_at IS NOT NULL) AND
        (access_status <> 'REVOKED' OR revoked_at IS NOT NULL)
    )
) ENGINE=InnoDB;

CREATE TABLE child_tracking_device (
    child_device_id CHAR(36) NOT NULL,
    child_id CHAR(36) NOT NULL,
    device_type VARCHAR(32) NOT NULL,
    identifier_hash CHAR(64) NOT NULL,
    credential_hash VARCHAR(255) NOT NULL,
    credential_reference VARCHAR(255) NULL,
    device_status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    registered_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    last_seen_at TIMESTAMP(6) NULL,
    PRIMARY KEY (child_device_id),
    UNIQUE KEY uq_tracking_device_identifier_hash (identifier_hash),
    UNIQUE KEY uq_tracking_device_child_pair (child_device_id, child_id),
    KEY ix_tracking_device_child_status (child_id, device_status),
    CONSTRAINT fk_tracking_device_child FOREIGN KEY (child_id) REFERENCES child(child_id),
    CONSTRAINT chk_tracking_device_status CHECK (device_status IN ('ACTIVE', 'REVOKED', 'LOST')),
    CONSTRAINT chk_tracking_device_type CHECK (CHAR_LENGTH(TRIM(device_type)) > 0),
    CONSTRAINT chk_tracking_device_hashes CHECK (
        CHAR_LENGTH(TRIM(identifier_hash)) > 0 AND CHAR_LENGTH(TRIM(credential_hash)) > 0
    )
) ENGINE=InnoDB;

CREATE TABLE child_device_pairing (
    pairing_id CHAR(36) NOT NULL,
    parent_id CHAR(36) NOT NULL,
    child_id CHAR(36) NOT NULL,
    child_device_id CHAR(36) NOT NULL,
    pairing_status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    paired_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    unpaired_at TIMESTAMP(6) NULL,
    active_child_device_id CHAR(36) GENERATED ALWAYS AS (
        CASE WHEN pairing_status = 'ACTIVE' THEN child_device_id ELSE NULL END
    ) STORED,
    active_parent_id CHAR(36) GENERATED ALWAYS AS (
        CASE WHEN pairing_status = 'ACTIVE' THEN parent_id ELSE NULL END
    ) STORED,
    PRIMARY KEY (pairing_id),
    UNIQUE KEY uq_active_parent_device_pairing (active_parent_id, active_child_device_id),
    KEY ix_pairing_parent_child_status (parent_id, child_id, pairing_status),
    CONSTRAINT fk_pairing_authorized_parent_child FOREIGN KEY (parent_id, child_id)
        REFERENCES parent_child_access(parent_id, child_id),
    CONSTRAINT fk_pairing_device_child FOREIGN KEY (child_device_id, child_id)
        REFERENCES child_tracking_device(child_device_id, child_id),
    CONSTRAINT chk_pairing_status CHECK (pairing_status IN ('ACTIVE', 'UNPAIRED')),
    CONSTRAINT chk_pairing_timestamps CHECK (
        (pairing_status = 'ACTIVE' AND unpaired_at IS NULL) OR
        (pairing_status = 'UNPAIRED' AND unpaired_at IS NOT NULL)
    )
) ENGINE=InnoDB;

CREATE TABLE child_emergency_contact (
    contact_id CHAR(36) NOT NULL,
    child_id CHAR(36) NOT NULL,
    created_by_parent_id CHAR(36) NOT NULL,
    contact_name VARCHAR(160) NOT NULL,
    relationship VARCHAR(64) NOT NULL,
    phone_number VARCHAR(32) NOT NULL,
    priority TINYINT UNSIGNED NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    active_priority TINYINT UNSIGNED GENERATED ALWAYS AS (
        CASE WHEN is_active THEN priority ELSE NULL END
    ) STORED,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (contact_id),
    UNIQUE KEY uq_child_active_contact_priority (child_id, active_priority),
    KEY ix_emergency_contact_creator (created_by_parent_id, child_id),
    CONSTRAINT fk_contact_authorized_parent_child FOREIGN KEY (created_by_parent_id, child_id)
        REFERENCES parent_child_access(parent_id, child_id),
    CONSTRAINT chk_contact_priority CHECK (priority BETWEEN 1 AND 20),
    CONSTRAINT chk_contact_values CHECK (
        CHAR_LENGTH(TRIM(contact_name)) > 0 AND CHAR_LENGTH(TRIM(phone_number)) > 0
    )
) ENGINE=InnoDB;

CREATE TABLE safe_zone (
    zone_id CHAR(36) NOT NULL,
    child_id CHAR(36) NOT NULL,
    created_by_parent_id CHAR(36) NOT NULL,
    zone_name VARCHAR(120) NOT NULL,
    zone_type VARCHAR(16) NOT NULL,
    zone_status VARCHAR(16) NOT NULL DEFAULT 'DRAFT',
    configuration_version INT UNSIGNED NOT NULL DEFAULT 1,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (zone_id),
    UNIQUE KEY uq_safe_zone_child (zone_id, child_id),
    KEY ix_safe_zone_child_status (child_id, zone_status),
    CONSTRAINT fk_safe_zone_authorized_parent_child FOREIGN KEY (created_by_parent_id, child_id)
        REFERENCES parent_child_access(parent_id, child_id),
    CONSTRAINT chk_safe_zone_type CHECK (zone_type IN ('CIRCLE', 'POLYGON')),
    CONSTRAINT chk_safe_zone_status CHECK (zone_status IN ('DRAFT', 'ACTIVE', 'INACTIVE')),
    CONSTRAINT chk_safe_zone_version CHECK (configuration_version > 0),
    CONSTRAINT chk_safe_zone_name CHECK (CHAR_LENGTH(TRIM(zone_name)) > 0)
) ENGINE=InnoDB;

CREATE TABLE circular_safe_zone (
    zone_id CHAR(36) NOT NULL,
    center_latitude DECIMAL(10,7) NOT NULL,
    center_longitude DECIMAL(10,7) NOT NULL,
    radius_meters DECIMAL(12,3) NOT NULL,
    PRIMARY KEY (zone_id),
    CONSTRAINT fk_circular_geometry_zone FOREIGN KEY (zone_id) REFERENCES safe_zone(zone_id),
    CONSTRAINT chk_circle_latitude CHECK (center_latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_circle_longitude CHECK (center_longitude BETWEEN -180 AND 180),
    CONSTRAINT chk_circle_radius CHECK (radius_meters > 0)
) ENGINE=InnoDB;

CREATE TABLE polygon_safe_zone_vertex (
    zone_id CHAR(36) NOT NULL,
    vertex_number TINYINT UNSIGNED NOT NULL,
    latitude DECIMAL(10,7) NOT NULL,
    longitude DECIMAL(10,7) NOT NULL,
    PRIMARY KEY (zone_id, vertex_number),
    CONSTRAINT fk_polygon_vertex_zone FOREIGN KEY (zone_id) REFERENCES safe_zone(zone_id),
    CONSTRAINT chk_polygon_vertex_number CHECK (vertex_number BETWEEN 1 AND 4),
    CONSTRAINT chk_polygon_latitude CHECK (latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_polygon_longitude CHECK (longitude BETWEEN -180 AND 180)
) ENGINE=InnoDB;

CREATE TABLE safe_zone_audit_log (
    audit_id CHAR(36) NOT NULL,
    zone_id CHAR(36) NOT NULL,
    child_id CHAR(36) NOT NULL,
    actor_parent_id CHAR(36) NOT NULL,
    action VARCHAR(16) NOT NULL,
    previous_configuration JSON NULL,
    new_configuration JSON NOT NULL,
    occurred_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (audit_id),
    KEY ix_zone_audit_history (zone_id, occurred_at),
    CONSTRAINT fk_zone_audit_zone_child FOREIGN KEY (zone_id, child_id)
        REFERENCES safe_zone(zone_id, child_id),
    CONSTRAINT fk_zone_audit_actor FOREIGN KEY (actor_parent_id, child_id)
        REFERENCES parent_child_access(parent_id, child_id),
    CONSTRAINT chk_zone_audit_action CHECK (action IN ('CREATE', 'UPDATE', 'DEACTIVATE'))
) ENGINE=InnoDB;

CREATE TABLE alert_events (
    alert_id CHAR(36) NOT NULL,
    child_id CHAR(36) NOT NULL,
    child_device_id CHAR(36) NULL,
    zone_id CHAR(36) NULL,
    alert_type VARCHAR(32) NOT NULL,
    alert_status VARCHAR(16) NOT NULL DEFAULT 'OPEN',
    occurred_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    details JSON NULL,
    PRIMARY KEY (alert_id),
    KEY ix_alert_child_time (child_id, occurred_at),
    KEY ix_alert_status_time (alert_status, occurred_at),
    CONSTRAINT fk_alert_child FOREIGN KEY (child_id) REFERENCES child(child_id),
    CONSTRAINT fk_alert_device_child FOREIGN KEY (child_device_id, child_id)
        REFERENCES child_tracking_device(child_device_id, child_id),
    CONSTRAINT fk_alert_zone_child FOREIGN KEY (zone_id, child_id)
        REFERENCES safe_zone(zone_id, child_id),
    CONSTRAINT chk_alert_status CHECK (alert_status IN ('OPEN', 'ACKNOWLEDGED', 'RESOLVED')),
    CONSTRAINT chk_alert_type CHECK (alert_type IN ('SOS', 'ZONE_ENTRY', 'ZONE_EXIT', 'LOW_BATTERY', 'DEVICE_OFFLINE'))
) ENGINE=InnoDB;

DELIMITER $$

CREATE TRIGGER trg_pairing_authorization_insert
BEFORE INSERT ON child_device_pairing
FOR EACH ROW
BEGIN
    DECLARE v_access_status VARCHAR(16);
    DECLARE v_device_status VARCHAR(16);
    SELECT access_status INTO v_access_status FROM parent_child_access
      WHERE parent_id = NEW.parent_id AND child_id = NEW.child_id;
    SELECT device_status INTO v_device_status FROM child_tracking_device
      WHERE child_device_id = NEW.child_device_id AND child_id = NEW.child_id;
    IF NEW.pairing_status = 'ACTIVE' AND (v_access_status <> 'ACTIVE' OR v_device_status <> 'ACTIVE') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Active pairing requires active parent-child access and device';
    END IF;
END$$

CREATE TRIGGER trg_access_revoke_requires_unpair
BEFORE UPDATE ON parent_child_access
FOR EACH ROW
BEGIN
    DECLARE v_active_pairings INT;
    IF NEW.access_status <> 'ACTIVE' THEN
        SELECT COUNT(*) INTO v_active_pairings FROM child_device_pairing
          WHERE parent_id = OLD.parent_id AND child_id = OLD.child_id AND pairing_status = 'ACTIVE';
        IF v_active_pairings > 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Unpair active child devices before revoking parent-child access';
        END IF;
    END IF;
END$$

CREATE TRIGGER trg_device_revoke_requires_unpair
BEFORE UPDATE ON child_tracking_device
FOR EACH ROW
BEGIN
    DECLARE v_active_pairings INT;
    IF NEW.device_status <> 'ACTIVE' THEN
        SELECT COUNT(*) INTO v_active_pairings FROM child_device_pairing
          WHERE child_device_id = OLD.child_device_id AND pairing_status = 'ACTIVE';
        IF v_active_pairings > 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Unpair the tracking device before revoking it';
        END IF;
    END IF;
END$$

CREATE TRIGGER trg_pairing_authorization_update
BEFORE UPDATE ON child_device_pairing
FOR EACH ROW
BEGIN
    DECLARE v_access_status VARCHAR(16);
    DECLARE v_device_status VARCHAR(16);
    SELECT access_status INTO v_access_status FROM parent_child_access
      WHERE parent_id = NEW.parent_id AND child_id = NEW.child_id;
    SELECT device_status INTO v_device_status FROM child_tracking_device
      WHERE child_device_id = NEW.child_device_id AND child_id = NEW.child_id;
    IF NEW.pairing_status = 'ACTIVE' AND (v_access_status <> 'ACTIVE' OR v_device_status <> 'ACTIVE') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Active pairing requires active parent-child access and device';
    END IF;
END$$

CREATE TRIGGER trg_contact_authorization_insert
BEFORE INSERT ON child_emergency_contact
FOR EACH ROW
BEGIN
    DECLARE v_access_status VARCHAR(16);
    SELECT access_status INTO v_access_status FROM parent_child_access
      WHERE parent_id = NEW.created_by_parent_id AND child_id = NEW.child_id;
    IF v_access_status <> 'ACTIVE' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Emergency contact creator must have active child access';
    END IF;
END$$

CREATE TRIGGER trg_contact_authorization_update
BEFORE UPDATE ON child_emergency_contact
FOR EACH ROW
BEGIN
    DECLARE v_access_status VARCHAR(16);
    SELECT access_status INTO v_access_status FROM parent_child_access
      WHERE parent_id = NEW.created_by_parent_id AND child_id = NEW.child_id;
    IF v_access_status <> 'ACTIVE' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Emergency contact creator must have active child access';
    END IF;
END$$

CREATE TRIGGER trg_safe_zone_authorization_insert
BEFORE INSERT ON safe_zone
FOR EACH ROW
BEGIN
    DECLARE v_access_status VARCHAR(16);
    SELECT access_status INTO v_access_status FROM parent_child_access
      WHERE parent_id = NEW.created_by_parent_id AND child_id = NEW.child_id;
    IF v_access_status <> 'ACTIVE' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Safe-zone creator must have active child access';
    END IF;
END$$

CREATE TRIGGER trg_safe_zone_authorization_update
BEFORE UPDATE ON safe_zone
FOR EACH ROW
BEGIN
    DECLARE v_access_status VARCHAR(16);
    DECLARE v_vertex_count INT;
    DECLARE v_distinct_count INT;
    DECLARE v_circle_count INT;
    DECLARE v_polygon_zone_vertex_count INT;
    DECLARE v_polygon_wkt TEXT;
    DECLARE v_first_point VARCHAR(80);
    SELECT access_status INTO v_access_status FROM parent_child_access
      WHERE parent_id = NEW.created_by_parent_id AND child_id = NEW.child_id;
    IF v_access_status <> 'ACTIVE' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Safe-zone creator must have active child access';
    END IF;
    IF NEW.zone_status = 'ACTIVE' AND NEW.zone_type = 'CIRCLE' THEN
        SELECT COUNT(*) INTO v_circle_count FROM circular_safe_zone WHERE zone_id = NEW.zone_id;
        SELECT COUNT(*) INTO v_polygon_zone_vertex_count FROM polygon_safe_zone_vertex WHERE zone_id = NEW.zone_id;
        IF v_circle_count <> 1 OR v_polygon_zone_vertex_count <> 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Active circle requires circle geometry and no polygon vertices';
        END IF;
    END IF;
    IF NEW.zone_type = 'POLYGON' AND NEW.zone_status = 'ACTIVE' THEN
        SELECT COUNT(*) INTO v_circle_count FROM circular_safe_zone WHERE zone_id = NEW.zone_id;
        IF v_circle_count <> 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Polygon zone cannot have circular geometry';
        END IF;
        SELECT COUNT(*), COUNT(DISTINCT CONCAT(latitude, ':', longitude)),
               GROUP_CONCAT(CONCAT(longitude, ' ', latitude) ORDER BY vertex_number SEPARATOR ','),
               SUBSTRING_INDEX(GROUP_CONCAT(CONCAT(longitude, ' ', latitude) ORDER BY vertex_number SEPARATOR ','), ',', 1)
          INTO v_vertex_count, v_distinct_count, v_polygon_wkt, v_first_point
          FROM polygon_safe_zone_vertex WHERE zone_id = NEW.zone_id;
        IF v_vertex_count <> 4 OR v_distinct_count <> 4 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Active polygon requires four distinct vertices';
        END IF;
        SET v_polygon_wkt = CONCAT('POLYGON((', v_polygon_wkt, ',', v_first_point, '))');
        IF ST_IsValid(ST_GeomFromText(v_polygon_wkt)) = 0 OR ST_Area(ST_GeomFromText(v_polygon_wkt)) = 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Polygon must be non-self-intersecting and have nonzero area';
        END IF;
    END IF;
END$$

CREATE TRIGGER trg_safe_zone_authorization_insert_geometry
BEFORE INSERT ON safe_zone
FOR EACH ROW
BEGIN
    DECLARE v_access_status VARCHAR(16);
    IF NEW.zone_status = 'ACTIVE' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Create safe zone as DRAFT, add matching geometry, then activate it';
    END IF;
    SELECT access_status INTO v_access_status FROM parent_child_access
      WHERE parent_id = NEW.created_by_parent_id AND child_id = NEW.child_id;
    IF v_access_status <> 'ACTIVE' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Safe-zone creator must have active child access';
    END IF;
END$$

CREATE TRIGGER trg_circular_geometry_type_insert
BEFORE INSERT ON circular_safe_zone
FOR EACH ROW
BEGIN
    DECLARE v_type VARCHAR(16);
    SELECT zone_type INTO v_type FROM safe_zone WHERE zone_id = NEW.zone_id;
    IF v_type <> 'CIRCLE' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Circular geometry requires a CIRCLE safe zone';
    END IF;
END$$

CREATE TRIGGER trg_circular_geometry_type_update
BEFORE UPDATE ON circular_safe_zone
FOR EACH ROW
BEGIN
    DECLARE v_type VARCHAR(16);
    SELECT zone_type INTO v_type FROM safe_zone WHERE zone_id = NEW.zone_id;
    IF v_type <> 'CIRCLE' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Circular geometry requires a CIRCLE safe zone';
    END IF;
END$$

CREATE TRIGGER trg_circular_geometry_active_delete
BEFORE DELETE ON circular_safe_zone
FOR EACH ROW
BEGIN
    DECLARE v_status VARCHAR(16);
    SELECT zone_status INTO v_status FROM safe_zone WHERE zone_id = OLD.zone_id;
    IF v_status = 'ACTIVE' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Deactivate a safe zone before removing its geometry';
    END IF;
END$$

CREATE TRIGGER trg_polygon_vertex_insert
BEFORE INSERT ON polygon_safe_zone_vertex
FOR EACH ROW
BEGIN
    DECLARE v_status VARCHAR(16);
    DECLARE v_type VARCHAR(16);
    SELECT zone_status, zone_type INTO v_status, v_type FROM safe_zone WHERE zone_id = NEW.zone_id;
    IF v_status = 'ACTIVE' OR v_type <> 'POLYGON' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Polygon vertices can only be edited on inactive polygon zones';
    END IF;
END$$

CREATE TRIGGER trg_polygon_vertex_update
BEFORE UPDATE ON polygon_safe_zone_vertex
FOR EACH ROW
BEGIN
    DECLARE v_status VARCHAR(16);
    DECLARE v_type VARCHAR(16);
    SELECT zone_status, zone_type INTO v_status, v_type FROM safe_zone WHERE zone_id = OLD.zone_id;
    IF v_status = 'ACTIVE' OR v_type <> 'POLYGON' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Polygon vertices can only be edited on inactive polygon zones';
    END IF;
END$$

CREATE TRIGGER trg_polygon_vertex_delete
BEFORE DELETE ON polygon_safe_zone_vertex
FOR EACH ROW
BEGIN
    DECLARE v_status VARCHAR(16);
    DECLARE v_type VARCHAR(16);
    SELECT zone_status, zone_type INTO v_status, v_type FROM safe_zone WHERE zone_id = OLD.zone_id;
    IF v_status = 'ACTIVE' OR v_type <> 'POLYGON' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Polygon vertices can only be edited on inactive polygon zones';
    END IF;
END$$

CREATE TRIGGER trg_zone_audit_no_update
BEFORE UPDATE ON safe_zone_audit_log
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Safe-zone audit records are immutable';
END$$

CREATE TRIGGER trg_zone_audit_no_delete
BEFORE DELETE ON safe_zone_audit_log
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Safe-zone audit records are immutable';
END$$

DELIMITER ;
