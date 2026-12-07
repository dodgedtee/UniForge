"""UniForge FastAPI application entrypoint."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles

from backend.catalog_sync import seed_and_migrate_schema
from backend.config import FRONTEND_DIR, UPLOADS_DIR
from backend.database import engine
from backend.routers import auth, listings, users


@asynccontextmanager
async def lifespan(_app: FastAPI):
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    seed_and_migrate_schema(engine)
    with engine.begin() as connection:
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


@app.middleware("http")
async def add_frontend_cache_control(request: Request, call_next):
    response = await call_next(request)
    path = request.url.path.lower()
    if path == "/" or path.endswith((".html", ".css", ".js")):
        response.headers["Cache-Control"] = "no-cache, must-revalidate"
    return response

app.include_router(auth.router)
app.include_router(listings.router)
app.include_router(users.router)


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
