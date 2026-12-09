"""Top-level API and healthcheck routers."""

from fastapi import APIRouter, Depends, Request
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.db.session import get_db
from app.modules.auth.router import router as auth_router
from app.modules.children.router import router as children_router
from app.modules.contacts.router import router as contacts_router
from app.modules.devices.router import router as devices_router
from app.modules.realtime.router import router as realtime_router
from app.modules.safe_zones.router import router as safe_zones_router
from app.shared.schemas import DataResponse

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(children_router)
api_router.include_router(contacts_router)
api_router.include_router(devices_router)
api_router.include_router(safe_zones_router)
api_router.include_router(realtime_router)

health_router = APIRouter(prefix="/health", tags=["Health"])


@health_router.get("/live", response_model=DataResponse[dict[str, str]])
def live() -> DataResponse[dict[str, str]]:
    """Return process liveness status."""
    return DataResponse(data={"status": "ok"})


@health_router.get("/ready", response_model=DataResponse[dict[str, str]])
async def ready(request: Request, db: Session = Depends(get_db)) -> DataResponse[dict[str, str]]:
    """Verify MySQL and location-store readiness."""
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        raise ApiError(503, "DATABASE_UNAVAILABLE", "The MySQL database is unavailable") from exc
    store = request.app.state.location_store
    try:
        if not await store.healthcheck():
            raise RuntimeError("Location store healthcheck failed")
    except Exception as exc:
        raise ApiError(503, "LOCATION_STORE_UNAVAILABLE", "MongoDB is unavailable") from exc
    return DataResponse(
        data={"status": "ready", "mysql": "ok", "locationStore": store.backend_name}
    )


api_router.include_router(health_router)
