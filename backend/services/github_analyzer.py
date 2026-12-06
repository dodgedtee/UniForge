"""Inspect public GitHub repositories and map languages, topics, and manifests onto ALLOWED_TECH_STACK."""

from __future__ import annotations

import json
import os
import re
from urllib.parse import urlparse

import httpx

from backend.config import ALLOWED_TECH_STACK

LANGUAGE_MAP: dict[str, str] = {
    "Python": "Python",
    "TypeScript": "TypeScript",
    "JavaScript": "JavaScript",
    "Java": "Java",
    "Go": "Go",
    "C++": "C++",
    "C": "C",
    "C#": "C#",
    "Rust": "Rust",
    "Kotlin": "Kotlin",
    "Swift": "Swift",
    "Dart": "Dart",
    "PHP": "PHP",
    "Ruby": "Ruby",
    "SQL": "SQL",
    "PLpgSQL": "PostgreSQL",
    "HTML": "HTML/CSS",
    "CSS": "HTML/CSS",
    "SCSS": "HTML/CSS",
    "Svelte": "Svelte",
    "Vue": "Vue.js",
    "Solidity": "Solidity",
    "HCL": "Terraform",
    "Dockerfile": "Docker",
    "Shell": "Linux",
}

TOPIC_MAP: dict[str, str] = {
    "python": "Python",
    "typescript": "TypeScript",
    "javascript": "JavaScript",
    "java": "Java",
    "golang": "Go",
    "go": "Go",
    "cpp": "C++",
    "rust": "Rust",
    "kotlin": "Kotlin",
    "swift": "Swift",
    "dart": "Dart",
    "flutter": "Flutter",
    "react": "React",
    "reactjs": "React",
    "nextjs": "Next.js",
    "next-js": "Next.js",
    "vue": "Vue.js",
    "vuejs": "Vue.js",
    "nuxt": "Nuxt.js",
    "angular": "Angular",
    "svelte": "Svelte",
    "tailwindcss": "Tailwind CSS",
    "tailwind": "Tailwind CSS",
    "fastapi": "FastAPI",
    "django": "Django",
    "flask": "Flask",
    "nodejs": "Node.js",
    "node-js": "Node.js",
    "express": "Express.js",
    "nestjs": "NestJS",
    "spring-boot": "Spring Boot",
    "laravel": "Laravel",
    "react-native": "React Native",
    "langgraph": "LangGraph",
    "langchain": "LangChain",
    "pytorch": "PyTorch",
    "tensorflow": "TensorFlow",
    "scikit-learn": "scikit-learn",
    "huggingface": "Hugging Face",
    "opencv": "OpenCV",
    "pandas": "Pandas",
    "postgresql": "PostgreSQL",
    "postgres": "PostgreSQL",
    "mysql": "MySQL",
    "mongodb": "MongoDB",
    "redis": "Redis",
    "sqlite": "SQLite",
    "graphql": "GraphQL",
    "grpc": "gRPC",
    "docker": "Docker",
    "kubernetes": "Kubernetes",
    "k8s": "Kubernetes",
    "aws": "AWS",
    "gcp": "GCP",
    "linux": "Linux",
    "github-actions": "GitHub Actions",
    "terraform": "Terraform",
    "solidity": "Solidity",
    "unity": "Unity",
    "threejs": "Three.js",
}

PYTHON_DEP_PATTERNS: tuple[tuple[str, str], ...] = (
    (r"\bfastapi\b", "FastAPI"),
    (r"\bdjango\b", "Django"),
    (r"\bflask\b", "Flask"),
    (r"\blanggraph\b", "LangGraph"),
    (r"\blangchain\b", "LangChain"),
    (r"\b(torch|pytorch)\b", "PyTorch"),
    (r"\btensorflow\b", "TensorFlow"),
    (r"\b(scikit-learn|sklearn)\b", "scikit-learn"),
    (r"\b(transformers|huggingface-hub)\b", "Hugging Face"),
    (r"\b(opencv-python|cv2)\b", "OpenCV"),
    (r"\bpandas\b", "Pandas"),
    (r"\b(psycopg|psycopg2|asyncpg|sqlalchemy)\b", "SQL"),
    (r"\b(psycopg|psycopg2|asyncpg)\b", "PostgreSQL"),
    (r"\b(pymysql|mysql-connector|mysqlclient)\b", "MySQL"),
    (r"\b(pymongo|motor)\b", "MongoDB"),
    (r"\bredis\b", "Redis"),
    (r"\b(strawberry-graphql|graphene|ariadne)\b", "GraphQL"),
    (r"\bgrpcio\b", "gRPC"),
    (r"\bboto3\b", "AWS"),
    (r"\bgoogle-cloud-", "GCP"),
)

