"""Public student search and profile endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session, selectinload

from backend.database import get_db
from backend.models import Listing, ListingMembership, User
from backend.routers.listings import _serialize_listing
from backend.schemas import UserPublicDetail, UserPublicProfile
from backend.security import get_optional_current_user

router = APIRouter(prefix="/api/users", tags=["Users"])


@router.get("", response_model=list[UserPublicProfile])
def list_users(
    q: str | None = Query(default=None),
    uni: str | None = Query(default=None),
    role: str | None = Query(default=None),
    skill: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    """Search students by name, university, primary role, or technical skills."""
    stmt = (
        select(User)
        .options(selectinload(User.technology_items))
        .order_by(desc(User.created_at), desc(User.id))
    )
    if uni:
        stmt = stmt.where(User.university == uni)
    if role:
        stmt = stmt.where(User.role == role)

    users = db.scalars(stmt).all()
    profiles = [UserPublicProfile.from_orm_user(u) for u in users]

    if skill:
        profiles = [p for p in profiles if skill in p.skills]

    if q and q.strip():
        needle = q.strip().lower()
        profiles = [
            p
            for p in profiles
            if needle
            in " ".join([p.full_name, p.university, p.role, p.about, *p.skills]).lower()
        ]

    return profiles[:limit]


@router.get("/{user_id}", response_model=UserPublicDetail)
def get_public_user_profile(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_current_user),
):
    """Return a student's public profile along with owned and joined listings."""
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")

    owned_rows = db.scalars(
        select(Listing)
        .where(Listing.owner_id == user.id)
        .order_by(desc(Listing.created_at), desc(Listing.id))
    ).all()
    joined_rows = db.scalars(
        select(Listing)
        .join(ListingMembership, ListingMembership.listing_id == Listing.id)
        .where(
            ListingMembership.user_id == user.id,
            ListingMembership.state == "active",
            Listing.owner_id != user.id,
        )
        .order_by(desc(Listing.created_at), desc(Listing.id))
    ).all()

    base_profile = UserPublicProfile.from_orm_user(user)
    return UserPublicDetail(
        **base_profile.model_dump(),
        owned_listings=[_serialize_listing(row, db, current_user) for row in owned_rows],
        joined_listings=[_serialize_listing(row, db, current_user) for row in joined_rows],
    )
