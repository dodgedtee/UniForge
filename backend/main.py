"""UniForge FastAPI application entrypoint."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, text

from backend.config import FRONTEND_DIR, UPLOADS_DIR
from backend.database import Base, engine
from backend.routers import auth, listings


def _ensure_user_avatar_column(connection) -> None:
    inspector = inspect(connection)
    if "users" not in inspector.get_table_names():
        return
    columns = {col["name"] for col in inspector.get_columns("users")}
    if "avatar_url" not in columns:
        connection.execute(
            text("ALTER TABLE users ADD COLUMN avatar_url VARCHAR(255) NOT NULL DEFAULT ''")
        )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    with engine.begin() as connection:
        _ensure_user_avatar_column(connection)
        listings.backfill_memberships(connection)
    yield


app = FastAPI(
    title="UniForge API",
    description="Student IT collaboration, projects, hackathons, and JWT authorization backend.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:8000",
        "http://localhost:8000",
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://127.0.0.1:3000",
        "http://localhost:3000",
        "null",
    ],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(listings.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {"status": "ok", "service": "uniforge-api"}


@app.get("/", include_in_schema=False)
def root_redirect():
    return RedirectResponse(url="/start.html")


UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")

if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
