"""Reset or verify the local CLMS MySQL schema from migration files."""

from __future__ import annotations

import argparse
from pathlib import Path
from urllib.parse import unquote, urlparse

import pymysql
from dotenv import dotenv_values

REPO_ROOT = Path(__file__).resolve().parents[2]
MIGRATIONS_DIR = REPO_ROOT / "database" / "mysql" / "migrations"
DEFAULT_ENV_PATH = REPO_ROOT / "backend" / ".env"

EXPECTED_TABLES = {
    "alert_events",
    "child",
    "child_device_pairing",
    "child_emergency_contact",
    "child_tracking_device",
    "circular_safe_zone",
    "parent_account",
    "parent_child_access",
    "parent_mfa_factor",
    "polygon_safe_zone_vertex",
    "safe_zone",
    "safe_zone_audit_log",
    "security_audit_log",
}


def parse_mysql_url(database_url: str) -> dict[str, object]:
    """Parse a SQLAlchemy MySQL URL into PyMySQL connection kwargs."""
    normalized = database_url.replace("mysql+pymysql://", "mysql://", 1)
    parsed = urlparse(normalized)
    if parsed.scheme != "mysql":
        raise ValueError(f"Unsupported database URL scheme: {parsed.scheme}")
    return {
        "host": parsed.hostname or "localhost",
        "port": parsed.port or 3306,
        "user": unquote(parsed.username or "root"),
        "password": unquote(parsed.password or ""),
        "database": parsed.path.lstrip("/") or "clms",
        "charset": "utf8mb4",
    }


def split_sql_statements(sql_text: str) -> list[str]:
    """Split a MySQL script into executable statements, respecting DELIMITER directives."""
    delimiter = ";"
    statements: list[str] = []
    buffer: list[str] = []

    for raw_line in sql_text.splitlines():
        stripped = raw_line.strip()
        if not stripped or stripped.startswith("--"):
            continue
        if stripped.upper().startswith("DELIMITER "):
            if buffer:
                chunk = "\n".join(buffer).strip()
                if chunk:
                    statements.append(chunk)
                buffer.clear()
            delimiter = stripped.split(None, 1)[1].strip()
            continue

        buffer.append(raw_line)
        joined = "\n".join(buffer).rstrip()
        if joined.endswith(delimiter):
            statement = joined[: -len(delimiter)].strip()
            if statement:
                statements.append(statement)
            buffer.clear()

    if buffer:
        trailing = "\n".join(buffer).strip()
        if trailing:
            statements.append(trailing)
    return statements


def load_database_url(env_path: Path) -> str:
    """Load CLMS_DATABASE_URL from the backend .env file."""
    if not env_path.is_file():
        raise FileNotFoundError(f"Backend .env file not found at {env_path}")
    values = dotenv_values(env_path)
    database_url = values.get("CLMS_DATABASE_URL")
    if not database_url:
        raise ValueError("CLMS_DATABASE_URL is missing in backend/.env")
    return str(database_url)


def verify_schema(connection: pymysql.connections.Connection, database_name: str) -> None:
    """Verify all expected CLMS tables and V3/V4 columns exist."""
    with connection.cursor() as cursor:
        cursor.execute(f"USE `{database_name}`")
        cursor.execute("SHOW TABLES")
        tables = {row[0] for row in cursor.fetchall()}
        missing = EXPECTED_TABLES - tables
        if missing:
            raise RuntimeError(f"Missing expected MySQL tables: {sorted(missing)}")

        cursor.execute("SHOW COLUMNS FROM child_tracking_device LIKE 'device_name'")
        if cursor.fetchone() is None:
            raise RuntimeError("Missing V3 column child_tracking_device.device_name")

        cursor.execute("SHOW COLUMNS FROM child_tracking_device LIKE 'registered_by_parent_id'")
        if cursor.fetchone() is None:
            raise RuntimeError("Missing V4 column child_tracking_device.registered_by_parent_id")

        cursor.execute("SHOW COLUMNS FROM child_tracking_device LIKE 'child_id'")
        child_id_col = cursor.fetchone()
        if child_id_col is None or child_id_col[2] != "YES":
            raise RuntimeError("Expected V4 nullable child_tracking_device.child_id")

        cursor.execute(
            "SHOW INDEX FROM alert_events WHERE Key_name = 'ix_alert_device_type_status_time'"
        )
        if cursor.fetchone() is None:
            raise RuntimeError("Missing V5 index ix_alert_device_type_status_time on alert_events")

        print(f"MySQL schema verified ({len(tables)} tables): {sorted(tables)}")


def reset_database(
    env_path: Path, verify_only: bool = False, strict_triggers: bool = False
) -> None:
    """Drop, recreate, and migrate the CLMS MySQL database from scratch."""
    conn_kwargs = parse_mysql_url(load_database_url(env_path))
    database_name = str(conn_kwargs.pop("database"))

    connection = pymysql.connect(**conn_kwargs, autocommit=True)
    skipped_triggers = 0
    try:
        if not verify_only:
            with connection.cursor() as cursor:
                cursor.execute(f"DROP DATABASE IF EXISTS `{database_name}`")
                cursor.execute(
                    f"CREATE DATABASE `{database_name}` "
                    "CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci"
                )
            migration_files = sorted(MIGRATIONS_DIR.glob("V*__*.sql"))
            if not migration_files:
                raise FileNotFoundError(f"No migration files found in {MIGRATIONS_DIR}")

            for sql_file in migration_files:
                statements = split_sql_statements(sql_file.read_text(encoding="utf-8"))
                applied = 0
                with connection.cursor() as cursor:
                    for statement in statements:
                        upper_stmt = statement.lstrip().upper()
                        if upper_stmt.startswith("CREATE DATABASE") or upper_stmt.startswith("USE "):
                            cursor.execute(f"USE `{database_name}`")
                            applied += 1
                            continue
                        try:
                            cursor.execute(statement)
                            applied += 1
                        except pymysql.err.OperationalError as exc:
                            is_trigger = upper_stmt.startswith("CREATE TRIGGER")
                            if not strict_triggers and is_trigger and exc.args and exc.args[0] == 1419:
                                skipped_triggers += 1
                                continue
                            raise
                print(f"Applied {sql_file.name} ({applied}/{len(statements)} statements)")

        verify_schema(connection, database_name)
        if skipped_triggers > 0:
            print(
                f"WARNING: Skipped {skipped_triggers} CREATE TRIGGER statement(s) because this "
                "MySQL user lacks SUPER privilege while log_bin_trust_function_creators=OFF.\n"
                "To enable DB triggers too, run as root:\n"
                '  mysql -u root -p -e "SET GLOBAL log_bin_trust_function_creators = 1;"\n'
                "and re-run this script."
            )
    finally:
        connection.close()


def main() -> None:
    """CLI entrypoint."""
    parser = argparse.ArgumentParser(description="Reset or verify the local CLMS MySQL schema.")
    parser.add_argument("--env-file", type=Path, default=DEFAULT_ENV_PATH)
    parser.add_argument("--verify-only", action="store_true")
    parser.add_argument("--strict-triggers", action="store_true")
    args = parser.parse_args()
    reset_database(
        args.env_file,
        verify_only=args.verify_only,
        strict_triggers=args.strict_triggers,
    )


if __name__ == "__main__":
    main()
