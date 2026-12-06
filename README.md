# UniForge

**UniForge** is a full-stack student IT collaboration platform built for university developers, designers, researchers, and competitive programmers across Kazakhstan. Students can publish open-source projects, recruit balanced hackathon and ICPC teams, auto-detect project tech stacks from GitHub, collaborate inside encrypted media-rich workspace chats, customize Light/Dark and university-logo themes, and manage verifiable student portfolios.

---

## Key Features

- **Kazakhstan University Catalog & Email Compatibility** — Supports 49 Kazakhstan universities (`SDU`, `KBTU`, `Nazarbayev University`, `AITU`, `KazNU (Al-Farabi)`, `Satbayev University`, `ENU`, `IITU`, and more), official KZ academic email verification (`.edu.kz`, `.ac.kz`, and recognized KZ university domains), 26 IT roles, and 59 categorized technologies.
- **Light/Dark & University Logo Themes** — Instant theme switching (`Light` / `Dark`) plus per-university logo-derived color palettes (`Auto (My Uni)`, `UniForge Default`, or any Kazakhstan university) persisted in `localStorage`.
- **Explore Hub & Tailored Workspaces** — Searchable multi-dimensional filters (listing type, roles, tech stack, university), live search, sorting, pagination, and responsive mobile/tablet navigation. Hackathon & competition listings highlight open roles and team capacity (`current / max`), while project listings focus on tech stacks, GitHub repos, likes, and contributors.
- **Automatic GitHub Tech Stack Extraction** — Inspects public GitHub repositories (`/repos/{owner}/{repo}`, topics, `/languages`, and manifests in both the root and common monorepo directories like `backend/` and `frontend/`) to populate tech stacks on creation, GitHub URL updates, or owner `"Sync from GitHub"` actions.
- **Per-Field Inline Editing & Title History** — Inline per-field Edit / Save / Cancel controls directly in Student Profiles (Name, University, Role, About, Skills, and social links with GitHub/LinkedIn/Telegram icons) and owner-only inline editing + delete controls on project/event pages. Renaming an event or listing automatically records and displays previous titles.
- **Encrypted Rich Workspace Chat** — Per-listing HKDF-SHA256 + AES-256-GCM encryption at rest (`enc:v1:` text and `UFENC1` binary attachments) for active project/team members, featuring deterministic per-user colors, sender avatars, image/video/file uploads, and WhatsApp/Telegram-style live voice recording with interactive waveform playback (`▶`/`⏸`, click-to-seek bars, `1x`/`1.5x`/`2x` playback speed).
- **Student Profiles & Avatars** — Profile avatar upload, cropper modal, and deletion served under `/uploads/avatars/`, personal owned/joined projects, and application status tracking.
- **Normalized Database Schema** — Normalized SQLAlchemy 2.0 tables (`universities`, `roles`, `technologies`, `user_technologies`, `listing_roles`, `listing_technologies`, `listing_title_history`, `message_attachments`) with idempotent startup migration and catalog seeding for both PostgreSQL and SQLite.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Python 3.12+, FastAPI, SQLAlchemy 2.0, Pydantic v2, Uvicorn, `httpx` |
| **Security & Crypto** | PyJWT (HS256 Bearer tokens), `bcrypt`, `cryptography` (HKDF-SHA256 + AES-256-GCM) |
| **Database** | PostgreSQL 16 (`psycopg` v3 driver; SQLite supported for testing) |
| **Frontend** | HTML5, Vanilla CSS3, Vanilla JavaScript (served directly by FastAPI with `no-cache` headers) |
| **DevOps & Tooling** | Docker, Docker Compose, Adminer, Pytest |

---

## Project Structure

```text
UniForge/
├── backend/
│   ├── routers/
│   │   ├── auth.py              # Register, login, profile (/me), avatar uploads, /options, logout
│   │   └── listings.py          # Listings CRUD, GitHub extract, likes, applications, members, encrypted chat & attachments
│   ├── services/
│   │   ├── chat_crypto.py       # Per-listing HKDF + AES-256-GCM message & attachment encryption
│   │   └── github_analyzer.py   # GitHub repository & monorepo manifest tech stack extractor
│   ├── tests/
│   │   └── test_api.py          # Automated Pytest API test suite (14 tests)
│   ├── catalog.py               # 49 Kazakhstan universities, logo palettes, KZ email validation, roles & tech catalog
│   ├── catalog_sync.py          # Idempotent schema migration, catalog seeding & normalized FK/M2M sync
│   ├── config.py                # Environment settings & catalog re-exports
│   ├── database.py              # SQLAlchemy engine, Base & session dependency
│   ├── main.py                  # FastAPI app, CORS, no-cache frontend middleware, lifespan & static mounts
│   ├── models.py                # Normalized ORM models (User, Listing, University, Role, Technology, Chat, Attachments, etc.)
│   ├── name_moderation.py       # Full-name moderation rules
│   ├── requirements.txt         # Python dependencies
│   ├── schemas.py               # Pydantic v2 request/response schemas
│   └── security.py              # bcrypt hashing & JWT helpers
├── frontend/
│   ├── profile/                 # Profile page, avatar cropper, inline editors, owned/joined listings & applications
│   ├── auth.html / .css / .js   # Sign In & Student Registration page
│   ├── auth-client.js           # Shared JWT API client, token/origin helpers & navbar session sync
│   ├── avatar-sync.js           # Navbar avatar synchronization
│   ├── catalog-ui.js            # Dynamic /api/auth/options loader & searchable select/chip helpers
│   ├── data.js                  # Shared catalog & API helpers
│   ├── explore.html / .css / .js# Explore Hub, filters, pagination, create modal & GitHub auto-detect
│   ├── project.html / .css / .js# Listing detail page, owner inline editors, title history & membership management
│   ├── project-chat.js          # Encrypted workspace chat, file/media blobs & WhatsApp/Telegram voice recorder/player
│   ├── start.html / start.js    # Landing page
│   ├── style.css                # Design tokens, dark mode variables, theme bar & shared styles
│   └── theme.js                 # Light/Dark & university logo palette controller
├── Dockerfile
├── docker-compose.yml           # FastAPI + PostgreSQL 16 + Adminer
├── .env.example
└── README.md
```

