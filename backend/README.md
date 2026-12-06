# CLMS Core Backend

FastAPI modular monolith for the first backend scope:

- Parent registration, login and JWT authorization.
- Parent-child creation, invitations, roles and revocation.
- Tracking-device registration, one-time device credentials and pairings.
- Circular and four-point polygon safe zones with immutable audit history.
- MySQL mappings for the existing `database/mysql` schema.

## Local development

Python 3.12 is required.

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
Copy-Item .env.example .env
uvicorn app.main:app --reload
```

The API is served at `http://localhost:8000`, Swagger at
`http://localhost:8000/docs`, and the readiness endpoint at
`http://localhost:8000/health/ready`.

The database schema must be created from the repository migrations in order:

1. `database/mysql/migrations/V1__initial_schema.sql`
2. `database/mysql/migrations/V2__parent_mfa_factor.sql`

Alternatively, start the API and MySQL together:

```powershell
docker compose -f compose.yml up --build
```

## API summary

All protected endpoints require `Authorization: Bearer <accessToken>`.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me` |
| Children | `POST/GET /api/v1/children`, `GET/PATCH /api/v1/children/{childId}` |
| Access | invite, accept, list and revoke below `/api/v1/children/{childId}/access` |
| Devices | register/list below `/api/v1/children/{childId}/devices` |
| Pairings | pair/list/unpair through device and pairing endpoints |
| Safe zones | create/list/get/update/deactivate/audit below `/api/v1/children/{childId}/safe-zones` |

Device tokens are returned only once during registration. Only an active guardian may
write child, device and safe-zone configuration. Viewers may read resources but cannot
modify them.

## Verification

```powershell
python -m pytest
ruff check app tests
```

