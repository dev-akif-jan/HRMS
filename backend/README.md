# Codeexpedition Internal Platform API

Internal platform for **Codeexpedition** (multi-tenant companies). Modules: **leave & holidays**, **inventory** (catalog and assignments), **HR**, and **platform admin**. One **modular monolith**: one deployable app with clear domain boundaries.

---

## Tech stack

| Layer | Technology |
|--------|------------|
| **API** | [FastAPI](https://fastapi.tiangolo.com/) (Python 3.11+) |
| **DB** | [PostgreSQL](https://www.postgresql.org/) |
| **ORM** | [SQLAlchemy 2](https://www.sqlalchemy.org/) (async) |
| **DB driver** | [asyncpg](https://magicstack.github.io/asyncpg/) |
| **Migrations** | [Alembic](https://alembic.sqlalchemy.org/) |
| **Validation / settings** | [Pydantic v2](https://docs.pydantic.dev/), [pydantic-settings](https://docs.pydantic.dev/latest/concepts/pydantic_settings/) |
| **Auth** | JWT ([python-jose](https://github.com/mpdavis/python-jose)), passwords ([passlib](https://passlib.readthedocs.io/) + bcrypt) |

---

## Project structure

```
backend/
├── alembic/                  # Migration scripts
│   ├── env.py                # Async engine; imports all models for metadata
│   └── versions/             # Revision files (e.g. initial schema)
├── app/
│   ├── main.py               # FastAPI app: mounts routers under /api/v1/…
│   ├── core/
│   │   ├── config.py         # Environment-based settings
│   │   ├── constants.py      # Single-org settings row id (Codeexpedition)
│   │   ├── database.py       # Async engine, session factory, declarative Base
│   │   └── security.py       # Password hashing, JWT encode/decode helpers
│   ├── models/               # SQLAlchemy models (single metadata for Alembic)
│   ├── auth/                 # Login, invite, JWT refresh (routers + services)
│   ├── users/                # Users, teams, roles, invitations
│   ├── leave_management/     # Leave requests, approvals, holidays, calendar data
│   └── inventory/            # Items, assignments (HR + employees)
├── docs/
│   └── database_schema.md    # Tables, enums, approval workflow notes
├── .env.example              # Copy to .env and fill in secrets
├── alembic.ini
├── pyproject.toml
└── README.md
```

**Conventions:** Each domain package typically adds `schemas.py` (Pydantic), `service.py` (business logic and DB transactions), and `router.py` (HTTP only). Shared dependencies (e.g. current user from JWT) live under `app/auth` or `app/core` as they are implemented.

---

## How to run (local development)

### Prerequisites

- Python **3.11+**
- **PostgreSQL** running locally (or a connection string to a dev instance)

### Setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -e .
cp .env.example .env
```

Edit `.env` and set at least:

- **`DATABASE_URL`** — async SQLAlchemy URL, e.g.  
  `postgresql+asyncpg://USER:PASSWORD@localhost:5432/company_platform`
- **`SECRET_KEY`** — strong random string for signing JWTs (e.g. `openssl rand -hex 32`)

### Create the PostgreSQL database (once)

The URL points at a **database name** (last path segment). That database must exist; Alembic does not create the cluster database for you.

```bash
createdb company_platform
# If your OS user is not a Postgres superuser, use:
#   psql -U postgres -h localhost -c "CREATE DATABASE company_platform;"
```

Use the **same database name** as in `DATABASE_URL` (default: `company_platform`).

### Database migrations

```bash
alembic upgrade head
```

**Troubleshooting**

| Error | What to do |
|--------|------------|
| `column users.company_id does not exist` | Your app code is newer than the database. Run **`alembic upgrade head`** (from `backend/`). |
| `database "company_platform" does not exist` | Create the DB (see above), or fix the name in `DATABASE_URL`. |
| `Connection refused` | Start PostgreSQL (`brew services start postgresql@16`, Docker, etc.). |
| `password authentication failed` | Fix `USER:PASSWORD` in `DATABASE_URL` to match your Postgres role. |

The first revision seeds **one row** in `organization_settings` (name **Codeexpedition**, fixed id in `app/core/constants.py`). If you previously applied an **older** draft of this migration (with a `companies` table), drop and recreate the database or reset Alembic history before upgrading — the revision id did not change.

### Create extra login users

If the database already has users, **bootstrap does not add another admin**. Use the CLI:

```bash
python -m app.cli.create_user \
  --email colleague@example.com \
  --password 'YourSecurePassword' \
  --full-name "Jane Doe" \
  --role employee \
  --company codeexpedition
```

Roles: `platform_admin` (omit `--company`), `hr`, `inventory_admin`, `team_lead`, `employee` (require `--company <slug>`). Optional: `--team "General"`, `--leave-balance 25`.

### Start the API

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- **Health:** [http://localhost:8000/health](http://localhost:8000/health)
- **OpenAPI docs:** [http://localhost:8000/docs](http://localhost:8000/docs)

**Uvicorn troubleshooting**

| Error | What to do |
|--------|------------|
| `[Errno 48] Address already in use` | Something else is bound to port **8000** (often another uvicorn). Stop it, or use another port: `uvicorn app.main:app --reload --host 0.0.0.0 --port 8001`. If you change the port, point the frontend at it: set `VITE_API_BASE_URL=http://127.0.0.1:8001` in `frontend/.env`, or update the `proxy` `target` in `frontend/vite.config.ts` to match. |
| Find what is using port 8000 (macOS/Linux) | `lsof -i :8000` — then `kill <PID>` to stop that process if it is safe to do so. |
| Startup fails with **bcrypt** / **passlib** / `AttributeError: module 'bcrypt' has no attribute '__about__'` | The app uses the **`bcrypt`** package directly (see `app/core/security.py`). Run `pip install -e .` so dependencies match `pyproject.toml`. Remove old `passlib` if you still have it: `pip uninstall passlib -y`. |

---

## Frontend (`../frontend`)

The React app lives in **`../frontend`** (Vite + TypeScript). See the **root** `../README.md` for running both services and Docker Compose.

**Local dev:** `cd ../frontend && npm install && npm run dev` → **http://localhost:5173** (Vite proxies `/api` to this API on port 8000).

**API docs (no UI):** [http://localhost:8000/docs](http://localhost:8000/docs)

---

## Related docs

- **Schema & workflow:** `docs/database_schema.md`