---

## Getting Started

### Option 1: Run with Docker Compose (Recommended)

1. *(Optional)* Copy `.env.example` to `.env` and customize secrets or ports:
   ```bash
   cp .env.example .env
   ```
2. Build and start all services (`uniforge`, `postgres`, `adminer`):
   ```bash
   docker compose up --build -d
   ```
3. Open the services in your browser:
   - **UniForge App**: `http://localhost:8000`
   - **Sign In / Register**: `http://localhost:8000/auth.html`
   - **Explore Hub**: `http://localhost:8000/explore.html`
   - **API Docs (Swagger UI)**: `http://localhost:8000/docs`
   - **Adminer (Database UI)**: `http://localhost:8080` *(Server: `postgres`, User: `uniforge`, DB: `uniforge`)*

To stop the containers:
```bash
docker compose down
```

---

### Option 2: Run Locally (Without Docker)

1. Create and activate a virtual environment, then install dependencies:
   ```bash
   python -m venv .venv
   # Windows PowerShell:
   .\.venv\Scripts\Activate.ps1
   # macOS / Linux:
   source .venv/bin/activate

   pip install -r backend/requirements.txt
   ```
2. Ensure PostgreSQL is running and set `UNIFORGE_DATABASE_URL` (defaults to `postgresql+psycopg://uniforge:uniforge@localhost:5432/uniforge`).
3. Start the FastAPI server:
   ```bash
   uvicorn backend.main:app --reload
   ```

---

## Key API Endpoints

| Group | Endpoints |
| --- | --- |
| **Health** | `GET /api/health` |
| **Auth & Profile** | `GET /api/auth/options`, `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/me`, `POST/DELETE /api/auth/me/avatar`, `POST /api/auth/logout` |
| **Listings & GitHub** | `GET /api/listings`, `GET /api/listings/mine`, `GET /api/listings/joined`, `GET /api/listings/{id}`, `POST /api/listings`, `PUT /api/listings/{id}`, `DELETE /api/listings/{id}`, `POST /api/listings/extract-tech` |
| **Engagement** | `POST /api/listings/{id}/like`, `POST /api/listings/{id}/contribute` |
| **Applications & Team** | `GET /api/listings/applications/mine`, `GET /api/listings/{id}/applications`, `PATCH /api/listings/{id}/applications/{request_id}`, `PATCH/DELETE /api/listings/{id}/members/{user_id}` |
| **Encrypted Workspace Chat** | `GET /api/listings/{id}/messages`, `POST /api/listings/{id}/messages`, `POST /api/listings/{id}/messages/upload`, `GET /api/listings/{id}/attachments/{attachment_id}` |

---

## Running Tests

The automated API test suite runs against an isolated in-memory SQLite database (with FastAPI lifespan schema seeding & mocked GitHub API calls):

```bash
pytest -v backend/tests/test_api.py
```

All 14 tests cover registration/login validation, Kazakhstan university email enforcement, normalized SQLAlchemy relations, project role removal, event title history, GitHub monorepo tech extraction, owner inline editing permissions, avatar uploads, and AES-256-GCM encrypted chat & attachment access control.

---

## Environment Variables

See `.env.example` and `docker-compose.yml` for configurable options:

- `UNIFORGE_PORT` — Host port for the FastAPI app (default `8000`)
- `UNIFORGE_SECRET_KEY` — Secret key used to sign HS256 JWT tokens
- `UNIFORGE_CHAT_KEY` — Optional separate master key for HKDF chat encryption (defaults to `UNIFORGE_SECRET_KEY`)
- `UNIFORGE_TOKEN_EXPIRE_MINUTES` — JWT access token lifetime in minutes (default `10080` / 7 days)
- `UNIFORGE_DATABASE_URL` — SQLAlchemy PostgreSQL connection string
- `UNIFORGE_UPLOADS_DIR` — Upload root directory for avatars and encrypted chat attachments
- `GITHUB_TOKEN` — Optional GitHub personal access token for higher GitHub API rate limits during tech extraction
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT` — PostgreSQL container settings
- `ADMINER_PORT` — Host port for Adminer web UI (default `8080`)
