"""Pydantic v2 request and response schemas for UniForge."""

import json
import re
import unicodedata
from datetime import datetime
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from backend.catalog import is_valid_kz_university_email
from backend.config import (
    ALLOWED_LISTING_TYPES,
    ALLOWED_ROLES,
    ALLOWED_TECH_STACK,
    ALLOWED_UNIVERSITIES,
)
from backend.name_moderation import BLOCKED_NAME_WORDS


def _validate_full_name(value: str) -> str:
    name = value.strip()
    if len(name) < 2:
        raise ValueError("Full name must be at least 2 characters.")

    normalized = unicodedata.normalize("NFKC", name).casefold()
    words = re.findall(r"[^\W\d_]+", normalized)
    if BLOCKED_NAME_WORDS.intersection(words):
        raise ValueError("Full name contains an inappropriate word. Please check your name.")
    return name


def _validate_subset(values: list[str], allowed: tuple[str, ...], field_name: str) -> list[str]:
    unique: list[str] = []
    for item in values:
        cleaned = item.strip()
        if cleaned not in allowed:
            raise ValueError(f"Unsupported {field_name}: '{cleaned}'")
        if cleaned not in unique:
            unique.append(cleaned)
    return unique


def _validate_https_host(value: str, allowed_hosts: tuple[str, ...], label: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        return ""
    if not cleaned.startswith("https://"):
        raise ValueError(f"{label} URL must start with https://")
    host_part = cleaned.removeprefix("https://").split("/", 1)[0].lower()
    if host_part not in allowed_hosts:
        raise ValueError(f"{label} URL must be on {', '.join(allowed_hosts)}")
    return cleaned


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    university: str = Field(..., min_length=2, max_length=100)
    role: str = Field(..., min_length=2, max_length=60)
    skills: list[str] = Field(default_factory=list)

    @field_validator("password")
    @classmethod
    def validate_password_bytes(cls, v: str) -> str:
        if len(v.encode("utf-8")) > 72:
            raise ValueError("Password must be at most 72 bytes when UTF-8 encoded.")
        return v

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, v: str) -> str:
        return _validate_full_name(v)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: EmailStr) -> str:
        cleaned = str(v).strip().lower()
        if not is_valid_kz_university_email(cleaned):
            raise ValueError(
                "Please use a Kazakhstan university email address (.edu.kz, .ac.kz, or recognized KZ university domain)."
            )
        return cleaned

    @field_validator("university")
    @classmethod
    def validate_university(cls, v: str) -> str:
        if v not in ALLOWED_UNIVERSITIES:
            raise ValueError(f"University must be one of: {', '.join(ALLOWED_UNIVERSITIES)}")
        return v

    @field_validator("role")
    @classmethod
    def validate_role(cls, v: str) -> str:
        if v not in ALLOWED_ROLES:
            raise ValueError(f"Role must be one of: {', '.join(ALLOWED_ROLES)}")
        return v

    @field_validator("skills")
    @classmethod
    def validate_skills(cls, v: list[str]) -> list[str]:
        return _validate_subset(v, ALLOWED_TECH_STACK, "skill")


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: EmailStr) -> str:
        cleaned = str(v).strip().lower()
        if not is_valid_kz_university_email(cleaned):
            raise ValueError(
                "Please use a Kazakhstan university email address (.edu.kz, .ac.kz, or recognized KZ university domain)."
            )
        return cleaned


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    university: str = Field(..., min_length=2, max_length=100)
    role: str = Field(..., min_length=2, max_length=60)
    about: str = Field(default="", max_length=1000)
    skills: list[str] = Field(default_factory=list)
    github: str = Field(default="", max_length=255)
    linkedin: str = Field(default="", max_length=255)
    telegram: str = Field(default="", max_length=255)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, v: str) -> str:
        return _validate_full_name(v)

    @field_validator("university")
    @classmethod
    def validate_university(cls, v: str) -> str:
        if v not in ALLOWED_UNIVERSITIES:
            raise ValueError(f"University must be one of: {', '.join(ALLOWED_UNIVERSITIES)}")
        return v

    @field_validator("role")
    @classmethod
    def validate_role(cls, v: str) -> str:
        if v not in ALLOWED_ROLES:
            raise ValueError(f"Role must be one of: {', '.join(ALLOWED_ROLES)}")
        return v

    @field_validator("skills")
    @classmethod
    def validate_skills(cls, v: list[str]) -> list[str]:
        return _validate_subset(v, ALLOWED_TECH_STACK, "skill")

    @field_validator("github")
    @classmethod
    def validate_github(cls, v: str) -> str:
        return _validate_https_host(v, ("github.com", "www.github.com"), "GitHub")

    @field_validator("linkedin")
    @classmethod
    def validate_linkedin(cls, v: str) -> str:
        return _validate_https_host(v, ("linkedin.com", "www.linkedin.com"), "LinkedIn")

    @field_validator("telegram")
    @classmethod
    def validate_telegram(cls, v: str) -> str:
        return _validate_https_host(v, ("t.me",), "Telegram")


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    full_name: str
    university: str
    role: str
    about: str
    skills: list[str]
    github: str
    linkedin: str
    telegram: str
    avatar_url: str = ""
    rating: int
    created_at: datetime

    @classmethod
    def from_orm_user(cls, user) -> "UserPublic":
        try:
            skills = json.loads(user.skills_json or "[]")
        except json.JSONDecodeError:
            skills = []
        return cls(
            id=user.id,
            email=user.email,
            full_name=user.full_name,
            university=user.university,
            role=user.role,
            about=user.about,
            skills=skills,
            github=user.github,
            linkedin=user.linkedin,
            telegram=user.telegram,
            avatar_url=getattr(user, "avatar_url", "") or "",
            rating=user.rating,
            created_at=user.created_at,
        )


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


