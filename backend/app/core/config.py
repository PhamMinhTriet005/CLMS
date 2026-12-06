from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "CLMS Core API"
    api_prefix: str = "/api/v1"
    database_url: str = "mysql+pymysql://clms:clms@localhost:3306/clms?charset=utf8mb4"
    jwt_secret: str = Field(default="local-development-secret-change-before-deploy", min_length=32)
    access_token_minutes: int = Field(default=15, ge=1, le=1440)
    cors_origins: str = "http://localhost:3000,http://localhost:5173"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_prefix="CLMS_",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
