"""Listings CRUD, likes, and contribution/team-join endpoints."""

import json

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, func, insert, literal, select, update
from sqlalchemy.engine import Connection
from sqlalchemy.orm import Session, joinedload

from backend.database import get_db
from backend.models import (
    ApplicationHistory, ContributionRequest, Listing, ListingBlock, ListingLike,
    ListingMembership, ListingMessage, User, utcnow,
)
from backend.schemas import (
    ApplicationReview,
    BlockedStudent,
    ContributionCreate,
    ContributionResponse,
    LikeToggleResponse,
    ListingCreate,
    ListingMember,
    ListingResponse,
    ListingUpdate,
    MembershipRoleUpdate,
    MessageCreate,
    MessageResponse,
    MyApplication,
    OwnerApplication,
)
from backend.security import get_current_user, get_optional_current_user

router = APIRouter(prefix="/api/listings", tags=["Listings"])


def backfill_memberships(connection: Connection) -> None:
    """Restore legacy accepted requests without reactivating former members."""
    existing = select(ListingMembership.user_id).where(
        ListingMembership.listing_id == ContributionRequest.listing_id,
        ListingMembership.user_id == ContributionRequest.user_id,
    )
    accepted = (
        select(
            ContributionRequest.listing_id,
            ContributionRequest.user_id,
            ContributionRequest.role,
            literal("member"),
            literal("active"),
        )
        .join(Listing, Listing.id == ContributionRequest.listing_id)
        .where(
            ContributionRequest.status == "accepted",
            ContributionRequest.user_id != Listing.owner_id,
            ~existing.exists(),
        )
    )
    connection.execute(
        insert(ListingMembership).from_select(
            ["listing_id", "user_id", "team_role", "access_role", "state"], accepted
        )
    )


def _active_access(listing: Listing, user_id: int, membership: ListingMembership | None):
    if listing.owner_id == user_id:
        return "owner"
    if membership is not None and membership.state == "active":
        return membership.access_role
    return None


def _listing_for_change(db: Session, listing_id: int) -> Listing:
    # Lock one listing before checking roles, capacity, or changing memberships.
    locked = db.execute(
        update(Listing).where(Listing.id == listing_id).values(team_max=Listing.team_max)
    )
    if not locked.rowcount:
        raise HTTPException(status_code=404, detail="Listing not found.")
    return db.get(Listing, listing_id)


def _visible_to(user_id: int):
    return ~select(ListingBlock.user_id).where(
        ListingBlock.listing_id == Listing.id,
        ListingBlock.user_id == user_id,
    ).exists()


def _require_visible(db: Session, listing_id: int, user_id: int) -> None:
    if db.get(ListingBlock, (listing_id, user_id)) is not None:
        raise HTTPException(status_code=404, detail="Listing not found.")


def _can_apply(access: str | None, application_status: str | None) -> bool:
    return access is None and application_status not in {"sent", "pending"}


