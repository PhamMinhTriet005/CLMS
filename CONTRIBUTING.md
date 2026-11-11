# Contributing Guidelines

All contributors must follow this workflow to maintain repository stability, prevent merge conflicts, and ensure software quality across all modules.

---

## 1. Branch Naming Conventions

Direct pushes to the `main` branch are strictly prohibited. Every feature, bug fix, or operational task must be developed in a dedicated branch branched off from the latest `main`.

### Format
`<prefix>/<short-description>`

### Allowed Prefixes
- `fe/`   : Web-Frontend tasks (e.g., `fe/login-page`, `fe/dashboard-view`)
- `be/`   : Backend-Server tasks (e.g., `be/auth-api`, `be/mqtt-handler`)
- `db/`   : Database migrations & schema changes (e.g., `db/create-users-table`, `db/add-gps-indexes`)
- `fix/`  : Cross-cutting bug fixes (e.g., `fix/fe-navbar-overflow`, `fix/be-token-expired`)
- `ops/`  : DevOps, CI/CD, scripts, and repository governance (e.g., `ops/update-precommit`, `ops/codeowners`)

---

## 2. Commit Message Conventions (Conventional Commits)

Commit messages must follow the Conventional Commits specification:

`<type>(<scope>): <short description>`

### Allowed Types
- `feat`     : A new feature
- `fix`      : A bug fix
- `refactor` : Code change that neither fixes a bug nor adds a feature
- `style`    : Formatting, white-space, semicolon fixes (no functional change)
- `docs`     : Documentation changes only (`README`, API contracts, etc.)
- `chore`    : Build process, dependency updates, tooling configuration

### Examples
- `feat(fe): add real-time map tracking component`
- `feat(be): integrate mqtt broker for telemetry`
- `fix(db): correct foreign key constraint in location history`
- `docs: update api contract for auth endpoints`

---

## 3. Development Workflow

1. **Keep branches updated:** Always pull the latest `main` before starting new work:
   ```bash
   git checkout main
   git pull origin main
   git checkout -b <prefix>/<feature-name>