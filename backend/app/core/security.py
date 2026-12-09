"""Cryptographic helpers for secrets, JWT access/MFA tokens, and RFC 6238 TOTP."""

import base64
import hashlib
import hmac
import secrets
import struct
import time
from datetime import UTC, datetime, timedelta
from typing import Any
from urllib.parse import quote

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from cryptography.fernet import Fernet

from app.core.config import settings

_password_hasher = PasswordHasher()
_algorithm = "HS256"
_totp_period_seconds = 30
_totp_digits = 6


def hash_secret(secret: str) -> str:
    """Hash a password or device token using Argon2id."""
    return _password_hasher.hash(secret)


def verify_secret(secret: str, encoded_hash: str) -> bool:
    """Verify a plaintext secret against a stored Argon2id hash."""
    try:
        return _password_hasher.verify(encoded_hash, secret)
    except (InvalidHashError, VerifyMismatchError):
        return False


def create_access_token(subject: str) -> tuple[str, int]:
    """Issue a signed JWT parent access token and return `(token, ttl_seconds)`."""
    now = datetime.now(UTC)
    expires_at = now + timedelta(minutes=settings.access_token_minutes)
    payload = {
        "sub": subject,
        "type": "access",
        "iat": now,
        "exp": expires_at,
    }
    token = jwt.encode(payload, settings.jwt_secret, algorithm=_algorithm)
    return token, settings.access_token_minutes * 60


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and validate a parent access JWT."""
    payload = jwt.decode(token, settings.jwt_secret, algorithms=[_algorithm])
    if payload.get("type") != "access" or not payload.get("sub"):
        raise jwt.InvalidTokenError("Invalid token type or subject")
    return payload


def create_mfa_token(subject: str) -> tuple[str, int]:
    """Issue a short-lived step-up MFA token and return `(token, ttl_seconds)`."""
    now = datetime.now(UTC)
    expires_at = now + timedelta(minutes=settings.mfa_token_minutes)
    payload = {
        "sub": subject,
        "type": "mfa",
        "iat": now,
        "exp": expires_at,
    }
    token = jwt.encode(payload, settings.jwt_secret, algorithm=_algorithm)
    return token, settings.mfa_token_minutes * 60


def decode_mfa_token(token: str) -> dict[str, Any]:
    """Decode and validate a step-up MFA JWT."""
    payload = jwt.decode(token, settings.jwt_secret, algorithms=[_algorithm])
    if payload.get("type") != "mfa" or not payload.get("sub"):
        raise jwt.InvalidTokenError("Invalid MFA token type or subject")
    return payload


def _get_fernet() -> Fernet:
    raw = settings.mfa_encryption_key or settings.jwt_secret
    digest = hashlib.sha256(raw.encode("utf-8")).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt_mfa_secret(secret_base32: str) -> bytes:
    """Encrypt a Base32 TOTP secret for database persistence."""
    return _get_fernet().encrypt(secret_base32.encode("utf-8"))


def decrypt_mfa_secret(ciphertext: bytes) -> str:
    """Decrypt a stored TOTP secret back to its Base32 representation."""
    return _get_fernet().decrypt(ciphertext).decode("utf-8")


def generate_totp_secret() -> str:
    """Generate a 160-bit RFC 4648 Base32 TOTP secret without padding."""
    raw = secrets.token_bytes(20)
    return base64.b32encode(raw).decode("ascii").rstrip("=")


def build_totp_uri(secret_base32: str, account_label: str, issuer: str = "CLMS") -> str:
    """Build an `otpauth://totp/...` provisioning URI for authenticator apps."""
    label = quote(f"{issuer}:{account_label}")
    encoded_issuer = quote(issuer)
    return (
        f"otpauth://totp/{label}?secret={secret_base32}&issuer={encoded_issuer}"
        f"&algorithm=SHA1&digits={_totp_digits}&period={_totp_period_seconds}"
    )


def generate_totp_code(secret_base32: str, timestamp: float | None = None) -> str:
    """Compute the 6-digit RFC 6238 TOTP code for `timestamp` (defaults to now)."""
    padded = secret_base32.strip().upper()
    remainder = len(padded) % 8
    if remainder:
        padded += "=" * (8 - remainder)
    key = base64.b32decode(padded, casefold=True)
    current_time = time.time() if timestamp is None else timestamp
    counter = int(current_time // _totp_period_seconds)
    counter_bytes = struct.pack(">Q", counter)
    digest = hmac.new(key, counter_bytes, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    truncated = struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return f"{truncated % (10**_totp_digits):0{_totp_digits}d}"


def verify_totp_code(
    secret_base32: str,
    code: str,
    timestamp: float | None = None,
    skew_steps: int = 1,
) -> bool:
    """Verify a 6-digit TOTP code allowing `±skew_steps` 30-second intervals."""
    normalized = code.strip()
    if len(normalized) != _totp_digits or not normalized.isdigit():
        return False
    current_time = time.time() if timestamp is None else timestamp
    for offset in range(-skew_steps, skew_steps + 1):
        candidate = generate_totp_code(
            secret_base32,
            timestamp=current_time + offset * _totp_period_seconds,
        )
        if hmac.compare_digest(candidate, normalized):
            return True
    return False
