"""SQLAlchemy ORM models for UniForge."""

from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Table,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


user_technologies = Table(
    "user_technologies",
    Base.metadata,
    Column("user_id", Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("technology_id", Integer, ForeignKey("technologies.id", ondelete="CASCADE"), primary_key=True),
)

listing_roles = Table(
    "listing_roles",
    Base.metadata,
    Column("listing_id", Integer, ForeignKey("listings.id", ondelete="CASCADE"), primary_key=True),
    Column("role_id", Integer, ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
)

listing_technologies = Table(
    "listing_technologies",
    Base.metadata,
    Column("listing_id", Integer, ForeignKey("listings.id", ondelete="CASCADE"), primary_key=True),
    Column("technology_id", Integer, ForeignKey("technologies.id", ondelete="CASCADE"), primary_key=True),
)


class University(Base):
    __tablename__ = "universities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    short_name: Mapped[str] = mapped_column(String(40), nullable=False)
    city: Mapped[str] = mapped_column(String(80), default="", nullable=False)
    domains_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    theme_primary: Mapped[str] = mapped_column(String(20), default="#2563eb", nullable=False)
    theme_accent: Mapped[str] = mapped_column(String(20), default="#0d9488", nullable=False)
    theme_tint_light: Mapped[str] = mapped_column(String(20), default="#eff6ff", nullable=False)
    theme_tint_dark: Mapped[str] = mapped_column(String(20), default="#172554", nullable=False)

    users: Mapped[list["User"]] = relationship(back_populates="university_ref")
    listings: Mapped[list["Listing"]] = relationship(back_populates="university_ref")


class Role(Base):
    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(60), unique=True, index=True, nullable=False)

    users: Mapped[list["User"]] = relationship(back_populates="primary_role_ref")


class Technology(Base):
    __tablename__ = "technologies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(60), unique=True, index=True, nullable=False)
    category: Mapped[str] = mapped_column(String(60), default="General", nullable=False)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(100), nullable=False)
    university: Mapped[str] = mapped_column(String(100), nullable=False)
    university_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("universities.id", ondelete="SET NULL"), index=True, nullable=True
    )
    role: Mapped[str] = mapped_column(String(60), nullable=False)
    primary_role_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("roles.id", ondelete="SET NULL"), index=True, nullable=True
    )
    about: Mapped[str] = mapped_column(Text, default="", nullable=False)
    skills_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    github: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    linkedin: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    telegram: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    avatar_url: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    rating: Mapped[int] = mapped_column(Integer, default=100, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    university_ref: Mapped["University | None"] = relationship(back_populates="users")
    primary_role_ref: Mapped["Role | None"] = relationship(back_populates="users")
    technology_items: Mapped[list["Technology"]] = relationship(
        secondary=user_technologies, lazy="selectin"
    )
    listings: Mapped[list["Listing"]] = relationship(
        back_populates="owner", cascade="all, delete-orphan"
    )
    requests: Mapped[list["ContributionRequest"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    likes: Mapped[list["ListingLike"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class Listing(Base):
    __tablename__ = "listings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    type: Mapped[str] = mapped_column(String(30), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    desc: Mapped[str] = mapped_column(Text, nullable=False)
    overview: Mapped[str] = mapped_column(Text, default="", nullable=False)
    uni: Mapped[str] = mapped_column(String(100), index=True, nullable=False)
    university_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("universities.id", ondelete="SET NULL"), index=True, nullable=True
    )
    roles_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    tech_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    github: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    contributors_count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    team_current: Mapped[int | None] = mapped_column(Integer, nullable=True)
    team_max: Mapped[int | None] = mapped_column(Integer, nullable=True)
    likes_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    owner: Mapped["User"] = relationship(back_populates="listings")
    university_ref: Mapped["University | None"] = relationship(back_populates="listings")
    role_items: Mapped[list["Role"]] = relationship(
        secondary=listing_roles, lazy="selectin"
    )
    technology_items: Mapped[list["Technology"]] = relationship(
        secondary=listing_technologies, lazy="selectin"
    )
    title_history: Mapped[list["ListingTitleHistory"]] = relationship(
        back_populates="listing",
        cascade="all, delete-orphan",
        order_by="ListingTitleHistory.changed_at.desc(), ListingTitleHistory.id.desc()",
    )
    memberships: Mapped[list["ListingMembership"]] = relationship(
        cascade="all, delete-orphan"
    )
    requests: Mapped[list["ContributionRequest"]] = relationship(
        back_populates="listing", cascade="all, delete-orphan"
    )
    likes: Mapped[list["ListingLike"]] = relationship(
        back_populates="listing", cascade="all, delete-orphan"
    )


class ListingTitleHistory(Base):
    __tablename__ = "listing_title_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    listing_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("listings.id", ondelete="CASCADE"), index=True, nullable=False
    )
    previous_title: Mapped[str] = mapped_column(String(150), nullable=False)
    new_title: Mapped[str] = mapped_column(String(150), nullable=False)
    changed_by_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    listing: Mapped["Listing"] = relationship(back_populates="title_history")


class ContributionRequest(Base):
    __tablename__ = "contribution_requests"
    __table_args__ = (
        UniqueConstraint("user_id", "listing_id", name="uq_user_listing_request"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    listing_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("listings.id", ondelete="CASCADE"), index=True, nullable=False
    )
    role: Mapped[str] = mapped_column(String(60), default="", nullable=False)
    note: Mapped[str] = mapped_column(Text, default="", nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="requests")
    listing: Mapped["Listing"] = relationship(back_populates="requests")


class ListingMembership(Base):
    __tablename__ = "listing_memberships"

    listing_id: Mapped[int] = mapped_column(
        ForeignKey("listings.id", ondelete="CASCADE"), primary_key=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    team_role: Mapped[str] = mapped_column(String(60), nullable=False)
    access_role: Mapped[str] = mapped_column(String(10), nullable=False)
    state: Mapped[str] = mapped_column(String(10), nullable=False)

    user: Mapped["User"] = relationship()


class ApplicationHistory(Base):
    __tablename__ = "application_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    listing_id: Mapped[int] = mapped_column(
        ForeignKey("listings.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    role: Mapped[str] = mapped_column(String(60), nullable=False)
    note: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(30), nullable=False)
    membership_state: Mapped[str | None] = mapped_column(String(10), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class ListingPinnedLinks(Base):
    __tablename__ = "listing_pinned_links"

    listing_id: Mapped[int] = mapped_column(ForeignKey("listings.id", ondelete="CASCADE"), primary_key=True)
    figma: Mapped[str] = mapped_column(String(2048), default="")
    docs: Mapped[str] = mapped_column(String(2048), default="")


class ListingChatRead(Base):
    __tablename__ = "listing_chat_reads"

    listing_id: Mapped[int] = mapped_column(ForeignKey("listings.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    last_message_id: Mapped[int] = mapped_column(Integer)


class ListingChatClear(Base):
    __tablename__ = "listing_chat_clears"

    listing_id: Mapped[int] = mapped_column(ForeignKey("listings.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    through_id: Mapped[int] = mapped_column(Integer)


class ListingMessage(Base):
    __tablename__ = "listing_messages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    listing_id: Mapped[int] = mapped_column(
        ForeignKey("listings.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    body: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship()
    reply: Mapped["ListingMessageReply | None"] = relationship(
        foreign_keys="ListingMessageReply.message_id", cascade="all, delete-orphan"
    )
    attachments: Mapped[list["MessageAttachment"]] = relationship(
        back_populates="message", cascade="all, delete-orphan", lazy="selectin"
    )


class MessageAttachment(Base):
    __tablename__ = "message_attachments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    message_id: Mapped[int] = mapped_column(
        ForeignKey("listing_messages.id", ondelete="CASCADE"), index=True, nullable=False
    )
    listing_id: Mapped[int] = mapped_column(
        ForeignKey("listings.id", ondelete="CASCADE"), index=True, nullable=False
    )
    original_name: Mapped[str] = mapped_column(String(255), nullable=False)
    stored_name: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(120), nullable=False)
    media_kind: Mapped[str] = mapped_column(String(20), nullable=False)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    encrypted: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    message: Mapped["ListingMessage"] = relationship(back_populates="attachments")

class ListingMessageReply(Base):
    __tablename__ = "listing_message_replies"

    message_id: Mapped[int] = mapped_column(
        ForeignKey("listing_messages.id", ondelete="CASCADE"), primary_key=True
    )
    original_id: Mapped[int] = mapped_column(
        ForeignKey("listing_messages.id", ondelete="CASCADE"), index=True
    )
    original: Mapped["ListingMessage"] = relationship(foreign_keys=[original_id])


class ListingMessageHidden(Base):
    __tablename__ = "listing_message_hidden"

    message_id: Mapped[int] = mapped_column(ForeignKey("listing_messages.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True)


class ListingMessageDeleted(Base):
    __tablename__ = "listing_message_deleted"

    message_id: Mapped[int] = mapped_column(ForeignKey("listing_messages.id", ondelete="CASCADE"), primary_key=True)


class ListingLike(Base):
    __tablename__ = "listing_likes"
    __table_args__ = (
        UniqueConstraint("user_id", "listing_id", name="uq_user_listing_like"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    listing_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("listings.id", ondelete="CASCADE"), index=True, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="likes")
    listing: Mapped["Listing"] = relationship(back_populates="likes")
