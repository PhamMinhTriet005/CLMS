USE clms;

INSERT INTO parent_account (parent_id, username, password_hash, email, full_name, phone_number)
VALUES
 ('11111111-1111-4111-8111-111111111111', 'maya.parent', '$2b$12$fictionalDevelopmentHashForMayaOnly', 'maya@example.test', 'Maya Nguyen', '+1-202-555-0101'),
 ('22222222-2222-4222-8222-222222222222', 'liam.parent', '$2b$12$fictionalDevelopmentHashForLiamOnly', NULL, 'Liam Tran', '+1-202-555-0102');

INSERT INTO child (child_id, full_name, birth_date)
VALUES
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Avery Nguyen', '2017-04-12'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Noah Tran', '2015-09-03');

INSERT INTO parent_child_access (parent_id, child_id, relationship_type, access_role, access_status, accepted_at)
VALUES
 ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'PARENT', 'GUARDIAN', 'ACTIVE', CURRENT_TIMESTAMP(6)),
 ('11111111-1111-4111-8111-111111111111', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'AUNT', 'VIEWER', 'ACTIVE', CURRENT_TIMESTAMP(6)),
 ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'PARENT', 'GUARDIAN', 'ACTIVE', CURRENT_TIMESTAMP(6));

INSERT INTO child_tracking_device (child_device_id, child_id, device_type, identifier_hash, credential_hash, last_seen_at)
VALUES
 ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'SMARTWATCH', SHA2('fictional-watch-avery', 256), '$2b$12$fictionalDeviceCredentialHashA', CURRENT_TIMESTAMP(6)),
 ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'PHONE', SHA2('fictional-phone-noah', 256), '$2b$12$fictionalDeviceCredentialHashB', CURRENT_TIMESTAMP(6));

INSERT INTO child_device_pairing (pairing_id, parent_id, child_id, child_device_id)
VALUES
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'),
 ('ffffffff-ffff-4fff-8fff-ffffffffffff', '22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');

INSERT INTO child_emergency_contact (contact_id, child_id, created_by_parent_id, contact_name, relationship, phone_number, priority)
VALUES
 ('12121212-1212-4212-8212-121212121212', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'Jordan Nguyen', 'Grandparent', '+1-202-555-0131', 1),
 ('34343434-3434-4434-8434-343434343434', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'Casey Tran', 'Family friend', '+1-202-555-0132', 1);

INSERT INTO safe_zone (zone_id, child_id, created_by_parent_id, zone_name, zone_type, zone_status)
VALUES
 ('abababab-abab-4bab-8bab-abababababab', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'Home', 'CIRCLE', 'DRAFT'),
 ('cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'School grounds', 'POLYGON', 'DRAFT');

INSERT INTO circular_safe_zone (zone_id, center_latitude, center_longitude, radius_meters)
VALUES ('abababab-abab-4bab-8bab-abababababab', 10.7721000, 106.6578000, 250.000);
UPDATE safe_zone SET zone_status = 'ACTIVE' WHERE zone_id = 'abababab-abab-4bab-8bab-abababababab';

INSERT INTO polygon_safe_zone_vertex (zone_id, vertex_number, latitude, longitude)
VALUES
 ('cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd', 1, 10.7730000, 106.6580000),
 ('cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd', 2, 10.7730000, 106.6590000),
 ('cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd', 3, 10.7740000, 106.6590000),
 ('cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd', 4, 10.7740000, 106.6580000);
UPDATE safe_zone SET zone_status = 'ACTIVE' WHERE zone_id = 'cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd';

INSERT INTO safe_zone_audit_log (audit_id, zone_id, child_id, actor_parent_id, action, previous_configuration, new_configuration)
VALUES
 ('45454545-4545-4545-8545-454545454545', 'abababab-abab-4bab-8bab-abababababab', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'CREATE', NULL, JSON_OBJECT('type', 'CIRCLE', 'latitude', 10.7721, 'longitude', 106.6578, 'radiusMeters', 250)),
 ('56565656-5656-4656-8656-565656565656', 'cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'CREATE', NULL, JSON_OBJECT('type', 'POLYGON', 'vertexCount', 4));

INSERT INTO alert_events (alert_id, child_id, child_device_id, zone_id, alert_type, details)
VALUES ('67676767-6767-4767-8767-676767676767', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'abababab-abab-4bab-8bab-abababababab', 'LOW_BATTERY', JSON_OBJECT('batteryLevel', 15, 'developmentSample', TRUE));
