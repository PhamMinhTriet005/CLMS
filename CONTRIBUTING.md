# Contributing to CLMS

All contributors must adhere to these engineering standards to maintain system dependability, security, and code consistency across the backend, frontend, and database layers.

---

## 1. Branching & Git Hygiene

- **Protected branches**: Never push directly to `main`. Develop inside feature/task branches (e.g., `triet/hardcore`, `fe/<feature>`, `be/<feature>`, `db/<migration>`, `fix/<issue>`, `ops/<task>`).
- **Never commit secrets or generated artifacts**:
  - `.env`, `node_modules/`, `frontend/dist/`, `.venv/`, `__pycache__/`, `.pytest_cache/`, `.ruff_cache/` are excluded by [.gitignore](.gitignore).
  - **AI artifacts**: Any AI planning notes, rules, or walkthroughs must stay in `.agent/` or `~/.agent/` and must **never** be committed or pushed to GitHub.
- **Android Mobile App isolation**: The companion Android repository (`ChildrenLocationMonitoringSystem`) is maintained separately; verify REST/MQTT contract compatibility before modifying shared API shapes.

---

## 2. Commit Message Convention (Conventional Commits)

Format: `<type>(<scope>): <imperative summary>`

| Type | Usage |
| :--- | :--- |
| `feat` | New user-facing or API capability |
| `fix` | Bug fix or reliability/safety remediation |
| `refactor` | Code restructuring with no behavior change |
| `style` | Formatting, linting, or style-guide conformance |
| `docs` | Documentation updates (`README.md`, `CONTRIBUTING.md`, etc.) |
| `test` | Adding or updating automated tests |
| `chore` | Build scripts, `.gitignore`, dependency updates |

Examples:
- `feat(be): add TOTP MFA enrollment and safe-zone rollback`
- `feat(fe): implement live monitoring map and landing page`
- `fix(db): align MongoDB schema validator with geofenceVotes`

---

## 3. Coding Style Standards

### Python Backend — Google Python Style Guide
- **Max line length**: `100` characters.
- **Docstrings**: Google-style docstrings on all modules, public classes, and public functions (`[tool.ruff.lint.pydocstyle] convention = "google"`).
- **Type annotations**: Full PEP 484 / Python 3.12+ type hints (`X | Y`, `list[...]`, `dict[...]`).
- **Encapsulation**: Avoid cross-module private (`_helper`) imports; expose clean public functions.
- **Verification before commit**:
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe -m ruff format --check app tests
  .\.venv\Scripts\python.exe -m ruff check app tests
  .\.venv\Scripts\python.exe -m pytest -v
  ```

### TypeScript / React Frontend — Google TypeScript Style Guide
- **Strict TypeScript**: `"strict": true`, `noUnusedLocals`, `noUnusedParameters`, `consistent-type-imports`.
- **ESLint 9 Rules**: Braces required (`curly`), strict equality (`===` / `!==`), `const` by default, zero React Compiler / Hooks violations (`eslint-plugin-react-hooks`).
- **Modular Structure**: Single-responsibility feature modules under `src/features/`, typed REST/WebSocket clients under `src/services/`, and JSDoc on exported services and safety/geometry helpers.
- **Verification before commit**:
  ```powershell
  cd frontend
  npm run typecheck
  npm run lint
  npm test
  npm run build
  ```

---

## 4. Database Migration Discipline

- Never mutate historical applied SQL migrations (`V1__...`, `V2__...`) silently; add sequential migrations (`V3__...`, `V4__...`).
- Keep SQLAlchemy ORM models in `backend/app/db/models.py` compatible with both **MySQL 8** and **SQLite** (used by fast deterministic `pytest` runs).
- Update `database/mongodb/validators/` and `database/mongodb/indexes/` whenever telemetry document structures evolve.

---

## 5. Pull Request / Milestone Checklist

- [ ] Code passes `ruff check`, `ruff format --check`, and `pytest` (backend)
- [ ] Code passes `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` (frontend)
- [ ] Mobile App API/MQTT contracts remain 100% backward compatible
- [ ] `git status` and `git ls-files` contain zero `.env`, `node_modules`, `dist`, `.venv`, or `.agent` files
- [ ] Relevant README files updated for new endpoints, env vars, or workflows
