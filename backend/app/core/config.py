"""Application configuration loaded from environment variables and `.env`."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed CLMS backend settings prefixed with `CLMS_`."""

    app_name: str = "CLMS Core API"
    api_prefix: str = "/api/v1"
    database_url: str = "mysql+pymysql://clms:clms@localhost:3306/clms?charset=utf8mb4"
    jwt_secret: str = Field(default="local-development-secret-change-before-deploy", min_length=32)
    access_token_minutes: int = Field(default=15, ge=1, le=1440)
    cors_origins: str = "http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173"
    mongodb_url: str | None = None
    mongodb_database: str = "clms"
    mqtt_enabled: bool = False
    mqtt_host: str = "localhost"
    mqtt_port: int = Field(default=1883, ge=1, le=65535)
    mqtt_username: str | None = None
    mqtt_password: str | None = None
    mqtt_tls: bool = False
    mqtt_ca_cert: str | None = None
    heartbeat_enabled: bool = False
    heartbeat_timeout_seconds: int = Field(default=10, ge=5, le=3600)
    heartbeat_check_seconds: int = Field(default=5, ge=1, le=300)
    telemetry_max_age_seconds: int = Field(default=120, ge=10, le=3600)
    telemetry_future_skew_seconds: int = Field(default=30, ge=1, le=300)
    telemetry_max_accuracy_meters: float = Field(default=100.0, gt=0, le=1000)
    telemetry_max_speed_mps: float = Field(default=70.0, gt=0, le=500)
    telemetry_hmac_secret: str | None = None
    enforce_mfa_for_zones: bool = False
    mfa_token_minutes: int = Field(default=10, ge=1, le=120)
    mfa_encryption_key: str | None = None
    telemetry_rate_limit_enabled: bool = True
    telemetry_rate_limit_per_second: float = Field(default=2.0, gt=0, le=100)
    telemetry_rate_burst: int = Field(default=4, ge=1, le=200)

    model_config = SettingsConfigDict(
        env_file=".env",
        env_prefix="CLMS_",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        """Return normalized CORS origin URLs."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()


settings = get_settings()
