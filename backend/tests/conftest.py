import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.core.rate_limit import device_rate_limiter
from app.db.base import Base
from app.db.session import get_db
from app.main import app


@pytest.fixture(autouse=True)
def isolate_external_services(monkeypatch: pytest.MonkeyPatch):
    """Keep pytest deterministic even when a developer's .env points to live services."""
    monkeypatch.setattr(settings, "mongodb_url", None)
    monkeypatch.setattr(settings, "mqtt_enabled", False)
    monkeypatch.setattr(settings, "heartbeat_enabled", False)
    monkeypatch.setattr(settings, "enforce_mfa_for_zones", False)
    monkeypatch.setattr(settings, "telemetry_rate_limit_enabled", True)
    monkeypatch.setattr(settings, "telemetry_rate_limit_per_second", 2.0)
    monkeypatch.setattr(settings, "telemetry_rate_burst", 4)
    device_rate_limiter.reset()
    yield
    device_rate_limiter.reset()


@pytest.fixture
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    testing_session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    Base.metadata.create_all(engine)

    def override_get_db():
        db = testing_session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(engine)


@pytest.fixture
def auth_headers(client: TestClient) -> dict[str, str]:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "username": "guardian.one",
            "password": "StrongPass123!",
            "email": "guardian@example.com",
            "fullName": "Guardian One",
        },
    )
    assert response.status_code == 201
    login = client.post(
        "/api/v1/auth/login",
        json={"username": "guardian.one", "password": "StrongPass123!"},
    )
    assert login.status_code == 200
    token = login.json()["data"]["accessToken"]
    return {"Authorization": f"Bearer {token}"}
