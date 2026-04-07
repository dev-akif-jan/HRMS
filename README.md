# Codeexpedition internal platform

Full-stack internal app: **FastAPI** backend + **React (Vite, TypeScript)** frontend.

- **Backend:** `backend/` — PostgreSQL, SQLAlchemy, Alembic, JWT auth, leave workflow, holidays, bootstrap admin.
- **Frontend:** `frontend/` — React 19, TanStack Query, Zustand, Tailwind CSS v4, React Router.

## Quick start (local, two terminals)

### 1. Database & API

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -e .
cp .env.example .env
# Edit .env: DATABASE_URL, SECRET_KEY, optional BOOTSTRAP_* 
createdb company_platform   # or use Docker only for Postgres
alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

On first startup the API **bootstraps** a default owner user and leave types if the `users` table is empty (see `app/bootstrap.py` and env vars in `.env.example`).

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** — Vite proxies `/api` to `http://127.0.0.1:8000`.

Sign in with the bootstrap account (default: `admin@codeexpedition.local` / `changeme` unless you changed env).

## Deploy with Docker Compose

From this directory:

```bash
export SECRET_KEY=$(openssl rand -hex 32)
export BOOTSTRAP_ADMIN_PASSWORD='your-secure-password'
docker compose up --build
```

- **Web UI:** http://localhost (nginx serves the SPA and proxies `/api/*` to the API).
- **API only:** http://localhost:8000 (e.g. `/docs`).

Set strong `SECRET_KEY` and `BOOTSTRAP_ADMIN_PASSWORD` in production. Change the bootstrap email/password after first login or via DB.

## Project layout

```
codeexpedition_apps/
├── backend/          # FastAPI app
├── frontend/         # Vite + React
├── docker-compose.yml
└── README.md
```

## Documentation

- API schema notes: `backend/docs/database_schema.md`
- Backend env and commands: `backend/README.md`
