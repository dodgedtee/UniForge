"""Authentication and student profile endpoints."""

import json
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.catalog_sync import sync_user_relations
from backend.config import (
    ALLOWED_ROLES,
    ALLOWED_TECH_STACK,
    ALLOWED_UNIVERSITIES,
    KAZAKHSTAN_UNIVERSITIES,
    MAX_AVATAR_BYTES,
    TECH_STACK_CATEGORIES,
    UNIVERSITY_THEME_MAP,
    UPLOADS_DIR,
)
from backend.database import get_db
from backend.models import User
from backend.schemas import (
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    TokenResponse,
    UserPublic,
)
from backend.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

AVATAR_SUBDIR = "avatars"
AVATAR_URL_PREFIX = f"/uploads/{AVATAR_SUBDIR}/"


def _detect_image_extension(data: bytes) -> str | None:
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if data.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    return None


def _delete_avatar_file(avatar_url: str) -> None:
    if not avatar_url or not avatar_url.startswith(AVATAR_URL_PREFIX):
        return
    filename = Path(avatar_url.removeprefix(AVATAR_URL_PREFIX)).name
    if not filename:
        return
    avatars_root = (UPLOADS_DIR / AVATAR_SUBDIR).resolve()
    target = (avatars_root / filename).resolve()
    if target.parent == avatars_root and target.is_file():
        target.unlink(missing_ok=True)


@router.get("/options")
def get_auth_options():
    """Return static platform options for universities, roles, and tech stack."""
    return {
        "universities": list(ALLOWED_UNIVERSITIES),
        "university_details": [
            {
                "name": u["name"],
                "short_name": u["short_name"],
                "city": u["city"],
                "domains": list(u["domains"]),
                "theme": u["theme"],
            }
            for u in KAZAKHSTAN_UNIVERSITIES
        ],
        "university_themes": UNIVERSITY_THEME_MAP,
        "roles": list(ALLOWED_ROLES),
        "tech_stack": list(ALLOWED_TECH_STACK),
        "tech_categories": {k: list(v) for k, v in TECH_STACK_CATEGORIES.items()},
    }


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    """Register a new student account and issue a JWT access token."""
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=payload.email,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name,
        university=payload.university,
        role=payload.role,
        about="",
        skills_json=json.dumps(payload.skills),
    )
    sync_user_relations(db, user, payload.skills)
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user_id=user.id, email=user.email)
    return TokenResponse(access_token=token, user=UserPublic.from_orm_user(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    """Authenticate a student with email and password and issue a JWT token."""
    user = db.scalar(select(User).where(User.email == payload.email))
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = create_access_token(user_id=user.id, email=user.email)
    return TokenResponse(access_token=token, user=UserPublic.from_orm_user(user))


@router.get("/me", response_model=UserPublic)
def get_me(current_user: User = Depends(get_current_user)):
    """Return the currently authenticated student's profile."""
    return UserPublic.from_orm_user(current_user)


@router.put("/me", response_model=UserPublic)
def update_me(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update the currently authenticated student's profile."""
    current_user.full_name = payload.full_name
    current_user.university = payload.university
    current_user.role = payload.role
    current_user.about = payload.about
    current_user.skills_json = json.dumps(payload.skills)
    current_user.github = payload.github
    current_user.linkedin = payload.linkedin
    current_user.telegram = payload.telegram
    sync_user_relations(db, current_user, payload.skills)

    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return UserPublic.from_orm_user(current_user)


@router.post("/me/avatar", response_model=UserPublic)
async def upload_my_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload a profile avatar file to disk/volume and save its URL in PostgreSQL."""
    if file.content_type not in {"image/png", "image/jpeg", "image/webp"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Avatar must be a PNG, JPEG, or WebP image.",
        )

    data = await file.read(MAX_AVATAR_BYTES + 1)
    if not data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(data) > MAX_AVATAR_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Avatar image must be 2 MB or smaller.",
        )

    ext = _detect_image_extension(data)
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image file content. Upload a PNG, JPEG, or WebP image.",
        )

    avatars_dir = UPLOADS_DIR / AVATAR_SUBDIR
    avatars_dir.mkdir(parents=True, exist_ok=True)

    filename = f"user_{current_user.id}_{uuid4().hex[:12]}{ext}"
    (avatars_dir / filename).write_bytes(data)

    previous_url = current_user.avatar_url
    current_user.avatar_url = f"{AVATAR_URL_PREFIX}{filename}"
    db.add(current_user)
    db.commit()
    db.refresh(current_user)

    _delete_avatar_file(previous_url)
    return UserPublic.from_orm_user(current_user)


@router.delete("/me/avatar", response_model=UserPublic)
def delete_my_avatar(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Remove the authenticated student's uploaded avatar."""
    previous_url = current_user.avatar_url
    current_user.avatar_url = ""
    db.add(current_user)
    db.commit()
    db.refresh(current_user)

    _delete_avatar_file(previous_url)
    return UserPublic.from_orm_user(current_user)


@router.post("/logout")
def logout(current_user: User = Depends(get_current_user)):
    """Stateless JWT logout acknowledgement."""
    return {"message": f"Signed out {current_user.email}."}
