# Database schema (PostgreSQL)

**Scope:** This deployment is **single-organization** — built for **Codeexpedition** only. There is no multi-tenant `company_id` on users, teams, or leave records. Workflow toggles live in one row: `organization_settings`.

## Entity overview

| Table | Purpose |
|--------|---------|
| `organization_settings` | **Single row** — display name + `require_team_lead_approval` / `require_admin_approval` |
| `teams` | Org unit; optional `team_lead_id` |
| `users` | People: role, hierarchy (`manager_id`), team, leave balance, status; **`email` unique globally** |
| `invitations` | Email invite + token lifecycle before user activates |
| `refresh_tokens` | Revocable refresh sessions (JWT refresh flow) |
| `leave_types` | Paid/unpaid categories; **`code` unique** |
| `leave_requests` | Application + two-stage approval columns + `status` |
| `public_holidays` | Calendar (manual/API import later) |
| `inventory_items` | Phase 2 scaffold |
| `inventory_assignments` | Phase 2 scaffold |

## Roles

`UserRole` enum: `owner`, `admin`, `team_lead`, `employee`.  
`owner` is super-admin for this organization.

## Approval workflow (configurable)

`organization_settings.require_team_lead_approval` and `require_admin_approval` gate steps (loaded by ID `00000000-0000-0000-0000-000000000001`; see `app/core/constants.py`).

- If only admin: new requests enter `pending_admin` (or `pending_team_lead` skipped in service layer).
- If team lead then admin: `pending_team_lead` → `pending_admin` → `approved` / `rejected`.
- `leave_requests` stores both stage decisions and a single `status` for filtering and calendar APIs.

## Indexes (calendar / listings)

- `leave_requests (start_date, end_date)` — overlap queries
- `leave_requests (status)`

## IDs

UUID primary keys on entities. The settings row uses a **fixed UUID** so services can load it without extra queries by slug.

---

## Backend folder layout (modular monolith)

```
backend/
├── alembic/
│   ├── env.py                 # async migrations (asyncpg)
│   └── versions/
├── app/
│   ├── main.py                # FastAPI app factory, router mounting
│   ├── core/
│   │   ├── config.py          # pydantic-settings
│   │   ├── constants.py     # organization settings id (single-org)
│   │   ├── database.py        # AsyncSession, Base, get_db
│   │   └── security.py        # password hashing, JWT helpers
│   ├── models/                # SQLAlchemy (single metadata for Alembic)
│   ├── auth/
│   │   └── router.py          # + services/schemas/deps (next steps)
│   ├── users/
│   ├── leave_management/
│   └── inventory/             # Phase 2 scaffold
├── docs/
│   └── database_schema.md
├── pyproject.toml
└── README.md
```

**Conventions (next steps):** each domain package gains `schemas.py` (Pydantic v2), `service.py` (transactions), `router.py` (thin HTTP). Shared JWT user loading lives in `app/auth/dependencies.py` (to be added) and is injected into leave/users routes.