class ListingCreate(BaseModel):
    type: str = Field(..., min_length=2, max_length=30)
    title: str = Field(..., min_length=2, max_length=150)
    desc: str = Field(..., min_length=5, max_length=2000)
    overview: str = Field(default="", max_length=4000)
    uni: str = Field(..., min_length=2, max_length=100)
    roles: list[str] = Field(default_factory=list)
    tech: list[str] = Field(default_factory=list)
    github: str = Field(default="", max_length=255)
    team_max: int | None = Field(default=None, ge=2, le=20)

    @field_validator("type")
    @classmethod
    def validate_type(cls, v: str) -> str:
        if v not in ALLOWED_LISTING_TYPES:
            raise ValueError(f"Type must be one of: {', '.join(ALLOWED_LISTING_TYPES)}")
        return v

    @field_validator("uni")
    @classmethod
    def validate_uni(cls, v: str) -> str:
        if v not in ALLOWED_UNIVERSITIES:
            raise ValueError(f"University must be one of: {', '.join(ALLOWED_UNIVERSITIES)}")
        return v

    @field_validator("roles")
    @classmethod
    def validate_roles(cls, v: list[str]) -> list[str]:
        return _validate_subset(v, ALLOWED_ROLES, "role")

    @field_validator("tech")
    @classmethod
    def validate_tech(cls, v: list[str]) -> list[str]:
        return _validate_subset(v, ALLOWED_TECH_STACK, "technology")

    @field_validator("github")
    @classmethod
    def validate_github(cls, v: str) -> str:
        return _validate_https_host(v, ("github.com", "www.github.com"), "GitHub")

    @model_validator(mode="after")
    def validate_by_listing_type(self) -> "ListingCreate":
        if self.type == "project":
            self.roles = []
            if not self.tech and not self.github:
                raise ValueError("Select at least one technology or provide a GitHub URL.")
        else:
            if not self.roles:
                raise ValueError("Select at least one role for hackathons and competitions.")
            if not self.tech:
                raise ValueError("Select at least one technology.")
        return self


class ListingUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=150)
    desc: str | None = Field(default=None, min_length=5, max_length=2000)
    overview: str | None = Field(default=None, max_length=4000)
    uni: str | None = Field(default=None, min_length=2, max_length=100)
    roles: list[str] | None = Field(default=None)
    tech: list[str] | None = Field(default=None, min_length=1)
    github: str | None = Field(default=None, max_length=255)

    @field_validator("uni")
    @classmethod
    def validate_uni(cls, v: str | None) -> str | None:
        if v is None:
            return v
        if v not in ALLOWED_UNIVERSITIES:
            raise ValueError(f"University must be one of: {', '.join(ALLOWED_UNIVERSITIES)}")
        return v

    @field_validator("roles")
    @classmethod
    def validate_roles(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return v
        return _validate_subset(v, ALLOWED_ROLES, "role")

    @field_validator("tech")
    @classmethod
    def validate_tech(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return v
        return _validate_subset(v, ALLOWED_TECH_STACK, "technology")

    @field_validator("github")
    @classmethod
    def validate_github(cls, v: str | None) -> str | None:
        if v is None:
            return v
        return _validate_https_host(v, ("github.com", "www.github.com"), "GitHub")


class ListingMember(BaseModel):
    avatar_url: str = ""
    user_id: int
    full_name: str
    role: str
    access_role: Literal["owner", "admin", "member"]


class MembershipRoleUpdate(BaseModel):
    access_role: Literal["admin", "member"]


class ListingTitleHistoryEntry(BaseModel):
    previous_title: str
    new_title: str
    changed_at: datetime

class PinnedLinks(BaseModel):
    github: str = Field(default="", max_length=255)
    figma: str = Field(default="", max_length=2048)
    docs: str = Field(default="", max_length=2048)

    @field_validator("github")
    @classmethod
    def validate_github(cls, value: str) -> str:
        return _validate_https_host(value, ("github.com", "www.github.com"), "GitHub")

    @field_validator("figma")
    @classmethod
    def validate_figma(cls, value: str) -> str:
        return _validate_https_host(value, ("figma.com", "www.figma.com"), "Figma")

    @field_validator("docs")
    @classmethod
    def validate_docs(cls, value: str) -> str:
        value = value.strip()
        if not value:
            return ""
        url = urlsplit(value)
        if (url.scheme != "https" or not url.hostname or url.username is not None or
                url.password is not None or "\\" in value or any(char.isspace() for char in value)):
            raise ValueError("Documents URL must be a valid HTTPS link.")
        return value


class PinnedLinkExtras(BaseModel):
    figma: str = ""
    docs: str = ""


class ListingResponse(BaseModel):
    id: int
    owner_id: int
    leader: str
    type: str
    title: str
    desc: str
    overview: str
    uni: str
    roles: list[str]
    tech: list[str]
    github: str
    pinned_links: PinnedLinkExtras | None = None
    contributors_count: int
    team_current: int | None
    team_max: int | None
    likes: int
    liked_by_me: bool = False
    requested_by_me: bool = False
    application_status: str | None = None
    my_access_role: Literal["owner", "admin", "member"] | None = None
    my_team_role: str | None = None
    my_membership_state: Literal["active", "removed", "left"] | None = None
    can_apply: bool = False
    pending_application_count: int | None = None
    members: list[ListingMember] = Field(default_factory=list)
    previous_titles: list[ListingTitleHistoryEntry] = Field(default_factory=list)
    created_at: datetime


class ContributionCreate(BaseModel):
    role: str = Field(default="", max_length=60)
    note: str = Field(default="", max_length=1000)


class ContributionResponse(BaseModel):
    id: int
    listing_id: int
    user_id: int
    role: str
    note: str
    status: str
    created_at: datetime


class ListingMemberProfile(BaseModel):
    full_name: str
    university: str
    role: str
    about: str
    skills: list[str]
    github: str
    linkedin: str
    telegram: str


class ApplicationReview(BaseModel):
    status: Literal["accepted", "rejected"]
    expected_created_at: datetime | None = None


class MyApplication(ContributionResponse):
    listing_title: str
    archived: bool = False
    membership_state: Literal["active", "removed", "left"] | None = None


class OwnerApplication(ContributionResponse):
    full_name: str
    university: str


class LikeToggleResponse(BaseModel):
    listing_id: int
    liked: bool
    likes: int


class GitHubExtractRequest(BaseModel):
    github: str = Field(..., min_length=10, max_length=255)

    @field_validator("github")
    @classmethod
    def validate_github(cls, v: str) -> str:
        cleaned = _validate_https_host(v, ("github.com", "www.github.com"), "GitHub")
        if not cleaned:
            raise ValueError("Enter a valid GitHub repository URL.")
        return cleaned


class GitHubExtractResponse(BaseModel):
    tech: list[str]
    message: str


class MessageCreate(BaseModel):
    reply_to_id: int | None = Field(default=None, gt=0)
    body: str = Field(min_length=1, max_length=2000)

    @field_validator("body")
    @classmethod
    def validate_body(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Enter a message.")
        return value


class MessageAttachmentResponse(BaseModel):
    id: int
    original_name: str
    mime_type: str
    media_kind: Literal["image", "video", "audio", "file"]
    size_bytes: int
    url: str


class MessageReplyPreview(BaseModel):
    id: int
    user_id: int
    full_name: str
    excerpt: str


class MessageResponse(BaseModel):
    reply_to: MessageReplyPreview | None = None
    id: int
    user_id: int
    full_name: str
    avatar_url: str = ""
    body: str
    encrypted: bool = True
    attachments: list[MessageAttachmentResponse] = Field(default_factory=list)
    created_at: datetime


class UserPublicProfile(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    university: str
    role: str
    about: str
    skills: list[str]
    github: str
    linkedin: str
    telegram: str
    avatar_url: str = ""
    rating: int
    created_at: datetime

    @classmethod
    def from_orm_user(cls, user) -> "UserPublicProfile":
        if getattr(user, "technology_items", None):
            skills = [t.name for t in user.technology_items]
        else:
            try:
                skills = json.loads(user.skills_json or "[]")
            except json.JSONDecodeError:
                skills = []
        return cls(
            id=user.id,
            full_name=user.full_name,
            university=user.university,
            role=user.role,
            about=user.about,
            skills=skills,
            github=user.github,
            linkedin=user.linkedin,
            telegram=user.telegram,
            avatar_url=getattr(user, "avatar_url", "") or "",
            rating=user.rating,
            created_at=user.created_at,
        )


class UserPublicDetail(UserPublicProfile):
    owned_listings: list[ListingResponse] = Field(default_factory=list)
    joined_listings: list[ListingResponse] = Field(default_factory=list)


class ChatReadUpdate(BaseModel):
    message_id: int = Field(gt=0)


class ChatBulkDelete(BaseModel):
    message_ids: list[Annotated[int, Field(gt=0)]] = Field(min_length=1, max_length=100)
    scope: Literal["me", "everyone"] = "me"


class ChatUnread(BaseModel):
    count: int
    first_unread_id: int | None
    read_by_others_through: int = 0
    cleared_through: int = 0
    removed_ids: list[int] = Field(default_factory=list)