NODE_DEP_MAP: tuple[tuple[str, str], ...] = (
    ("next", "Next.js"),
    ("react-native", "React Native"),
    ("react", "React"),
    ("nuxt", "Nuxt.js"),
    ("vue", "Vue.js"),
    ("@angular/core", "Angular"),
    ("svelte", "Svelte"),
    ("tailwindcss", "Tailwind CSS"),
    ("express", "Express.js"),
    ("@nestjs/core", "NestJS"),
    ("three", "Three.js"),
    ("pg", "PostgreSQL"),
    ("postgres", "PostgreSQL"),
    ("mysql2", "MySQL"),
    ("mysql", "MySQL"),
    ("mongoose", "MongoDB"),
    ("mongodb", "MongoDB"),
    ("redis", "Redis"),
    ("ioredis", "Redis"),
    ("sqlite3", "SQLite"),
    ("better-sqlite3", "SQLite"),
    ("graphql", "GraphQL"),
    ("@apollo/client", "GraphQL"),
    ("@grpc/grpc-js", "gRPC"),
    ("typescript", "TypeScript"),
)

MANIFEST_NAMES: frozenset[str] = frozenset(
    {
        "package.json",
        "requirements.txt",
        "pyproject.toml",
        "go.mod",
        "cargo.toml",
        "pubspec.yaml",
        "pom.xml",
        "build.gradle",
        "build.gradle.kts",
        "composer.json",
        "gemfile",
    }
)

MONOREPO_SUBDIRS: frozenset[str] = frozenset(
    {"backend", "frontend", "server", "client", "app", "api", "web", "src", "mobile"}
)


def parse_github_repo(url: str) -> tuple[str, str] | None:
    """Extract (owner, repo) from an HTTPS GitHub URL."""
    cleaned = (url or "").strip()
    if not cleaned:
        return None
    try:
        parsed = urlparse(cleaned)
    except ValueError:
        return None
    if parsed.scheme != "https" or parsed.netloc.lower() not in {"github.com", "www.github.com"}:
        return None
    parts = [p for p in parsed.path.split("/") if p]
    if len(parts) < 2:
        return None
    owner = parts[0]
    repo = parts[1].removesuffix(".git")
    if not owner or not repo or not re.fullmatch(r"[A-Za-z0-9._-]+", owner) or not re.fullmatch(r"[A-Za-z0-9._-]+", repo):
        return None
    return owner, repo


def _add_tech(found: list[str], name: str) -> None:
    if name in ALLOWED_TECH_STACK and name not in found:
        found.append(name)


def _scan_package_json(found: list[str], text: str) -> None:
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        return
    if not isinstance(data, dict):
        return
    deps = {}
    for key in ("dependencies", "devDependencies", "peerDependencies"):
        section = data.get(key)
        if isinstance(section, dict):
            deps.update(section)
    if deps:
        _add_tech(found, "Node.js")
    for pkg, tech_name in NODE_DEP_MAP:
        if pkg in deps:
            _add_tech(found, tech_name)


def _scan_text_manifest(found: list[str], filename: str, text: str) -> None:
    lower = text.lower()
    if filename in {"requirements.txt", "pyproject.toml"}:
        _add_tech(found, "Python")
        for pattern, tech_name in PYTHON_DEP_PATTERNS:
            if re.search(pattern, lower):
                _add_tech(found, tech_name)
    elif filename == "go.mod":
        _add_tech(found, "Go")
        if "google.golang.org/grpc" in lower:
            _add_tech(found, "gRPC")
    elif filename == "cargo.toml":
        _add_tech(found, "Rust")
    elif filename == "pubspec.yaml":
        _add_tech(found, "Dart")
        if "flutter" in lower:
            _add_tech(found, "Flutter")
    elif filename in {"pom.xml", "build.gradle", "build.gradle.kts"}:
        _add_tech(found, "Java")
        if "spring-boot" in lower:
            _add_tech(found, "Spring Boot")
        if "kotlin" in lower:
            _add_tech(found, "Kotlin")
    elif filename == "composer.json":
        _add_tech(found, "PHP")
        if "laravel" in lower:
            _add_tech(found, "Laravel")
    elif filename == "gemfile":
        _add_tech(found, "Ruby")


