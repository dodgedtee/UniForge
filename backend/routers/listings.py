"""Listings CRUD, likes, and contribution/team-join endpoints."""

import json
import re
from pathlib import Path
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import desc, func, insert, literal, or_, select, update
from sqlalchemy.engine import Connection
from sqlalchemy.orm import Session, joinedload, selectinload

from backend.catalog_sync import sync_listing_relations
from backend.config import UPLOADS_DIR
from backend.database import get_db
from backend.models import (
    ApplicationHistory,
    ContributionRequest,
    Listing,
    ListingChatClear,
    ListingChatRead,
    ListingMessageDeleted,
    ListingMessageHidden,
    ListingMessageReply,
    ListingPinnedLinks,
    ListingLike,
    ListingMembership,
    ListingMessage,
    ListingTitleHistory,
    MessageAttachment,
    User,
    utcnow,
)
from backend.schemas import (
    ApplicationReview,
    ChatBulkDelete,
    ChatReadUpdate,
    ChatUnread,
    ContributionCreate,
    ContributionResponse,
    GitHubExtractRequest,
    GitHubExtractResponse,
    LikeToggleResponse,
    ListingCreate,
    ListingMember,
    ListingMemberProfile,
    ListingResponse,
    ListingTitleHistoryEntry,
    ListingUpdate,
    MembershipRoleUpdate,
    MessageAttachmentResponse,
    MessageCreate,
    MessageReplyPreview,
    MessageResponse,
    MyApplication,
    OwnerApplication,
    PinnedLinkExtras,
    PinnedLinks,
    UserPublic,
)
from backend.security import get_current_user, get_optional_current_user
from backend.services.chat_crypto import decrypt_bytes, decrypt_text, encrypt_bytes, encrypt_text
from backend.services.github_analyzer import extract_tech_from_github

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


def _can_apply(access: str | None, application_status: str | None) -> bool:
    return access is None and application_status not in {"sent", "pending"}


def _serialize_listing(
    listing: Listing,
    db: Session,
    current_user: User | None = None,
) -> ListingResponse:
    if listing.type == "project":
        roles: list[str] = []
    elif listing.role_items:
        roles = [r.name for r in listing.role_items]
    else:
        try:
            roles = json.loads(listing.roles_json or "[]")
        except json.JSONDecodeError:
            roles = []

    if listing.technology_items:
        tech = [t.name for t in listing.technology_items]
    else:
        try:
            tech = json.loads(listing.tech_json or "[]")
        except json.JSONDecodeError:
            tech = []

    previous_titles = [
        ListingTitleHistoryEntry(
            previous_title=entry.previous_title,
            new_title=entry.new_title,
            changed_at=entry.changed_at,
        )
        for entry in listing.title_history
    ]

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
        previous_titles=previous_titles,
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
        .where(ContributionRequest.user_id == current_user.id)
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
        .where(ApplicationHistory.user_id == current_user.id)
    )
    for request, title in archived:
        current.append(MyApplication(
            **_application(request).model_dump(),
            listing_title=title,
            membership_state=request.membership_state,
            archived=True,
        ))
    return sorted(current, key=lambda item: item.created_at, reverse=True)


@router.post("/extract-tech", response_model=GitHubExtractResponse)
def extract_github_tech(
    payload: GitHubExtractRequest,
    _current_user: User = Depends(get_current_user),
):
    """Detect technologies from a public GitHub repository URL."""
    detected, message = extract_tech_from_github(payload.github)
    return GitHubExtractResponse(tech=detected, message=message)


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
    result = _serialize_listing(listing, db, current_user)
    links = db.get(ListingPinnedLinks, listing_id)
    result.pinned_links = PinnedLinkExtras(figma=links.figma, docs=links.docs) if links else PinnedLinkExtras()
    active = db.scalars(
        select(ListingMembership)
        .options(joinedload(ListingMembership.user))
        .where(ListingMembership.listing_id == listing.id, ListingMembership.state == "active")
        .order_by(ListingMembership.access_role, ListingMembership.user_id)
    )
    result.members = [
        ListingMember(
            user_id=listing.owner_id, full_name=result.leader, role="", access_role="owner",
            avatar_url=listing.owner.avatar_url or "",
        ),
        *[
            ListingMember(
                user_id=member.user_id,
                full_name=member.user.full_name,
                avatar_url=member.user.avatar_url or "",
                role=member.team_role,
                access_role=member.access_role,
            )
            for member in active
        ],
    ]
    return result