def _serialize_listing(
    listing: Listing,
    db: Session,
    current_user: User | None = None,
) -> ListingResponse:
    try:
        roles = json.loads(listing.roles_json or "[]")
    except json.JSONDecodeError:
        roles = []
    try:
        tech = json.loads(listing.tech_json or "[]")
    except json.JSONDecodeError:
        tech = []

    liked_by_me = False
    application_status = None
    membership = None
    access = None
    if current_user:
        membership = db.get(ListingMembership, (listing.id, current_user.id))
        access = _active_access(listing, current_user.id, membership)
        liked_by_me = (
            db.scalar(
                select(ListingLike.id).where(
                    ListingLike.user_id == current_user.id,
                    ListingLike.listing_id == listing.id,
                )
            )
            is not None
        )
        application_status = db.scalar(
            select(ContributionRequest.status).where(
                ContributionRequest.user_id == current_user.id,
                ContributionRequest.listing_id == listing.id,
            )
        )

    pending_count = None
    if access in {"owner", "admin"}:
        pending_count = db.scalar(
            select(func.count()).select_from(ContributionRequest).where(
                ContributionRequest.listing_id == listing.id,
                ContributionRequest.status.in_(("sent", "pending")),
            )
        )
    member_count = _member_count(db, listing.id)
    leader_name = listing.owner.full_name if listing.owner else "Student"
    return ListingResponse(
        id=listing.id,
        owner_id=listing.owner_id,
        leader=leader_name,
        type=listing.type,
        title=listing.title,
        desc=listing.desc,
        overview=listing.overview or listing.desc,
        uni=listing.uni,
        roles=roles,
        tech=tech,
        github=listing.github,
        contributors_count=member_count if listing.type == "project" else 1,
        team_current=member_count if listing.type != "project" else None,
        team_max=listing.team_max,
        likes=listing.likes_count,
        liked_by_me=liked_by_me,
        requested_by_me=application_status is not None,
        application_status="pending" if application_status == "sent" else application_status,
        my_access_role=access,
        my_team_role=membership.team_role if access and membership else None,
        my_membership_state=membership.state if membership else None,
        can_apply=(
            current_user is not None
            and _can_apply(access, application_status)
            and (listing.team_max is None or member_count < listing.team_max)
        ),
        pending_application_count=pending_count,
        created_at=listing.created_at,
    )


@router.get("", response_model=list[ListingResponse])
def list_listings(
    type: str | None = Query(default=None),
    uni: str | None = Query(default=None),
    role: str | None = Query(default=None),
    tech: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_current_user),
):
    """List projects, hackathons, and competitions with optional filters."""
    stmt = select(Listing).order_by(desc(Listing.created_at), desc(Listing.id))
    if type and type != "all":
        stmt = stmt.where(Listing.type == type)
    if uni:
        stmt = stmt.where(Listing.uni == uni)

    if current_user is not None:
        stmt = stmt.where(_visible_to(current_user.id))

    rows = db.scalars(stmt).all()
    results = [_serialize_listing(row, db, current_user) for row in rows]

    if role:
        results = [item for item in results if role in item.roles]
    if tech:
        results = [item for item in results if tech in item.tech]
    if q:
        needle = q.strip().lower()
        results = [
            item
            for item in results
            if needle
            in " ".join(
                [item.title, item.desc, item.uni, item.leader, *item.roles, *item.tech]
            ).lower()
        ]
    return results