def _collect_dir_entries(entries: list, found: list[str], manifest_urls: list[tuple[str, str]]) -> list[str]:
    subdirs: list[str] = []
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        name = str(entry.get("name", ""))
        lower_name = name.lower()
        entry_type = str(entry.get("type", "")).lower()
        if "dockerfile" in lower_name or lower_name in {"docker-compose.yml", "docker-compose.yaml", "compose.yml", "compose.yaml"}:
            _add_tech(found, "Docker")
        elif lower_name == ".github":
            _add_tech(found, "GitHub Actions")
        elif lower_name.endswith(".tf"):
            _add_tech(found, "Terraform")
        elif lower_name.endswith(".sln") or lower_name.endswith(".csproj"):
            _add_tech(found, ".NET")
        elif lower_name in MANIFEST_NAMES and entry.get("download_url"):
            manifest_urls.append((lower_name, str(entry["download_url"])))
        elif entry_type == "dir" and lower_name in MONOREPO_SUBDIRS:
            subdirs.append(name)
    return subdirs


def extract_tech_from_github(github_url: str) -> tuple[list[str], str]:
    """Return (detected_tech_list, status_message) for a public GitHub repo."""
    parsed = parse_github_repo(github_url)
    if not parsed:
        return [], "Enter a valid HTTPS GitHub repository URL (https://github.com/owner/repo)."

    owner, repo = parsed
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "UniForge-TechExtractor/1.0",
    }
    token = os.getenv("GITHUB_TOKEN", "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"

    found: list[str] = []
    try:
        with httpx.Client(timeout=10.0, headers=headers, follow_redirects=True) as client:
            repo_resp = client.get(f"https://api.github.com/repos/{owner}/{repo}")
            if repo_resp.status_code == 404:
                return [], "GitHub repository not found or is private."
            if repo_resp.status_code == 403:
                return [], "GitHub API rate limit reached; select technologies manually."
            if repo_resp.is_success and isinstance(repo_resp.json(), dict):
                repo_data = repo_resp.json()
                primary_lang = repo_data.get("language")
                if isinstance(primary_lang, str) and primary_lang in LANGUAGE_MAP:
                    _add_tech(found, LANGUAGE_MAP[primary_lang])
                for topic in repo_data.get("topics") or []:
                    mapped = TOPIC_MAP.get(str(topic).strip().lower())
                    if mapped:
                        _add_tech(found, mapped)

            lang_resp = client.get(f"https://api.github.com/repos/{owner}/{repo}/languages")
            if lang_resp.status_code == 403:
                if not found:
                    return [], "GitHub API rate limit reached; select technologies manually."
            elif lang_resp.is_success and isinstance(lang_resp.json(), dict):
                for lang in lang_resp.json():
                    mapped = LANGUAGE_MAP.get(lang)
                    if mapped:
                        _add_tech(found, mapped)

            contents_resp = client.get(f"https://api.github.com/repos/{owner}/{repo}/contents")
            if contents_resp.is_success and isinstance(contents_resp.json(), list):
                manifest_urls: list[tuple[str, str]] = []
                subdirs = _collect_dir_entries(contents_resp.json(), found, manifest_urls)

                for subdir in subdirs[:4]:
                    sub_resp = client.get(f"https://api.github.com/repos/{owner}/{repo}/contents/{subdir}")
                    if sub_resp.is_success and isinstance(sub_resp.json(), list):
                        _collect_dir_entries(sub_resp.json(), found, manifest_urls)

                for filename, dl_url in manifest_urls[:8]:
                    raw = client.get(dl_url)
                    if not raw.is_success:
                        continue
                    text = raw.text[:65536]
                    if filename == "package.json":
                        _scan_package_json(found, text)
                    else:
                        _scan_text_manifest(found, filename, text)
    except (httpx.HTTPError, ValueError):
        if found:
            return found, f"Detected {len(found)} technologies from {owner}/{repo}."
        return [], "Could not reach GitHub right now; you can still select technologies manually."

    if not found:
        return [], "No matching technologies detected automatically; please select manually."
    return found, f"Detected {len(found)} technologies from {owner}/{repo}."
