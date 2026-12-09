# CLMS_ChildrenLocationManagementSystem
## Parent web frontend

See [frontend setup](frontend/README.md), the [implementation plan](docs/frontend/frontend-implementation-plan.md), and the [confirmed telemetry](docs/frontend/frontend-telemetry.md). The React mock frontend covers phases 3 and 4, including safe-zone editing and mock MFA. Backend integration is phase 5. See the [phase-four guide](docs/frontend/frontend-phase4.md).

Telemetry is latitude, longitude, accuracy, speed, altitude, Device ID, and battery. The inferred X/Y/Z are removed. Mobile ingestion uses MQTT; the web consumes backend APIs and events.
