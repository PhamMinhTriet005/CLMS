"""SQLAlchemy engine and per-request database session dependency."""

from collections.abc import Generator
from typing import Any

from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings

engine = create_engine(settings.database_url, pool_pre_ping=True, pool_recycle=1800)


@event.listens_for(engine, "connect")
def _force_mysql_utc_timezone(dbapi_connection: Any, _connection_record: Any) -> None:
    """Ensure MySQL sessions store and compute `TIMESTAMP` columns in UTC."""
    if engine.dialect.name != "mysql":
        return
    cursor = dbapi_connection.cursor()
    try:
        cursor.execute("SET time_zone = '+00:00'")
    finally:
        cursor.close()


SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    """Yield a scoped SQLAlchemy session and roll back on unhandled errors."""
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
