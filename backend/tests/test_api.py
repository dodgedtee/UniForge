"""End-to-end API tests for UniForge FastAPI backend (JWT + SQLite + SQLAlchemy)."""

from contextlib import contextmanager

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import backend.main as main_module
from backend.database import Base, get_db
from backend.main import app
from backend.models import ContributionRequest, Listing, ListingMembership
from backend.routers.listings import backfill_memberships


@pytest.fixture()
def client(monkeypatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
    Base.metadata.create_all(bind=engine)
    monkeypatch.setattr(main_module, "engine", engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def _register_user(client: TestClient, email: str = "alikhan@sdu.edu.kz", password: str = "StrongPass123"):
    return client.post(
        "/api/auth/register",
        json={
            "full_name": "Alikhan Saparov",
            "email": email,
            "password": password,
            "university": "SDU",
            "role": "Backend",
            "skills": ["Python", "FastAPI", "PostgreSQL"],
        },
    )


def test_health_and_options(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    opts = client.get("/api/auth/options")
    assert opts.status_code == 200
    assert "SDU" in opts.json()["universities"]
    assert "Python" in opts.json()["tech_stack"]


def test_register_login_and_me_profile_flow(client: TestClient):
    reg = _register_user(client)
    assert reg.status_code == 201
    data = reg.json()
    assert data["token_type"] == "bearer"
    assert data["access_token"]
    assert data["user"]["email"] == "alikhan@sdu.edu.kz"
    assert data["user"]["university"] == "SDU"

    # Duplicate registration rejected
    dup = _register_user(client)
    assert dup.status_code == 409

    # Wrong password rejected
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "alikhan@sdu.edu.kz", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    # Valid login issues JWT
    login = client.post(
        "/api/auth/login",
        json={"email": "alikhan@sdu.edu.kz", "password": "StrongPass123"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Unauthenticated /me fails
    assert client.get("/api/auth/me").status_code == 401

    # Authenticated /me succeeds
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["full_name"] == "Alikhan Saparov"

    # Update profile
    updated = client.put(
        "/api/auth/me",
        headers=headers,
        json={
            "full_name": "Alikhan S.",
            "university": "KBTU",
            "role": "AI / ML",
            "about": "Building agentic student tools.",
            "skills": ["Python", "LangGraph"],
            "github": "https://github.com/alikhan",
            "linkedin": "",
            "telegram": "https://t.me/alikhan_dev",
        },
    )
    assert updated.status_code == 200
    assert updated.json()["university"] == "KBTU"
    assert updated.json()["skills"] == ["Python", "LangGraph"]


def test_static_validation_on_register(client: TestClient):
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Test User",
            "email": "test@sdu.edu.kz",
            "password": "StrongPass123",
            "university": "Random Fake Uni",
            "role": "Backend",
            "skills": ["Python"],
        },
    )
    assert res.status_code == 422


def test_listings_crud_like_and_contribute(client: TestClient):
    token1 = _register_user(client, "owner@sdu.edu.kz").json()["access_token"]
    token2 = _register_user(client, "peer@kbtu.kz").json()["access_token"]
    h1 = {"Authorization": f"Bearer {token1}"}
    h2 = {"Authorization": f"Bearer {token2}"}

    created = client.post(
        "/api/listings",
        headers=h1,
        json={
            "type": "project",
            "title": "Campus AI Helper",
            "desc": "An open-source student assistant for university courses.",
            "uni": "SDU",
            "roles": ["Frontend", "Backend"],
            "tech": ["Python", "React"],
            "github": "https://github.com/uniforge/campus-ai",
        },
    )
    assert created.status_code == 201
    listing_id = created.json()["id"]

    # Non-owner cannot edit or delete
    assert (
        client.put(f"/api/listings/{listing_id}", headers=h2, json={"title": "Hacked"}).status_code
        == 403
    )
    assert client.delete(f"/api/listings/{listing_id}", headers=h2).status_code == 403

    # Owner can update
    upd = client.put(
        f"/api/listings/{listing_id}", headers=h1, json={"title": "Campus AI Helper v2"}
    )
    assert upd.status_code == 200
    assert upd.json()["title"] == "Campus AI Helper v2"

    # Peer can toggle like on project
    like1 = client.post(f"/api/listings/{listing_id}/like", headers=h2)
    assert like1.status_code == 200
    assert like1.json()["liked"] is True
    assert like1.json()["likes"] == 1

    like2 = client.post(f"/api/listings/{listing_id}/like", headers=h2)
    assert like2.json()["liked"] is False
    assert like2.json()["likes"] == 0

    # Peer can send non-withdrawable contribution invite
    c1 = client.post(
        f"/api/listings/{listing_id}/contribute",
        headers=h2,
        json={"role": "Frontend", "note": "Happy to help with React UI!"},
    )
    assert c1.status_code == 201
    c2 = client.post(
        f"/api/listings/{listing_id}/contribute",
        headers=h2,
        json={"note": "Duplicate click"},
    )
    assert c2.status_code == 201
    assert c2.json()["id"] == c1.json()["id"]

    detail = client.get(f"/api/listings/{listing_id}", headers=h2).json()
    assert detail["requested_by_me"] is True
    assert detail["application_status"] == "pending"
    assert detail["contributors_count"] == 1

    applications_path = f"/api/listings/{listing_id}/applications"
    decision_path = f"{applications_path}/{c1.json()['id']}"
    assert client.get(applications_path, headers=h2).status_code == 403
    assert client.patch(decision_path, headers=h2, json={"status": "accepted"}).status_code == 403
    application = client.get(applications_path, headers=h1).json()[0]
    assert application["full_name"] == "Alikhan Saparov"
    assert application["university"] == "SDU"
    assert application["role"] == "Frontend"
    assert application["note"] == "Happy to help with React UI!"
    assert application["status"] == "pending"
    assert client.patch(decision_path, headers=h1, json={"status": "accepted"}).status_code == 200
    assert client.patch(decision_path, headers=h1, json={"status": "accepted"}).status_code == 200
    assert client.patch(decision_path, headers=h1, json={"status": "rejected"}).status_code == 409
    detail = client.get(f"/api/listings/{listing_id}", headers=h2).json()
    assert detail["application_status"] == "accepted"
    assert detail["contributors_count"] == 2
    assert [member["access_role"] for member in detail["members"]] == ["owner", "member"]
    assert detail["members"][1]["role"] == "Frontend"

    # Owner can delete
    assert client.delete(f"/api/listings/{listing_id}", headers=h1).status_code == 204
    assert client.get(f"/api/listings/{listing_id}").status_code == 404


def test_full_name_moderation_on_registration_and_profile_update(client: TestClient):
    profile = {"university": "SDU", "role": "Backend"}
    registration = {
        **profile,
        "email": "student@sdu.edu.kz",
        "password": "StrongPass123",
    }

    blocked_names = [
        "секс",
        "секса",
        "секси",
        "Али СЕКС",
        "Али-секс",
        "porno",
        "ＰＯＲＮＯ",
        "Али-порно",
        "Али боқбас",
        "fuck",
        "Али чурка",
        "Али nigger",
    ]
    for name in blocked_names:
        response = client.post("/api/auth/register", json={**registration, "full_name": name})
        assert response.status_code == 422
        assert response.json()["detail"][0]["loc"] == ["body", "full_name"]

    registered = client.post(
        "/api/auth/register", json={**registration, "full_name": "Сексенбай"}
    )
    assert registered.status_code == 201
    assert registered.json()["user"]["full_name"] == "Сексенбай"
    headers = {"Authorization": f"Bearer {registered.json()['access_token']}"}

    for name in blocked_names:
        response = client.put("/api/auth/me", headers=headers, json={**profile, "full_name": name})
        assert response.status_code == 422
        assert response.json()["detail"][0]["loc"] == ["body", "full_name"]

    assert client.get("/api/auth/me", headers=headers).json()["full_name"] == "Сексенбай"

    updated = client.put(
        "/api/auth/me", headers=headers, json={**profile, "full_name": "Сексенбай Әлиев"}
    )
    assert updated.status_code == 200
    assert updated.json()["full_name"] == "Сексенбай Әлиев"


def test_review_reject_and_team_capacity(client: TestClient):
    def register(email):
        token = _register_user(client, email).json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    owner = register("team-owner@sdu.edu.kz")
    first = register("first@sdu.edu.kz")
    second = register("second@sdu.edu.kz")
    third = register("third@sdu.edu.kz")
    created = client.post(
        "/api/listings",
        headers=owner,
        json={
            "type": "hackathon",
            "title": "Campus Hackathon",
            "desc": "A team with one open place.",
            "uni": "SDU",
            "roles": ["Frontend"],
            "tech": ["React"],
            "team_max": 2,
        },
    )
    assert created.status_code == 201
    path = f"/api/listings/{created.json()['id']}"
    assert client.post(f"{path}/contribute", headers=owner, json={"role": "Frontend"}).status_code == 403

    def apply(headers):
        response = client.post(f"{path}/contribute", headers=headers, json={"role": "Frontend"})
        assert response.status_code == 201
        return f"{path}/applications/{response.json()['id']}"

    first_path = apply(first)
    second_path = apply(second)
    pending_url = f"{path}/applications?pending_only=true"
    history_url = "/api/listings/applications/mine"
    assert client.get(pending_url, headers=owner).status_code == 200
    assert len(client.get(pending_url, headers=owner).json()) == 2
    assert client.get(path, headers=owner).json()["pending_application_count"] == 2
    assert client.get(path, headers=first).json()["pending_application_count"] is None
    assert [(row["listing_title"], row["status"]) for row in client.get(history_url, headers=first).json()] == [
        ("Campus Hackathon", "pending")
    ]
    assert client.get(history_url, headers=third).json() == []

    assert client.patch(first_path, headers=owner, json={"status": "accepted"}).status_code == 200
    assert client.post(f"{path}/contribute", headers=third, json={"role": "Frontend"}).status_code == 409
    assert client.get(history_url, headers=first).json()[0]["status"] == "accepted"
    assert client.patch(second_path, headers=owner, json={"status": "accepted"}).status_code == 409
    assert client.patch(second_path, headers=owner, json={"status": "rejected"}).status_code == 200
    details = client.get(path, headers=second).json()
    assert details["application_status"] == "rejected"
    assert details["team_current"] == details["team_max"] == 2
    assert len(details["members"]) == 2

    assert client.get(pending_url, headers=owner).json() == []
    assert client.get(path, headers=owner).json()["pending_application_count"] == 0
    assert len(client.get(f"{path}/applications", headers=owner).json()) == 2
    assert client.get(history_url, headers=second).json()[0]["status"] == "rejected"
    assert client.get(history_url).status_code == 401
    assert client.get(pending_url, headers=first).status_code == 403

    member_id = next(row["user_id"] for row in details["members"] if row["access_role"] == "member")
    assert client.delete(f"{path}/members/{member_id}", headers=first).status_code == 204
    assert client.get(history_url, headers=first).json()[0]["membership_state"] == "left"
    apply(third)
    assert client.get(history_url, headers=third).json()[0]["status"] == "pending"


def test_project_roles_and_joined_listings(client: TestClient):
    def register(label):
        user = _register_user(client, email=f"{label}@sdu.edu.kz").json()
        return user["user"]["id"], {"Authorization": f"Bearer {user['access_token']}"}

    owner_id, owner = register("owner")
    admin_id, admin = register("admin")
    member_id, member = register("member")
    peer_id, peer = register("peer")
    created = client.post(
        "/api/listings",
        headers=owner,
        json={
            "type": "project",
            "title": "Student project",
            "desc": "Build a project with three students.",
            "uni": "SDU",
            "roles": ["Frontend"],
            "tech": ["React"],
        },
    )
    assert created.status_code == 201
    listing_id = created.json()["id"]
    path = f"/api/listings/{listing_id}"
    applications = f"{path}/applications"
    members = f"{path}/members"

    def apply(headers):
        response = client.post(f"{path}/contribute", headers=headers, json={"role": "Frontend"})
        assert response.status_code == 201
        return f"{applications}/{response.json()['id']}"

    def accept(application, headers):
        return client.patch(application, headers=headers, json={"status": "accepted"})

    def set_role(user_id, role, headers):
        return client.patch(f"{members}/{user_id}", headers=headers, json={"access_role": role})

    assert client.get("/api/listings/joined", headers=owner).json() == []
    assert client.get("/api/listings/mine", headers=owner).json()[0]["my_access_role"] == "owner"
    assert accept(apply(admin), owner).status_code == 200
    assert accept(apply(member), owner).status_code == 200
    joined = client.get("/api/listings/joined", headers=member).json()
    assert [(row["id"], row["my_access_role"], row["my_team_role"]) for row in joined] == [
        (listing_id, "member", "Frontend")
    ]
    assert set_role(admin_id, "admin", owner).status_code == 204
    assert client.get("/api/listings/joined", headers=admin).json()[0]["my_access_role"] == "admin"
    assert set_role(member_id, "admin", admin).status_code == 403
    assert client.get(applications, headers=admin).status_code == 200
    assert client.get(applications, headers=member).status_code == 403
    assert accept(apply(peer), admin).status_code == 200
    assert client.put(path, headers=admin, json={"title": "Changed"}).status_code == 403
    assert client.delete(path, headers=admin).status_code == 403
    assert client.delete(f"{members}/{owner_id}", headers=admin).status_code == 403
    assert client.delete(f"{members}/{owner_id}", headers=owner).status_code == 403
    assert set_role(peer_id, "admin", owner).status_code == 204
    assert client.delete(f"{members}/{peer_id}", headers=admin).status_code == 403
    detail = client.get(path).json()
    assert detail["contributors_count"] == 4
    assert [(row["user_id"], row["access_role"]) for row in detail["members"]] == [
        (owner_id, "owner"), (admin_id, "admin"), (peer_id, "admin"), (member_id, "member")
    ]
    assert client.delete(f"{members}/{member_id}", headers=admin).status_code == 204
    assert client.get("/api/listings/joined", headers=member).json() == []
    former = client.get(path, headers=member).json()
    assert former["my_membership_state"] == "removed"
    assert former["application_status"] == "accepted"
    assert former["contributors_count"] == 3

    assert set_role(admin_id, "member", owner).status_code == 204
    assert client.get("/api/listings/joined", headers=admin).json()[0]["my_access_role"] == "member"
    assert client.delete(f"{members}/{admin_id}", headers=admin).status_code == 204
    assert client.get("/api/listings/joined", headers=admin).json() == []
    assert client.get(path, headers=admin).json()["my_membership_state"] == "left"
    assert client.delete(f"{members}/{peer_id}", headers=owner).status_code == 204
    assert client.get(path).json()["contributors_count"] == 1


def test_legacy_accepted_applications_backfill_without_reactivating_members(client: TestClient):
    owner = _register_user(client, email="legacy-owner@sdu.edu.kz").json()["user"]
    member = _register_user(client, email="legacy-member@sdu.edu.kz").json()["user"]
    with contextmanager(app.dependency_overrides[get_db])() as db:
        listing = Listing(
            owner_id=owner["id"], type="project", title="Legacy project",
            desc="Previously accepted team members", uni="SDU",
        )
        db.add(listing)
        db.flush()
        key = (listing.id, member["id"])
        db.add(ContributionRequest(
            listing_id=listing.id, user_id=member["id"], status="accepted", role="Frontend"
        ))
        db.flush()
        backfill_memberships(db.connection())
        backfill_memberships(db.connection())
        membership = db.get(ListingMembership, key)
        assert membership.team_role == "Frontend"
        assert membership.access_role == "member"
        assert membership.state == "active"
        membership.state = "removed"
        db.flush()
        backfill_memberships(db.connection())
        db.expire_all()
        assert db.get(ListingMembership, key).state == "removed"


def _project_with_applicant(client: TestClient):
    owner = _register_user(client, email="project-owner@sdu.edu.kz").json()
    applicant = _register_user(client, email="project-applicant@sdu.edu.kz").json()
    owner_headers = {"Authorization": f"Bearer {owner['access_token']}"}
    applicant_headers = {"Authorization": f"Bearer {applicant['access_token']}"}
    listing = client.post(
        "/api/listings", headers=owner_headers,
        json={
            "type": "project", "title": "Campus Team", "desc": "Build a project as a team.",
            "uni": "SDU", "roles": ["Frontend", "Backend"], "tech": ["React"],
        },
    )
    assert listing.status_code == 201
    return f"/api/listings/{listing.json()['id']}", applicant["user"]["id"], owner_headers, applicant_headers


def test_reapply_after_decline_leaving_and_removal(client: TestClient):
    path, applicant_id, owner, applicant = _project_with_applicant(client)

    def apply(note):
        response = client.post(f"{path}/contribute", headers=applicant, json={"role": "Backend", "note": note})
        assert response.status_code == 201
        return response.json()

    def review(application, status):
        return client.patch(
            f"{path}/applications/{application['id']}", headers=owner,
            json={"status": status, "expected_created_at": application["created_at"]},
        )

    first = apply("First attempt")
    assert review(first, "rejected").status_code == 200
    assert client.get(path, headers=applicant).json()["can_apply"]
    second = apply("Second attempt")
    assert second["created_at"] != first["created_at"]
    assert apply("Duplicate pending application")["note"] == "Second attempt"
    assert review(first, "accepted").status_code == 409
    assert review(second, "accepted").status_code == 200

    assert client.delete(f"{path}/members/{applicant_id}", headers=applicant).status_code == 204
    assert client.get(path, headers=applicant).json()["can_apply"]
    third = apply("I can come back")
    assert review(third, "accepted").status_code == 200
    assert client.delete(f"{path}/members/{applicant_id}", headers=owner).status_code == 204
    assert client.get(path, headers=applicant).json()["can_apply"]
    fourth = apply("I can rejoin")
    assert client.get(path, headers=applicant).json()["application_status"] == "pending"
    assert review(fourth, "accepted").status_code == 200
    detail = client.get(path, headers=applicant).json()
    assert [row["access_role"] for row in detail["members"]] == ["owner", "member"]
    assert not detail["can_apply"]
    assert detail["contributors_count"] == 2

    history = client.get("/api/listings/applications/mine", headers=applicant).json()
    assert [(row["status"], row["membership_state"], row["archived"]) for row in history] == [
        ("accepted", "active", False),
        ("accepted", "removed", True),
        ("accepted", "left", True),
        ("rejected", None, True),
    ]


def test_project_block_revokes_access_and_chat(client: TestClient):
    path, applicant_id, owner, applicant = _project_with_applicant(client)
    messages = f"{path}/messages"
    blocks = f"{path}/blocks/{applicant_id}"
    assert client.get(messages).status_code == 401
    assert client.get(messages, headers=applicant).status_code == 403
    assert client.post(messages, headers=applicant, json={"body": "Test"}).status_code == 403
    assert client.post(messages, headers=owner, json={"body": "  "}).status_code == 422
    assert client.put(blocks, headers=applicant).status_code == 403

    pending = client.post(f"{path}/contribute", headers=applicant, json={"role": "Frontend"}).json()
    assert client.put(blocks, headers=owner).status_code == 204
    assert client.get(f"{path}/applications?pending_only=true", headers=owner).json() == []
    assert client.patch(
        f"{path}/applications/{pending['id']}", headers=owner, json={"status": "accepted"},
    ).status_code == 404
    assert client.get(path, headers=applicant).status_code == 404
    assert client.get("/api/listings", headers=applicant).json() == []
    assert client.get("/api/listings/applications/mine", headers=applicant).json() == []
    assert client.post(f"{path}/like", headers=applicant).status_code == 404
    assert client.post(f"{path}/contribute", headers=applicant, json={}).status_code == 404
    assert client.get(messages, headers=applicant).status_code == 404
    assert client.get(f"{path}/blocks", headers=owner).json()[0]["user_id"] == applicant_id

    assert client.delete(blocks, headers=owner).status_code == 204
    assert client.get(path, headers=applicant).json()["can_apply"]
    assert client.get(messages, headers=applicant).status_code == 403
    applied = client.post(f"{path}/contribute", headers=applicant, json={"role": "Frontend"}).json()
    assert client.patch(
        f"{path}/applications/{applied['id']}", headers=owner, json={"status": "accepted"},
    ).status_code == 200
    greeting = client.post(messages, headers=owner, json={"body": "Welcome to the project"}).json()
    assert greeting["body"] == "Welcome to the project"
    reply = client.post(messages, headers=applicant, json={"body": "Thanks!"}).json()
    assert client.get(f"{messages}?after={greeting['id']}", headers=owner).json() == [reply]
    assert client.get(f"{messages}?before={reply['id']}", headers=applicant).json() == [greeting]
    assert client.delete(f"{path}/members/{applicant_id}", headers=applicant).status_code == 204
    assert client.get(messages, headers=applicant).status_code == 403
    applied = client.post(f"{path}/contribute", headers=applicant, json={"role": "Frontend"}).json()
    assert client.patch(
        f"{path}/applications/{applied['id']}", headers=owner, json={"status": "accepted"},
    ).status_code == 200
    assert client.put(blocks, headers=owner).status_code == 204
    assert client.get("/api/listings/joined", headers=applicant).json() == []
    assert client.get(path, headers=owner).json()["contributors_count"] == 1
    assert client.post(messages, headers=applicant, json={"body": "Test"}).status_code == 404
    assert client.get(messages, headers=owner).json() == [greeting, reply]


def test_avatar_upload_serve_replace_and_delete(client: TestClient, tmp_path, monkeypatch):
    import backend.routers.auth as auth_router

    monkeypatch.setattr(auth_router, "UPLOADS_DIR", tmp_path)
    # Point the mounted /uploads StaticFiles directory to tmp_path for this test
    for route in app.routes:
        if getattr(route, "path", None) == "/uploads":
            monkeypatch.setattr(route.app, "directory", str(tmp_path))
            monkeypatch.setattr(route.app, "all_directories", [str(tmp_path)])

    token = _register_user(client, "avatar@sdu.edu.kz").json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Reject non-image content
    bad = client.post(
        "/api/auth/me/avatar",
        headers=headers,
        files={"file": ("evil.png", b"not-a-real-png", "image/png")},
    )
    assert bad.status_code == 400

    # Upload valid PNG
    png_bytes = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
    up1 = client.post(
        "/api/auth/me/avatar",
        headers=headers,
        files={"file": ("avatar.png", png_bytes, "image/png")},
    )
    assert up1.status_code == 200
    url1 = up1.json()["avatar_url"]
    assert url1.startswith("/uploads/avatars/user_")
    assert url1.endswith(".png")

    # Served via /uploads static mount
    fetched = client.get(url1)
    assert fetched.status_code == 200
    assert fetched.content == png_bytes

    # Persisted on /api/auth/me
    assert client.get("/api/auth/me", headers=headers).json()["avatar_url"] == url1

    # Replacing avatar deletes the previous file
    webp_bytes = b"RIFF\x20\x00\x00\x00WEBP" + b"\x00" * 20
    up2 = client.post(
        "/api/auth/me/avatar",
        headers=headers,
        files={"file": ("avatar.webp", webp_bytes, "image/webp")},
    )
    assert up2.status_code == 200
    url2 = up2.json()["avatar_url"]
    assert url2 != url1
    assert url2.endswith(".webp")
    assert client.get(url1).status_code == 404
    assert client.get(url2).status_code == 200

    # Delete avatar clears DB field and removes file
    deleted = client.delete("/api/auth/me/avatar", headers=headers)
    assert deleted.status_code == 200
    assert deleted.json()["avatar_url"] == ""
    assert client.get(url2).status_code == 404

