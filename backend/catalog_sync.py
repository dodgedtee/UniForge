"""Database schema migration, catalog seeding, and normalized relation sync."""

from __future__ import annotations

import json
import logging

from sqlalchemy import inspect, select, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from backend.catalog import (
    ALLOWED_ROLES,
    ALLOWED_TECH_STACK,
    KAZAKHSTAN_UNIVERSITIES,
    TECH_CATEGORY_BY_NAME,
)
from backend.database import Base
from backend.models import Listing, Role, Technology, University, User

logger = logging.getLogger(__name__)


def _ensure_column(connection, table_name: str, column_name: str, ddl: str) -> None:
    inspector = inspect(connection)
    if table_name not in inspector.get_table_names():
        return
    columns = {col["name"] for col in inspector.get_columns(table_name)}
    if column_name not in columns:
        connection.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {column_name} {ddl}"))


def _seed_lookup_tables(db: Session) -> None:
    existing_unis = {u.name: u for u in db.scalars(select(University)).all()}
    for item in KAZAKHSTAN_UNIVERSITIES:
        theme = item["theme"]
        uni = existing_unis.get(item["name"])
        if uni is None:
            db.add(
                University(
                    name=item["name"],
                    short_name=item["short_name"],
                    city=item["city"],
                    domains_json=json.dumps(list(item["domains"])),
                    theme_primary=theme["primary"],
                    theme_accent=theme["accent"],
                    theme_tint_light=theme["tint_light"],
                    theme_tint_dark=theme["tint_dark"],
                )
            )
        else:
            uni.short_name = item["short_name"]
            uni.city = item["city"]
            uni.domains_json = json.dumps(list(item["domains"]))
            uni.theme_primary = theme["primary"]
            uni.theme_accent = theme["accent"]
            uni.theme_tint_light = theme["tint_light"]
            uni.theme_tint_dark = theme["tint_dark"]

    existing_roles = {r.name: r for r in db.scalars(select(Role)).all()}
    for role_name in ALLOWED_ROLES:
        if role_name not in existing_roles:
            db.add(Role(name=role_name))

    existing_tech = {t.name: t for t in db.scalars(select(Technology)).all()}
    for tech_name in ALLOWED_TECH_STACK:
        category = TECH_CATEGORY_BY_NAME.get(tech_name, "General")
        tech = existing_tech.get(tech_name)
        if tech is None:
            db.add(Technology(name=tech_name, category=category))
        elif tech.category != category:
            tech.category = category

    db.flush()


def sync_user_relations(db: Session, user: User, skills: list[str] | None = None) -> None:
    """Keep normalized FK and M2M columns in sync with string/JSON columns."""
    uni = db.scalar(select(University).where(University.name == user.university))
    user.university_id = uni.id if uni else None

    role = db.scalar(select(Role).where(Role.name == user.role))
    user.primary_role_id = role.id if role else None

    if skills is None:
        try:
            skills = json.loads(user.skills_json or "[]")
        except json.JSONDecodeError:
            skills = []
    else:
        user.skills_json = json.dumps(skills)

    if skills:
        tech_rows = db.scalars(select(Technology).where(Technology.name.in_(skills))).all()
        by_name = {t.name: t for t in tech_rows}
        user.technology_items = [by_name[name] for name in skills if name in by_name]
    else:
        user.technology_items = []


def sync_listing_relations(
    db: Session,
    listing: Listing,
    roles: list[str] | None = None,
    tech: list[str] | None = None,
) -> None:
    """Keep normalized listing university FK and role/tech M2M rows in sync."""
    uni = db.scalar(select(University).where(University.name == listing.uni))
    listing.university_id = uni.id if uni else None

    if listing.type == "project":
        clean_roles: list[str] = []
    elif roles is None:
        try:
            clean_roles = json.loads(listing.roles_json or "[]")
        except json.JSONDecodeError:
            clean_roles = []
    else:
        clean_roles = roles
    listing.roles_json = json.dumps(clean_roles)

    if clean_roles:
        role_rows = db.scalars(select(Role).where(Role.name.in_(clean_roles))).all()
        by_name = {r.name: r for r in role_rows}
        listing.role_items = [by_name[name] for name in clean_roles if name in by_name]
    else:
        listing.role_items = []

    if tech is None:
        try:
            clean_tech = json.loads(listing.tech_json or "[]")
        except json.JSONDecodeError:
            clean_tech = []
    else:
        clean_tech = tech
        listing.tech_json = json.dumps(clean_tech)

    if clean_tech:
        tech_rows = db.scalars(select(Technology).where(Technology.name.in_(clean_tech))).all()
        by_name = {t.name: t for t in tech_rows}
        listing.technology_items = [by_name[name] for name in clean_tech if name in by_name]
    else:
        listing.technology_items = []


def seed_and_migrate_schema(target_engine: Engine) -> None:
    """Create missing tables/columns, seed catalog tables, and backfill normalized FKs."""
    Base.metadata.create_all(bind=target_engine)
    with target_engine.begin() as connection:
        _ensure_column(connection, "users", "avatar_url", "VARCHAR(255) NOT NULL DEFAULT ''")
        _ensure_column(connection, "users", "university_id", "INTEGER NULL")
        _ensure_column(connection, "users", "primary_role_id", "INTEGER NULL")
        _ensure_column(connection, "listings", "university_id", "INTEGER NULL")

    with Session(target_engine) as db:
        _seed_lookup_tables(db)
        for user in db.scalars(select(User)).all():
            if user.university_id is None or user.primary_role_id is None or (
                user.skills_json not in ("", "[]") and not user.technology_items
            ):
                sync_user_relations(db, user)
        for listing in db.scalars(select(Listing)).all():
            needs_project_strip = listing.type == "project" and listing.roles_json not in ("", "[]")
            if (
                listing.university_id is None
                or needs_project_strip
                or (listing.roles_json not in ("", "[]") and not listing.role_items)
                or (listing.tech_json not in ("", "[]") and not listing.technology_items)
            ):
                sync_listing_relations(db, listing)
        db.commit()
