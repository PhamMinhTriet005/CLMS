-- Future MFA factor storage only; this migration does not add an authentication workflow.
USE clms;

CREATE TABLE parent_mfa_factor (
    mfa_factor_id CHAR(36) NOT NULL,
    parent_id CHAR(36) NOT NULL,
    factor_type VARCHAR(16) NOT NULL,
    factor_label VARCHAR(100) NULL,
    factor_status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    secret_ciphertext VARBINARY(1024) NULL,
    credential_id_hash CHAR(64) NULL,
    public_key VARBINARY(2048) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    activated_at TIMESTAMP(6) NULL,
    last_used_at TIMESTAMP(6) NULL,
    revoked_at TIMESTAMP(6) NULL,
    PRIMARY KEY (mfa_factor_id),
    UNIQUE KEY uq_parent_mfa_credential_id_hash (credential_id_hash),
    KEY ix_parent_mfa_factor_parent_status (parent_id, factor_status),
    CONSTRAINT fk_parent_mfa_factor_parent FOREIGN KEY (parent_id) REFERENCES parent_account(parent_id),
    CONSTRAINT chk_parent_mfa_factor_type CHECK (factor_type IN ('TOTP', 'WEBAUTHN')),
    CONSTRAINT chk_parent_mfa_factor_status CHECK (factor_status IN ('PENDING', 'ACTIVE', 'REVOKED')),
    CONSTRAINT chk_parent_mfa_factor_material CHECK (
        (factor_type = 'TOTP' AND secret_ciphertext IS NOT NULL AND credential_id_hash IS NULL AND public_key IS NULL)
        OR
        (factor_type = 'WEBAUTHN' AND secret_ciphertext IS NULL AND credential_id_hash IS NOT NULL AND public_key IS NOT NULL)
    ),
    CONSTRAINT chk_parent_mfa_factor_lifecycle CHECK (
        (factor_status <> 'ACTIVE' OR activated_at IS NOT NULL) AND
        (factor_status <> 'REVOKED' OR revoked_at IS NOT NULL)
    )
) ENGINE=InnoDB;