@router.get("/mine", response_model=list[ListingResponse])
def list_my_listings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return listings created by the authenticated student."""
    rows = db.scalars(
        select(Listing)
        .where(Listing.owner_id == current_user.id)
        .order_by(desc(Listing.created_at), desc(Listing.id))
    ).all()
    return [_serialize_listing(row, db, current_user) for row in rows]


@router.get("/joined", response_model=list[ListingResponse])
def list_joined_listings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(Listing)
        .join(ListingMembership, ListingMembership.listing_id == Listing.id)
        .where(
            ListingMembership.user_id == current_user.id,
            ListingMembership.state == "active",
            _visible_to(current_user.id),
        )
        .order_by(desc(Listing.created_at), desc(Listing.id))
    ).all()
    return [_serialize_listing(row, db, current_user) for row in rows]


@router.get("/applications/mine", response_model=list[MyApplication])
def list_my_applications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        select(ContributionRequest, Listing.title, ListingMembership.state)
        .join(Listing, Listing.id == ContributionRequest.listing_id)
        .outerjoin(
            ListingMembership,
            (ListingMembership.listing_id == ContributionRequest.listing_id)
            & (ListingMembership.user_id == ContributionRequest.user_id),
        )
        .where(ContributionRequest.user_id == current_user.id, _visible_to(current_user.id))
    )
    current = [
        MyApplication(
            **_application(request).model_dump(),
            listing_title=title,
            membership_state=membership_state if request.status == "accepted" else None,
        )
        for request, title, membership_state in rows
    ]
    archived = db.execute(
        select(ApplicationHistory, Listing.title)
        .join(Listing, Listing.id == ApplicationHistory.listing_id)
        .where(ApplicationHistory.user_id == current_user.id, _visible_to(current_user.id))
    )
    for request, title in archived:
        current.append(MyApplication(
            **_application(request).model_dump(),
            listing_title=title,
            membership_state=request.membership_state,
            archived=True,
        ))
    return sorted(current, key=lambda item: item.created_at, reverse=True)


@router.get("/{listing_id}", response_model=ListingResponse)
def get_listing(
    listing_id: int,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_current_user),
):
    """Get a single listing by ID."""
    listing = db.get(Listing, listing_id)
    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found.")
    if current_user is not None:
        _require_visible(db, listing_id, current_user.id)
    result = _serialize_listing(listing, db, current_user)
    active = db.scalars(
        select(ListingMembership)
        .options(joinedload(ListingMembership.user))
        .where(ListingMembership.listing_id == listing.id, ListingMembership.state == "active")
        .order_by(ListingMembership.access_role, ListingMembership.user_id)
    )
    result.members = [
        ListingMember(user_id=listing.owner_id, full_name=result.leader, role="", access_role="owner"),
        *[
            ListingMember(
                user_id=member.user_id,
                full_name=member.user.full_name,
                role=member.team_role,
                access_role=member.access_role,
            )
            for member in active
        ],
    ]
    return result


@router.post("", response_model=ListingResponse, status_code=status.HTTP_201_CREATED)
def create_listing(
    payload: ListingCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a new project, hackathon, or competition listing."""
    is_project = payload.type == "project"
    default_max = 3 if payload.type == "competition" else 4
    listing = Listing(
        owner_id=current_user.id,
        type=payload.type,
        title=payload.title.strip(),
        desc=payload.desc.strip(),
        overview=(payload.overview or payload.desc).strip(),
        uni=payload.uni,
        roles_json=json.dumps(payload.roles),
        tech_json=json.dumps(payload.tech),
        github=payload.github if is_project else "",
        contributors_count=1,
        team_current=None if is_project else 1,
        team_max=None if is_project else (payload.team_max or default_max),
        likes_count=0,
    )
    db.add(listing)
    db.commit()
    db.refresh(listing)
    return _serialize_listing(listing, db, current_user)


@router.put("/{listing_id}", response_model=ListingResponse)
def update_listing(
    listing_id: int,
    payload: ListingUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update a listing owned by the authenticated student."""
    listing = db.get(Listing, listing_id)
    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found.")
    if listing.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only edit your own listings.",
        )

    if payload.title is not None:
        listing.title = payload.title.strip()
    if payload.desc is not None:
        listing.desc = payload.desc.strip()
    if payload.overview is not None:
        listing.overview = payload.overview.strip()
    if payload.uni is not None:
        listing.uni = payload.uni
    if payload.roles is not None:
        listing.roles_json = json.dumps(payload.roles)
    if payload.tech is not None:
        listing.tech_json = json.dumps(payload.tech)
    if payload.github is not None and listing.type == "project":
        listing.github = payload.github

    db.add(listing)
    db.commit()
    db.refresh(listing)
    return _serialize_listing(listing, db, current_user)


@router.delete("/{listing_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_listing(
    listing_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a listing owned by the authenticated student."""
    listing = db.get(Listing, listing_id)
    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found.")
    if listing.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own listings.",
        )
    db.delete(listing)
    db.commit()


