# UniForge

**UniForge** is a full-stack student IT collaboration platform for university developers, designers, and competitive programmers. Students can publish open-source projects, recruit balanced hackathon and ICPC teams, manage contributor applications and roles, chat inside project workspaces, and build a verifiable student portfolio.

---

## Features

- **Explore Hub (Hugging Face–Inspired Catalog)** — Filter projects, hackathons, and competitions by category, roles needed, tech stack, and university (`SDU`, `KBTU`, `Nazarbayev University`, `AITU`), with live search, sorting, pagination, and a static-option listing creator.
- **Tailored Detail Pages & Team Workspaces** — Projects track active student contributors and likes; hackathons and competitions showcase open roles and teammate capacity (`current / max`).
- **Applications, Roles & Moderation** — Students can request to contribute or join teams, while listing owners can review/accept/decline applications, manage member access roles, remove or block members, and collaborate via built-in project chat.
- **Student Profiles & Portfolios** — Editable student profile with avatar photo cropper, static university/role/skill selectors, social links (GitHub, LinkedIn, Telegram), and personal project management.
- **JWT Authorization & Validation** — Secure student registration and login backed by `PyJWT`, `bcrypt` password hashing, Pydantic v2 validation, and full-name moderation.
- **Containerized Stack** — One-command Docker Compose setup running the FastAPI app, PostgreSQL 16, and DBeaver Web (CloudBeaver).

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Python 3.12+, FastAPI, SQLAlchemy 2.0, Pydantic v2, Uvicorn |
| **Auth & Security** | PyJWT (HS256 Bearer tokens), bcrypt |
| **Database** | PostgreSQL 16 (`psycopg` v3 driver) |
| **Frontend** | HTML5, Vanilla CSS3, Vanilla JavaScript (served directly by FastAPI) |
| **DevOps & Tooling** | Docker, Docker Compose, CloudBeaver (DBeaver Web), Pytest |

---

## Project Structure

```text
UniForge/
├── backend/
│   ├── routers/
│   │   ├── auth.py            # Register, login, profile (/me), logout, options
│   │   └── listings.py        # Listings CRUD, likes, applications, members, blocks, chat
│   ├── tests/
│   │   └── test_api.py        # Pytest API test suite
│   ├── config.py              # Environment settings & static platform catalogs
│   ├── database.py            # SQLAlchemy engine & session dependency
│   ├── main.py                # FastAPI app, CORS, lifespan, static frontend mount
│   ├── models.py              # ORM models (User, Listing, Membership, Request, Chat, etc.)
│   ├── name_moderation.py     # Name validation / moderation checks
│   ├── requirements.txt       # Python dependencies
│   ├── schemas.py             # Pydantic request/response schemas
│   └── security.py            # bcrypt hashing & JWT token utilities
├── frontend/
│   ├── profile/               # Student profile, avatar cropper & project editor
│   ├── auth.html / .css / .js # Sign In & Student Registration page
│   ├── auth-client.js         # Shared JWT API client & navbar session sync
│   ├── explore.html / .css / .js
│   ├── project.html / .css / .js & project-chat.js
│   ├── start.html / start.js  # Landing page
│   ├── data.js                # Shared catalog data & helpers
│   └── style.css              # Design tokens & base styles
├── Dockerfile
├── docker-compose.yml         # FastAPI + PostgreSQL + DBeaver (CloudBeaver)
├── .env.example
└── README.md
```

---

## Getting Started

### Option 1: Run with Docker Compose (Recommended)

1. *(Optional)* Copy `.env.example` to `.env` and customize secrets/ports:
   ```bash
   cp .env.example .env
   ```
2. Build and start all services (`uniforge`, `postgres`, `dbeaver`):
   ```bash
   docker compose up --build -d
   ```
3. Open the services in your browser:
   - **UniForge App**: `http://localhost:8000`
   - **Sign In / Register**: `http://localhost:8000/auth.html`
   - **Explore Hub**: `http://localhost:8000/explore.html`
   - **API Docs (Swagger UI)**: `http://localhost:8000/docs`
   - **DBeaver Web (CloudBeaver)**: `http://localhost:8978`

To stop the containers:
```bash
docker compose down
```

#### Viewing the Database in DBeaver (CloudBeaver)
1. Open `http://localhost:8978` and complete the one-time admin setup wizard.
2. Click **+** → **New Connection** → **PostgreSQL** and enter:
   - **Host**: `postgres` *(or `localhost` if using Desktop DBeaver)*
   - **Port**: `5432`
   - **Database**: `uniforge`
   - **Username**: `uniforge`
   - **Password**: `uniforge`
3. Browse `uniforge` → `Databases` → `uniforge` → `Schemas` → `public` → `Tables`.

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
2. Make sure PostgreSQL is running and set `UNIFORGE_DATABASE_URL` (defaults to `postgresql+psycopg://uniforge:uniforge@localhost:5432/uniforge`).
3. Start the FastAPI server:
   ```bash
   uvicorn backend.main:app --reload
   ```

---

## Key API Endpoints

| Group | Endpoints |
| --- | --- |
| **Health** | `GET /api/health` |
| **Auth & Profile** | `GET /api/auth/options`, `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/me`, `POST /api/auth/logout` |
| **Listings** | `GET /api/listings`, `GET /api/listings/mine`, `GET /api/listings/joined`, `GET /api/listings/{id}`, `POST /api/listings`, `PUT /api/listings/{id}`, `DELETE /api/listings/{id}` |
| **Engagement** | `POST /api/listings/{id}/like`, `POST /api/listings/{id}/contribute` |
| **Applications & Team** | `GET /api/listings/applications/mine`, `GET /api/listings/{id}/applications`, `PATCH /api/listings/{id}/applications/{request_id}`, `PATCH/DELETE /api/listings/{id}/members/{user_id}`, `GET/PUT/DELETE /api/listings/{id}/blocks/{user_id}` |
| **Workspace Chat** | `GET /api/listings/{id}/messages`, `POST /api/listings/{id}/messages` |

---

## Running Tests

The automated API test suite runs against an isolated in-memory database:

```bash
pytest -v backend/tests/test_api.py
```

---

## Environment Variables

See `.env.example` for all configurable options:

- `UNIFORGE_PORT` — Host port for the FastAPI app (default `8000`)
- `UNIFORGE_SECRET_KEY` — Secret key used to sign HS256 JWT tokens
- `UNIFORGE_TOKEN_EXPIRE_MINUTES` — JWT access token lifetime in minutes (default `10080` / 7 days)
- `UNIFORGE_DATABASE_URL` — SQLAlchemy PostgreSQL connection string
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT` — PostgreSQL container settings
- `DBEAVER_PORT` — Host port for CloudBeaver web UI (default `8978`)