@router.put("/{listing_id}/pinned-links", response_model=PinnedLinks)
def save_pinned_links(
    listing_id: int,
    payload: PinnedLinks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = _listing_for_change(db, listing_id)
    membership = db.get(ListingMembership, (listing_id, current_user.id))
    if _active_access(listing, current_user.id, membership) not in {"owner", "admin"}:
        raise HTTPException(status_code=403, detail="Only the owner or an admin can edit pinned links.")
    listing.github = payload.github
    links = db.get(ListingPinnedLinks, listing_id)
    if links is None:
        links = ListingPinnedLinks(listing_id=listing_id)
        db.add(links)
    links.figma = payload.figma
    links.docs = payload.docs
    db.commit()
    return payload


@router.post("", response_model=ListingResponse, status_code=status.HTTP_201_CREATED)
def create_listing(
    payload: ListingCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a new project, hackathon, or competition listing."""
    is_project = payload.type == "project"
    roles = [] if is_project else payload.roles
    tech = list(payload.tech)
    if is_project and payload.github:
        detected, extract_msg = extract_tech_from_github(payload.github)
        for item in detected:
            if item not in tech:
                tech.append(item)
        if not tech:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=extract_msg or "Select at least one technology.",
            )
    default_max = 3 if payload.type == "competition" else 4
    listing = Listing(
        owner_id=current_user.id,
        type=payload.type,
        title=payload.title.strip(),
        desc=payload.desc.strip(),
        overview=(payload.overview or payload.desc).strip(),
        uni=payload.uni,
        roles_json=json.dumps(roles),
        tech_json=json.dumps(tech),
        github=payload.github if is_project else "",
        contributors_count=1,
        team_current=None if is_project else 1,
        team_max=None if is_project else (payload.team_max or default_max),
        likes_count=0,
    )
    sync_listing_relations(db, listing, roles=roles, tech=tech)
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
        new_title = payload.title.strip()
        if new_title and new_title != listing.title:
            db.add(
                ListingTitleHistory(
                    listing_id=listing.id,
                    previous_title=listing.title,
                    new_title=new_title,
                    changed_by_id=current_user.id,
                )
            )
            listing.title = new_title
    if payload.desc is not None:
        listing.desc = payload.desc.strip()
    if payload.overview is not None:
        listing.overview = payload.overview.strip()
    if payload.uni is not None:
        listing.uni = payload.uni
    if payload.roles is not None:
        if listing.type != "project" and len(payload.roles) == 0:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Select at least one role for hackathons and competitions.",
            )
        listing.roles_json = json.dumps([] if listing.type == "project" else payload.roles)
    if payload.tech is not None:
        listing.tech_json = json.dumps(payload.tech)
    updated_tech = payload.tech
    if payload.github is not None and listing.type == "project":
        listing.github = payload.github
        if payload.github and payload.tech is None:
            detected, _msg = extract_tech_from_github(payload.github)
            if detected:
                try:
                    existing_tech = json.loads(listing.tech_json or "[]")
                except json.JSONDecodeError:
                    existing_tech = []
                merged = list(existing_tech)
                for item in detected:
                    if item not in merged:
                        merged.append(item)
                listing.tech_json = json.dumps(merged)
                updated_tech = merged

    sync_listing_relations(
        db,
        listing,
        roles=[] if listing.type == "project" else payload.roles,
        tech=updated_tech,
    )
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
    if role and offered_roles and role not in offered_roles:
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
    membership = db.get(ListingMembership, (listing_id, current_user.id))
    if _active_access(listing, current_user.id, membership) not in {"owner", "admin"}:
        raise HTTPException(status_code=403, detail="Only the owner or an admin can review applications.")

    request = db.get(ContributionRequest, request_id)
    if request is None or request.listing_id != listing_id:
        raise HTTPException(status_code=404, detail="Application not found.")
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


@router.get("/{listing_id}/members/{user_id}/profile", response_model=ListingMemberProfile)
def get_member_profile(
    listing_id: int,
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_current_user),
):
    listing = db.get(Listing, listing_id)
    if listing is None:
        raise HTTPException(status_code=404, detail="Listing not found.")
    member = db.get(ListingMembership, (listing_id, user_id))
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Member profile not found.")
    if _active_access(listing, user_id, member) is None:
        viewer = db.get(ListingMembership, (listing_id, current_user.id)) if current_user else None
        if current_user is None or _active_access(listing, current_user.id, viewer) is None:
            raise HTTPException(status_code=404, detail="Member profile not found.")
        has_messages = db.scalar(select(ListingMessage.id).where(
            ListingMessage.listing_id == listing_id, ListingMessage.user_id == user_id
        ).limit(1))
        if has_messages is None:
            raise HTTPException(status_code=404, detail="Member profile not found.")
    profile = UserPublic.from_orm_user(user)
    return ListingMemberProfile(
        full_name=profile.full_name,
        university=profile.university,
        role=profile.role,
        about=profile.about,
        skills=profile.skills,
        github=profile.github,
        linkedin=profile.linkedin,
        telegram=profile.telegram,
    )


@router.patch("/{listing_id}/members/{user_id}", status_code=204)
def update_membership_role(
    listing_id: int,
    user_id: int,
    payload: MembershipRoleUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = _listing_for_change(db, listing_id)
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


CHAT_SUBDIR = "chat"
MAX_CHAT_ATTACHMENT_BYTES = 15 * 1024 * 1024
MAX_CHAT_FILES_PER_MESSAGE = 5

ALLOWED_CHAT_EXTENSIONS: dict[str, tuple[str, str]] = {
    ".png": ("image", "image/png"),
    ".jpg": ("image", "image/jpeg"),
    ".jpeg": ("image", "image/jpeg"),
    ".webp": ("image", "image/webp"),
    ".gif": ("image", "image/gif"),
    ".mp4": ("video", "video/mp4"),
    ".webm": ("video", "video/webm"),
    ".ogv": ("video", "video/ogg"),
    ".mov": ("video", "video/quicktime"),
    ".mp3": ("audio", "audio/mpeg"),
    ".wav": ("audio", "audio/wav"),
    ".ogg": ("audio", "audio/ogg"),
    ".m4a": ("audio", "audio/mp4"),
    ".weba": ("audio", "audio/webm"),
    ".pdf": ("file", "application/pdf"),
    ".txt": ("file", "text/plain"),
    ".md": ("file", "text/markdown"),
    ".zip": ("file", "application/zip"),
    ".csv": ("file", "text/csv"),
    ".json": ("file", "application/json"),
    ".doc": ("file", "application/msword"),
    ".docx": ("file", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    ".pptx": ("file", "application/vnd.openxmlformats-officedocument.presentationml.presentation"),
}


def _classify_attachment(upload: UploadFile) -> tuple[str, str, str]:
    raw_name = Path(upload.filename or "attachment").name
    clean_name = re.sub(r'[^A-Za-z0-9._ -]+', "_", raw_name).strip() or "attachment"
    ext = Path(clean_name).suffix.lower()
    ctype = (upload.content_type or "").split(";", 1)[0].strip().lower()

    if ext in ALLOWED_CHAT_EXTENSIONS:
        kind, default_mime = ALLOWED_CHAT_EXTENSIONS[ext]
        if ext == ".webm" and (ctype.startswith("audio/") or clean_name.lower().startswith("voice-")):
            return clean_name, "audio", "audio/webm"
        return clean_name, kind, (ctype or default_mime)

    if ctype.startswith("image/"):
        return clean_name, "image", ctype
    if ctype.startswith("video/"):
        return clean_name, "video", ctype
    if ctype.startswith("audio/"):
        return clean_name, "audio", ctype

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=f"Unsupported attachment file type: {clean_name}",
    )


def _require_chat_access(db: Session, listing: Listing, user: User) -> None:
    membership = db.get(ListingMembership, (listing.id, user.id))
    if _active_access(listing, user.id, membership) is None:
        raise HTTPException(status_code=403, detail="Only current project members can use this chat.")


def _cleared_through(db: Session, listing_id: int, user_id: int) -> int:
    record = db.get(ListingChatClear, (listing_id, user_id))
    return record.through_id if record else 0


def _removed_message(user_id: int):
    return or_(
        select(ListingMessageDeleted.message_id).where(
            ListingMessageDeleted.message_id == ListingMessage.id
        ).exists(),
        select(ListingMessageHidden.message_id).where(
            ListingMessageHidden.message_id == ListingMessage.id,
            ListingMessageHidden.user_id == user_id,
        ).exists(),
    )


def _message(row: ListingMessage, listing_id: int, hidden_originals: set[int] | None = None) -> MessageResponse:
    plaintext, is_encrypted = decrypt_text(listing_id, row.body)
    attachments = [
        MessageAttachmentResponse(
            id=att.id,
            original_name=att.original_name,
            mime_type=att.mime_type,
            media_kind=att.media_kind,
            size_bytes=att.size_bytes,
            url=f"/api/listings/{listing_id}/attachments/{att.id}",
        )
        for att in (row.attachments or [])
    ]
    reply = None
    if row.reply is not None and (hidden_originals is None or row.reply.original_id not in hidden_originals):
        original = row.reply.original
        excerpt = decrypt_text(listing_id, original.body)[0] or ", ".join(att.original_name for att in original.attachments)
        excerpt = " ".join(excerpt.split())
        reply = MessageReplyPreview(
            id=original.id, user_id=original.user_id, full_name=original.user.full_name,
            excerpt=excerpt[:157] + "…" if len(excerpt) > 158 else excerpt,
        )
    return MessageResponse(
        id=row.id,
        user_id=row.user_id,
        full_name=row.user.full_name,
        avatar_url=row.user.avatar_url or "",
        body=plaintext,
        reply_to=reply,
        encrypted=is_encrypted and all(att.encrypted for att in (row.attachments or [])),
        attachments=attachments,
        created_at=row.created_at,
    )


@router.get("/{listing_id}/messages/unread", response_model=ChatUnread)
def get_chat_unread(
    listing_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    visible_from: Annotated[int, Query(ge=0)] = 0,
):
    listing = db.get(Listing, listing_id)
    if listing is None:
        raise HTTPException(status_code=404, detail="Listing not found.")
    _require_chat_access(db, listing, current_user)
    cursor = db.get(ListingChatRead, (listing_id, current_user.id))
    cleared = _cleared_through(db, listing_id, current_user.id)
    removed = _removed_message(current_user.id)
    count, first_id = db.execute(
        select(func.count(ListingMessage.id), func.min(ListingMessage.id)).where(
            ListingMessage.listing_id == listing_id,
            ListingMessage.user_id != current_user.id,
            ListingMessage.id > max(cleared, cursor.last_message_id if cursor else 0),
            ~removed,
        )
    ).one()
    read_by_others = db.scalar(
        select(func.max(ListingChatRead.last_message_id)).where(
            ListingChatRead.listing_id == listing_id,
            ListingChatRead.user_id != current_user.id,
        )
    )
    removed_ids = list(db.scalars(select(ListingMessage.id).where(
        ListingMessage.listing_id == listing_id,
        ListingMessage.id >= visible_from,
        ListingMessage.id > cleared,
        removed,
    ))) if visible_from else []
    return ChatUnread(
        count=count, first_unread_id=first_id, read_by_others_through=read_by_others or 0,
        cleared_through=cleared, removed_ids=removed_ids,
    )


@router.put("/{listing_id}/messages/read", status_code=204)
def mark_chat_read(
    listing_id: int,
    payload: ChatReadUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = _listing_for_change(db, listing_id)
    _require_chat_access(db, listing, current_user)
    message = db.get(ListingMessage, payload.message_id)
    if message is None or message.listing_id != listing_id:
        raise HTTPException(status_code=404, detail="Message not found.")
    cursor = db.get(ListingChatRead, (listing_id, current_user.id))
    if cursor is None:
        db.add(ListingChatRead(listing_id=listing_id, user_id=current_user.id, last_message_id=message.id))
    elif message.id > cursor.last_message_id:
        cursor.last_message_id = message.id
    db.commit()


@router.delete("/{listing_id}/messages")
def clear_chat(
    listing_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    listing = _listing_for_change(db, listing_id)
    _require_chat_access(db, listing, current_user)
    latest = db.scalar(select(func.max(ListingMessage.id)).where(ListingMessage.listing_id == listing_id))
    if latest is None:
        return {"cleared_through": 0}
    state = db.get(ListingChatClear, (listing_id, current_user.id))
    if state is None:
        db.add(ListingChatClear(listing_id=listing_id, user_id=current_user.id, through_id=latest))
    else:
        state.through_id = max(state.through_id, latest)
    db.commit()
    return {"cleared_through": latest}


def _delete_chat_messages(
    listing_id: int,
    message_ids: list[int],
    scope: Literal["me", "everyone"],
    current_user: User,
    db: Session,
):
    listing = _listing_for_change(db, listing_id)
    _require_chat_access(db, listing, current_user)
    ids = set(message_ids)
    messages = db.scalars(
        select(ListingMessage)
        .where(ListingMessage.listing_id == listing_id, ListingMessage.id.in_(ids))
        .options(selectinload(ListingMessage.attachments), joinedload(ListingMessage.reply))
    ).all()
    if len(messages) != len(ids):
        raise HTTPException(status_code=404, detail="One or more messages were not found.")
    if scope == "everyone" and any(message.user_id != current_user.id for message in messages):
        raise HTTPException(status_code=403, detail="Only your own messages can be deleted for everyone.")

    deleted_files = []
    if scope == "me":
        cleared = _cleared_through(db, listing_id, current_user.id)
        visible_ids = db.scalars(select(ListingMessage.id).where(
            ListingMessage.id.in_(ids), ListingMessage.id > cleared, ~_removed_message(current_user.id)
        ))
        db.add_all(ListingMessageHidden(message_id=id, user_id=current_user.id) for id in visible_ids)
    else:
        already_deleted = set(db.scalars(select(ListingMessageDeleted.message_id).where(
            ListingMessageDeleted.message_id.in_(ids)
        )))
        for message in messages:
            if message.id in already_deleted:
                continue
            db.add(ListingMessageDeleted(message_id=message.id))
            message.body = ""
            for attachment in message.attachments:
                db.delete(attachment)
                deleted_files.append(attachment.stored_name)
            if message.reply is not None:
                db.delete(message.reply)
    db.commit()
    for stored_name in deleted_files:
        try:
            (UPLOADS_DIR / CHAT_SUBDIR / Path(stored_name).name).unlink(missing_ok=True)
        except OSError:
            pass


@router.delete("/{listing_id}/messages/{message_id}", status_code=204)
def delete_chat_message(
    listing_id: int,
    message_id: int,
    scope: Literal["me", "everyone"] = "me",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _delete_chat_messages(listing_id, [message_id], scope, current_user, db)


@router.post("/{listing_id}/messages/bulk-delete", status_code=204)
def bulk_delete_chat_messages(
    listing_id: int,
    payload: ChatBulkDelete,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _delete_chat_messages(listing_id, payload.message_ids, payload.scope, current_user, db)


@router.get("/{listing_id}/messages", response_model=list[MessageResponse])
def list_messages(
    listing_id: int,
    before: int | None = Query(default=None, gt=0),
    after: int | None = Query(default=None, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    q: Annotated[str, Query(max_length=200)] = "",
    files_only: bool = False,
):
    listing = db.get(Listing, listing_id)
    if listing is None:
        raise HTTPException(status_code=404, detail="Listing not found.")
    _require_chat_access(db, listing, current_user)
    if before is not None and after is not None:
        raise HTTPException(status_code=422, detail="Use either before or after.")
    cleared = _cleared_through(db, listing_id, current_user.id)
    removed = _removed_message(current_user.id)
    query = (
        select(ListingMessage)
        .options(
            joinedload(ListingMessage.user),
            selectinload(ListingMessage.attachments),
            joinedload(ListingMessage.reply).joinedload(ListingMessageReply.original).options(
                joinedload(ListingMessage.user), selectinload(ListingMessage.attachments),
            ),
        )
        .where(ListingMessage.listing_id == listing_id, ListingMessage.id > cleared, ~removed)
    )
    term = q.strip().casefold()
    if files_only:
        query = query.where(ListingMessage.attachments.any())
    if before is not None:
        query = query.where(ListingMessage.id < before)
    if after is not None:
        query = query.where(ListingMessage.id > after)
    query = query.order_by(ListingMessage.id if after is not None else desc(ListingMessage.id))
    if term:
        rows = []
        for row in db.scalars(query.execution_options(yield_per=100)):
            matches_file = any(term in att.original_name.casefold() for att in row.attachments)
            if matches_file or (not files_only and term in decrypt_text(listing_id, row.body)[0].casefold()):
                rows.append(row)
                if len(rows) == 50:
                    break
    else:
        rows = db.scalars(query.limit(50)).all()
    if after is None:
        rows = list(reversed(rows))
    original_ids = {row.reply.original_id for row in rows if row.reply is not None}
    hidden_originals = set(db.scalars(select(ListingMessage.id).where(
        ListingMessage.id.in_(original_ids), or_(ListingMessage.id <= cleared, removed)
    ))) if original_ids else set()
    return [_message(row, listing_id, hidden_originals) for row in rows]


def _chat_reply(db: Session, listing_id: int, user_id: int, reply_to_id: int | None):
    if reply_to_id is not None:
        original = db.scalar(select(ListingMessage).where(
            ListingMessage.id == reply_to_id,
            ListingMessage.listing_id == listing_id,
            ListingMessage.id > _cleared_through(db, listing_id, user_id),
            ~_removed_message(user_id),
        ))
        if original is None:
            raise HTTPException(status_code=422, detail="The original message is unavailable in this chat.")
        return ListingMessageReply(original=original)
    return None


@router.post("/{listing_id}/messages", response_model=MessageResponse, status_code=201)
def send_message(
    listing_id: int,
    payload: MessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = _listing_for_change(db, listing_id)
    _require_chat_access(db, listing, current_user)
    encrypted_body = encrypt_text(listing_id, payload.body)
    row = ListingMessage(listing_id=listing_id, user_id=current_user.id, body=encrypted_body)
    row.reply = _chat_reply(db, listing_id, current_user.id, payload.reply_to_id)
    db.add(row)
    db.commit()
    db.refresh(row)
    return _message(row, listing_id)


@router.post("/{listing_id}/messages/upload", response_model=MessageResponse, status_code=201)
async def send_message_with_attachments(
    listing_id: int,
    body: str = Form(default=""),
    reply_to_id: int | None = Form(default=None),
    files: list[UploadFile] = File(default=[]),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Send an encrypted chat message with optional text and encrypted image/video/audio/file attachments."""
    listing = _listing_for_change(db, listing_id)
    _require_chat_access(db, listing, current_user)

    clean_body = body.strip()
    if len(clean_body) > 2000:
        raise HTTPException(status_code=422, detail="Message must be at most 2000 characters.")
    if not clean_body and not files:
        raise HTTPException(status_code=422, detail="Enter a message or attach a file.")
    if len(files) > MAX_CHAT_FILES_PER_MESSAGE:
        raise HTTPException(
            status_code=422,
            detail=f"You can upload at most {MAX_CHAT_FILES_PER_MESSAGE} files per message.",
        )

    chat_dir = (UPLOADS_DIR / CHAT_SUBDIR).resolve()
    chat_dir.mkdir(parents=True, exist_ok=True)

    prepared_files: list[tuple[str, str, str, str, int, bytes]] = []
    for upload in files:
        clean_name, media_kind, mime_type = _classify_attachment(upload)
        raw = await upload.read(MAX_CHAT_ATTACHMENT_BYTES + 1)
        if not raw:
            raise HTTPException(status_code=400, detail=f"Attachment {clean_name} is empty.")
        if len(raw) > MAX_CHAT_ATTACHMENT_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail=f"{clean_name} exceeds the 15 MB limit.",
            )
        encrypted_blob = encrypt_bytes(listing_id, raw)
        stored_name = f"{uuid4().hex}.enc"
        prepared_files.append((clean_name, stored_name, mime_type, media_kind, len(raw), encrypted_blob))

    encrypted_body = encrypt_text(listing_id, clean_body) if clean_body else ""
    row = ListingMessage(listing_id=listing_id, user_id=current_user.id, body=encrypted_body)
    row.reply = _chat_reply(db, listing_id, current_user.id, reply_to_id)
    db.add(row)
    db.flush()

    saved_paths: list[Path] = []
    try:
        for clean_name, stored_name, mime_type, media_kind, size_bytes, encrypted_blob in prepared_files:
            target_path = (chat_dir / stored_name).resolve()
            if target_path.parent != chat_dir:
                raise HTTPException(status_code=400, detail="Invalid storage path.")
            target_path.write_bytes(encrypted_blob)
            saved_paths.append(target_path)
            db.add(
                MessageAttachment(
                    message_id=row.id,
                    listing_id=listing_id,
                    original_name=clean_name,
                    stored_name=stored_name,
                    mime_type=mime_type,
                    media_kind=media_kind,
                    size_bytes=size_bytes,
                    encrypted=True,
                )
            )
        db.commit()
    except Exception:
        db.rollback()
        for path in saved_paths:
            path.unlink(missing_ok=True)
        raise

    db.refresh(row)
    return _message(row, listing_id)


@router.get("/{listing_id}/attachments/{attachment_id}")
def download_chat_attachment(
    listing_id: int,
    attachment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Decrypt and stream a chat media or file attachment to active listing members."""
    listing = db.get(Listing, listing_id)
    if listing is None:
        raise HTTPException(status_code=404, detail="Listing not found.")
    _require_chat_access(db, listing, current_user)

    att = db.get(MessageAttachment, attachment_id)
    if att is None or att.listing_id != listing_id:
        raise HTTPException(status_code=404, detail="Attachment not found.")

    visible = db.scalar(select(ListingMessage.id).where(
        ListingMessage.id == att.message_id,
        ListingMessage.listing_id == listing_id,
        ListingMessage.id > _cleared_through(db, listing_id, current_user.id),
        ~_removed_message(current_user.id),
    ))
    if visible is None:
        raise HTTPException(status_code=404, detail="Attachment not found.")

    chat_dir = (UPLOADS_DIR / CHAT_SUBDIR).resolve()
    target_path = (chat_dir / Path(att.stored_name).name).resolve()
    if target_path.parent != chat_dir or not target_path.is_file():
        raise HTTPException(status_code=404, detail="Attachment file is missing.")

    raw = target_path.read_bytes()
    if att.encrypted:
        raw = decrypt_bytes(listing_id, raw)

    disposition = "inline" if att.media_kind in {"image", "video", "audio"} else "attachment"
    safe_name = re.sub(r'[^A-Za-z0-9._ -]+', "_", att.original_name)
    return Response(
        content=raw,
        media_type=att.mime_type,
        headers={
            "Content-Disposition": f'{disposition}; filename="{safe_name}"',
            "Cache-Control": "private, no-store",
        },
    )