@router.post("/{listing_id}/like", response_model=LikeToggleResponse)
def toggle_like(
    listing_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Toggle a like on a project listing."""
    listing = _listing_for_change(db, listing_id)
    _require_visible(db, listing_id, current_user.id)
    if listing.type != "project":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Likes are only supported on projects.",
        )

    existing = db.scalar(
        select(ListingLike).where(
            ListingLike.user_id == current_user.id,
            ListingLike.listing_id == listing.id,
        )
    )
    if existing:
        db.delete(existing)
        listing.likes_count = max(0, listing.likes_count - 1)
        liked = False
    else:
        db.add(ListingLike(user_id=current_user.id, listing_id=listing.id))
        listing.likes_count += 1
        liked = True

    db.add(listing)
    db.commit()
    db.refresh(listing)
    return LikeToggleResponse(listing_id=listing.id, liked=liked, likes=listing.likes_count)


@router.post(
    "/{listing_id}/contribute",
    response_model=ContributionResponse,
    status_code=status.HTTP_201_CREATED,
)
def send_contribution_invite(
    listing_id: int,
    payload: ContributionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Send an application when the listing has an open place."""
    listing = _listing_for_change(db, listing_id)
    _require_visible(db, listing_id, current_user.id)
    if listing.owner_id == current_user.id:
        raise HTTPException(status_code=403, detail="You cannot apply to your own listing.")

    existing = db.scalar(
        select(ContributionRequest).where(
            ContributionRequest.user_id == current_user.id,
            ContributionRequest.listing_id == listing.id,
        )
    )
    membership = db.get(ListingMembership, (listing_id, current_user.id))
    access = _active_access(listing, current_user.id, membership)
    if not _can_apply(access, existing.status if existing else None):
        if existing is not None:
            return _application(existing)
        raise HTTPException(status_code=409, detail="You already belong to this project.")

    if listing.team_max is not None and _member_count(db, listing_id) >= listing.team_max:
        raise HTTPException(status_code=409, detail="This team is already full.")

    role = payload.role.strip()
    offered_roles = json.loads(listing.roles_json or "[]")
    if role and role not in offered_roles:
        raise HTTPException(status_code=422, detail="Choose a role offered by this listing.")

    if existing is None:
        existing = ContributionRequest(user_id=current_user.id, listing_id=listing.id)
        db.add(existing)
    else:
        db.add(ApplicationHistory(
            user_id=existing.user_id,
            listing_id=existing.listing_id,
            role=existing.role,
            note=existing.note,
            status=existing.status,
            membership_state=membership.state if membership and existing.status == "accepted" else None,
            created_at=existing.created_at,
        ))
    existing.role = role
    existing.note = payload.note.strip()
    existing.status = "pending"
    existing.created_at = utcnow()
    db.commit()
    db.refresh(existing)
    return _application(existing)


def _member_count(db: Session, listing_id: int) -> int:
    return 1 + db.scalar(
        select(func.count()).select_from(ListingMembership).where(
            ListingMembership.listing_id == listing_id,
            ListingMembership.state == "active",
        )
    )

def _application(request: ContributionRequest | ApplicationHistory) -> ContributionResponse:
    return ContributionResponse(
        id=request.id,
        listing_id=request.listing_id,
        user_id=request.user_id,
        role=request.role,
        note=request.note,
        status="pending" if request.status == "sent" else request.status,
        created_at=request.created_at,
    )


def _owner_application(request: ContributionRequest) -> OwnerApplication:
    return OwnerApplication(
        **_application(request).model_dump(),
        full_name=request.user.full_name,
        university=request.user.university,
    )


@router.get("/{listing_id}/applications", response_model=list[OwnerApplication])
def list_applications(
    listing_id: int,
    pending_only: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = db.get(Listing, listing_id)
    if listing is None:
        raise HTTPException(status_code=404, detail="Listing not found.")
    _require_visible(db, listing_id, current_user.id)
    membership = db.get(ListingMembership, (listing_id, current_user.id))
    if _active_access(listing, current_user.id, membership) not in {"owner", "admin"}:
        raise HTTPException(status_code=403, detail="Only the owner or an admin can view applications.")

    query = (
        select(ContributionRequest)
        .options(joinedload(ContributionRequest.user))
        .where(ContributionRequest.listing_id == listing_id)
        .order_by(desc(ContributionRequest.created_at), desc(ContributionRequest.id))
    )
    if pending_only:
        query = query.where(ContributionRequest.status.in_(("sent", "pending")))
    requests = db.scalars(query)
    return [_owner_application(request) for request in requests]


@router.patch("/{listing_id}/applications/{request_id}", response_model=OwnerApplication)
def review_application(
    listing_id: int,
    request_id: int,
    payload: ApplicationReview,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = _listing_for_change(db, listing_id)
    _require_visible(db, listing_id, current_user.id)
    membership = db.get(ListingMembership, (listing_id, current_user.id))
    if _active_access(listing, current_user.id, membership) not in {"owner", "admin"}:
        raise HTTPException(status_code=403, detail="Only the owner or an admin can review applications.")

    request = db.get(ContributionRequest, request_id)
    if request is None or request.listing_id != listing_id:
        raise HTTPException(status_code=404, detail="Application not found.")
    _require_visible(db, listing_id, request.user_id)
    if payload.expected_created_at is not None and (
        payload.expected_created_at.replace(tzinfo=None) != request.created_at.replace(tzinfo=None)
    ):
        raise HTTPException(status_code=409, detail="This application has changed. Reopen the list to refresh it.")
    if request.status == payload.status:
        return _owner_application(request)
    if request.status not in {"sent", "pending"}:
        raise HTTPException(status_code=409, detail="This application has already been reviewed.")

    if payload.status == "accepted" and listing.team_max is not None:
        if _member_count(db, listing_id) >= listing.team_max:
            raise HTTPException(status_code=409, detail="This team is already full.")

    if payload.status == "accepted":
        member = db.get(ListingMembership, (listing_id, request.user_id))
        if member is None:
            member = ListingMembership(listing_id=listing_id, user_id=request.user_id)
            db.add(member)
        member.team_role = request.role
        member.access_role = "member"
        member.state = "active"
    request.status = payload.status
    db.commit()
    db.refresh(request)
    return _owner_application(request)


@router.patch("/{listing_id}/members/{user_id}", status_code=204)
def update_membership_role(
    listing_id: int,
    user_id: int,
    payload: MembershipRoleUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = _listing_for_change(db, listing_id)
    _require_visible(db, listing_id, current_user.id)
    if listing.owner_id != current_user.id or listing.owner_id == user_id:
        raise HTTPException(status_code=403, detail="Only the owner can change another member's access role.")
    member = db.get(ListingMembership, (listing_id, user_id))
    if member is None or member.state != "active":
        raise HTTPException(status_code=404, detail="Active member not found.")
    member.access_role = payload.access_role
    db.commit()


@router.delete("/{listing_id}/members/{user_id}", status_code=204)
def remove_membership(
    listing_id: int,
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = _listing_for_change(db, listing_id)
    _require_visible(db, listing_id, current_user.id)
    if user_id == listing.owner_id:
        raise HTTPException(status_code=403, detail="The owner cannot leave or be removed.")
    member = db.get(ListingMembership, (listing_id, user_id))
    actor = db.get(ListingMembership, (listing_id, current_user.id))
    access = _active_access(listing, current_user.id, actor)
    leaving = current_user.id == user_id
    if not leaving and access not in {"owner", "admin"}:
        raise HTTPException(status_code=403, detail="Only the owner or an admin can remove members.")
    if member is None or member.state != "active":
        raise HTTPException(status_code=404, detail="Active member not found.")
    if not leaving and access == "admin" and member.access_role != "member":
        raise HTTPException(status_code=403, detail="Admins can only remove regular members.")

    member.state = "left" if leaving else "removed"
    db.commit()


def _require_owner(listing: Listing, user: User) -> None:
    if listing.owner_id != user.id:
        raise HTTPException(status_code=403, detail="Only the owner can manage project blocks.")


@router.get("/{listing_id}/blocks", response_model=list[BlockedStudent])
def list_blocks(
    listing_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = db.get(Listing, listing_id)
    if listing is None:
        raise HTTPException(status_code=404, detail="Listing not found.")
    _require_visible(db, listing_id, current_user.id)
    _require_owner(listing, current_user)
    rows = db.scalars(
        select(ListingBlock).options(joinedload(ListingBlock.user))
        .where(ListingBlock.listing_id == listing_id).order_by(ListingBlock.user_id)
    )
    return [BlockedStudent(user_id=row.user_id, full_name=row.user.full_name) for row in rows]


@router.put("/{listing_id}/blocks/{user_id}", status_code=204)
def block_student(
    listing_id: int,
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = _listing_for_change(db, listing_id)
    _require_visible(db, listing_id, current_user.id)
    _require_owner(listing, current_user)
    if user_id == current_user.id:
        raise HTTPException(status_code=403, detail="The owner cannot be blocked.")
    if db.get(User, user_id) is None:
        raise HTTPException(status_code=404, detail="Student not found.")
    if db.get(ListingBlock, (listing_id, user_id)) is None:
        db.add(ListingBlock(listing_id=listing_id, user_id=user_id))
    member = db.get(ListingMembership, (listing_id, user_id))
    if member is not None and member.state == "active":
        member.state = "removed"
    request = db.scalar(select(ContributionRequest).where(
        ContributionRequest.listing_id == listing_id, ContributionRequest.user_id == user_id,
    ))
    if request is not None and request.status in {"sent", "pending"}:
        request.status = "rejected"
    db.commit()


@router.delete("/{listing_id}/blocks/{user_id}", status_code=204)
def unblock_student(
    listing_id: int,
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = _listing_for_change(db, listing_id)
    _require_visible(db, listing_id, current_user.id)
    _require_owner(listing, current_user)
    block = db.get(ListingBlock, (listing_id, user_id))
    if block is not None:
        db.delete(block)
    db.commit()


def _require_chat_access(db: Session, listing: Listing, user: User) -> None:
    _require_visible(db, listing.id, user.id)
    membership = db.get(ListingMembership, (listing.id, user.id))
    if _active_access(listing, user.id, membership) is None:
        raise HTTPException(status_code=403, detail="Only current project members can use this chat.")


def _message(row: ListingMessage) -> MessageResponse:
    return MessageResponse(
        id=row.id, user_id=row.user_id, full_name=row.user.full_name,
        body=row.body, created_at=row.created_at,
    )


@router.get("/{listing_id}/messages", response_model=list[MessageResponse])
def list_messages(
    listing_id: int,
    before: int | None = Query(default=None, gt=0),
    after: int | None = Query(default=None, gt=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = db.get(Listing, listing_id)
    if listing is None:
        raise HTTPException(status_code=404, detail="Listing not found.")
    _require_chat_access(db, listing, current_user)
    if before is not None and after is not None:
        raise HTTPException(status_code=422, detail="Use either before or after.")
    query = (
        select(ListingMessage)
        .options(joinedload(ListingMessage.user))
        .where(ListingMessage.listing_id == listing_id)
        .limit(50)
    )
    if after is not None:
        rows = db.scalars(query.where(ListingMessage.id > after).order_by(ListingMessage.id))
        return [_message(row) for row in rows]
    if before is not None:
        query = query.where(ListingMessage.id < before)
    rows = db.scalars(query.order_by(desc(ListingMessage.id))).all()
    return [_message(row) for row in reversed(rows)]


@router.post("/{listing_id}/messages", response_model=MessageResponse, status_code=201)
def send_message(
    listing_id: int,
    payload: MessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = _listing_for_change(db, listing_id)
    _require_chat_access(db, listing, current_user)
    row = ListingMessage(listing_id=listing_id, user_id=current_user.id, body=payload.body)
    db.add(row)
    db.commit()
    db.refresh(row)
    return _message(row)
