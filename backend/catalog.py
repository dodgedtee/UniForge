"""Centralized catalog for Kazakhstan universities, tech roles, and technologies."""

from __future__ import annotations

KAZAKHSTAN_UNIVERSITIES: tuple[dict, ...] = (
    {
        "name": "SDU",
        "short_name": "SDU",
        "city": "Kaskelen",
        "domains": ("sdu.edu.kz",),
        "theme": {"primary": "#1d3b8b", "primary_hover": "#162d6b", "accent": "#d97706", "tint_light": "#eff4ff", "tint_dark": "#15203b"},
    },
    {
        "name": "KBTU",
        "short_name": "KBTU",
        "city": "Almaty",
        "domains": ("kbtu.kz", "kbtu.edu.kz"),
        "theme": {"primary": "#0f3d6e", "primary_hover": "#0a2c50", "accent": "#c59b27", "tint_light": "#eef5fc", "tint_dark": "#122338"},
    },
    {
        "name": "Nazarbayev University",
        "short_name": "NU",
        "city": "Astana",
        "domains": ("nu.edu.kz",),
        "theme": {"primary": "#1f2937", "primary_hover": "#111827", "accent": "#d99b26", "tint_light": "#f7f5ee", "tint_dark": "#1c222d"},
    },
    {
        "name": "AITU",
        "short_name": "AITU",
        "city": "Astana",
        "domains": ("astanait.edu.kz", "aitu.edu.kz"),
        "theme": {"primary": "#0284c7", "primary_hover": "#0369a1", "accent": "#10b981", "tint_light": "#edf8ff", "tint_dark": "#0f2436"},
    },
    {
        "name": "KazNU (Al-Farabi)",
        "short_name": "KazNU",
        "city": "Almaty",
        "domains": ("kaznu.kz", "kaznu.edu.kz"),
        "theme": {"primary": "#005a9c", "primary_hover": "#004476", "accent": "#eab308", "tint_light": "#eef6fc", "tint_dark": "#102236"},
    },
    {
        "name": "Satbayev University",
        "short_name": "Satbayev",
        "city": "Almaty",
        "domains": ("satbayev.university", "satbayev.kz", "ntu.kz"),
        "theme": {"primary": "#0f4c81", "primary_hover": "#0b3962", "accent": "#e05a2b", "tint_light": "#eff6fc", "tint_dark": "#132438"},
    },
    {
        "name": "ENU (L.N. Gumilyov)",
        "short_name": "ENU",
        "city": "Astana",
        "domains": ("enu.kz", "enu.edu.kz"),
        "theme": {"primary": "#1b4d89", "primary_hover": "#133966", "accent": "#ca8a04", "tint_light": "#eff5fc", "tint_dark": "#142236"},
    },
    {
        "name": "IITU",
        "short_name": "IITU",
        "city": "Almaty",
        "domains": ("iitu.edu.kz", "iitu.kz"),
        "theme": {"primary": "#be123c", "primary_hover": "#9f1239", "accent": "#1e3a8a", "tint_light": "#fff1f4", "tint_dark": "#2d141d"},
    },
    {
        "name": "Narxoz University",
        "short_name": "Narxoz",
        "city": "Almaty",
        "domains": ("narxoz.kz", "narxoz.edu.kz"),
        "theme": {"primary": "#b91c1c", "primary_hover": "#991b1b", "accent": "#334155", "tint_light": "#fef2f2", "tint_dark": "#2c1518"},
    },
    {
        "name": "KIMEP University",
        "short_name": "KIMEP",
        "city": "Almaty",
        "domains": ("kimep.kz", "kimep.edu.kz"),
        "theme": {"primary": "#0c4a6e", "primary_hover": "#083344", "accent": "#0284c7", "tint_light": "#f0f9ff", "tint_dark": "#102330"},
    },
    {
        "name": "AlmaU",
        "short_name": "AlmaU",
        "city": "Almaty",
        "domains": ("almau.edu.kz",),
        "theme": {"primary": "#6d28d9", "primary_hover": "#5b21b6", "accent": "#f59e0b", "tint_light": "#f5f3ff", "tint_dark": "#211638"},
    },
    {
        "name": "KazATU (S. Seifullin)",
        "short_name": "KazATU",
        "city": "Astana",
        "domains": ("kazatu.edu.kz", "kazatu.kz"),
        "theme": {"primary": "#15803d", "primary_hover": "#166534", "accent": "#ca8a04", "tint_light": "#f0fdf4", "tint_dark": "#12261c"},
    },
    {
        "name": "Maqsut Narikbayev University (MNU)",
        "short_name": "MNU",
        "city": "Astana",
        "domains": ("mnu.kz", "kazguu.kz", "mnu.edu.kz"),
        "theme": {"primary": "#1e3a5f", "primary_hover": "#142944", "accent": "#b45309", "tint_light": "#f1f5f9", "tint_dark": "#16202c"},
    },
    {
        "name": "Turan University",
        "short_name": "Turan",
        "city": "Almaty",
        "domains": ("turan-edu.kz", "turan.edu.kz"),
        "theme": {"primary": "#1d4ed8", "primary_hover": "#1e40af", "accent": "#0ea5e9", "tint_light": "#eff6ff", "tint_dark": "#15213d"},
    },
    {
        "name": "Turan-Astana University",
        "short_name": "TAU",
        "city": "Astana",
        "domains": ("tau-edu.kz",),
        "theme": {"primary": "#2563eb", "primary_hover": "#1d4ed8", "accent": "#f59e0b", "tint_light": "#eff6ff", "tint_dark": "#15213b"},
    },
    {
        "name": "AUES (Energo University)",
        "short_name": "AUES",
        "city": "Almaty",
        "domains": ("aues.kz", "aues.edu.kz"),
        "theme": {"primary": "#0369a1", "primary_hover": "#075985", "accent": "#f97316", "tint_light": "#f0f9ff", "tint_dark": "#112433"},
    },
    {
        "name": "ALT University (KazATK)",
        "short_name": "ALT",
        "city": "Almaty",
        "domains": ("alt.edu.kz", "kazatk.kz"),
        "theme": {"primary": "#0f766e", "primary_hover": "#115e59", "accent": "#eab308", "tint_light": "#f0fdfa", "tint_dark": "#102726"},
    },
    {
        "name": "KazNPU (Abai University)",
        "short_name": "Abai",
        "city": "Almaty",
        "domains": ("abaiuniversity.edu.kz", "kaznpu.kz"),
        "theme": {"primary": "#1e40af", "primary_hover": "#1e3a8a", "accent": "#0284c7", "tint_light": "#eff6ff", "tint_dark": "#141f38"},
    },
    {
        "name": "KazUIR&WL (Ablai Khan)",
        "short_name": "Ablai Khan",
        "city": "Almaty",
        "domains": ("ablaikhan.kz",),
        "theme": {"primary": "#4338ca", "primary_hover": "#3730a3", "accent": "#d97706", "tint_light": "#eef2ff", "tint_dark": "#1a1a38"},
    },
    {
        "name": "KazGASA",
        "short_name": "KazGASA",
        "city": "Almaty",
        "domains": ("kazgasa.kz",),
        "theme": {"primary": "#9a3412", "primary_hover": "#7c2d12", "accent": "#0f766e", "tint_light": "#fff7ed", "tint_dark": "#291812"},
    },
    {
        "name": "KazNARU",
        "short_name": "KazNARU",
        "city": "Almaty",
        "domains": ("kaznaru.edu.kz", "kaznau.kz"),
        "theme": {"primary": "#166534", "primary_hover": "#14532d", "accent": "#eab308", "tint_light": "#f0fdf4", "tint_dark": "#122519"},
    },
    {
        "name": "Asfendiyarov KazNMU",
        "short_name": "KazNMU",
        "city": "Almaty",
        "domains": ("kaznmu.edu.kz", "kaznmu.kz"),
        "theme": {"primary": "#0f766e", "primary_hover": "#0d5c56", "accent": "#dc2626", "tint_light": "#f0fdfa", "tint_dark": "#102725"},
    },
    {
        "name": "Astana Medical University",
        "short_name": "AMU",
        "city": "Astana",
        "domains": ("amu.edu.kz", "mua.kz"),
        "theme": {"primary": "#0e7490", "primary_hover": "#155e75", "accent": "#e11d48", "tint_light": "#ecfeff", "tint_dark": "#10252c"},
    },
    {
        "name": "Karaganda Medical University",
        "short_name": "KMU",
        "city": "Karaganda",
        "domains": ("qmu.edu.kz", "kgmu.kz"),
        "theme": {"primary": "#0d9488", "primary_hover": "#0f766e", "accent": "#2563eb", "tint_light": "#f0fdfa", "tint_dark": "#102826"},
    },
    {
        "name": "Karaganda Buketov University",
        "short_name": "Buketov",
        "city": "Karaganda",
        "domains": ("buketov.edu.kz", "ksu.kz"),
        "theme": {"primary": "#1e3a8a", "primary_hover": "#172554", "accent": "#d97706", "tint_light": "#eff6ff", "tint_dark": "#131e36"},
    },
    {
        "name": "Karaganda Technical University (Abylkas Saginov)",
        "short_name": "KarTU",
        "city": "Karaganda",
        "domains": ("kstu.kz",),
        "theme": {"primary": "#1e40af", "primary_hover": "#1e3a8a", "accent": "#ea580c", "tint_light": "#eff6ff", "tint_dark": "#142038"},
    },
    {
        "name": "UIB (University of International Business)",
        "short_name": "UIB",
        "city": "Almaty",
        "domains": ("uib.kz", "uib.edu.kz"),
        "theme": {"primary": "#7c2d12", "primary_hover": "#5c200d", "accent": "#0284c7", "tint_light": "#fff7ed", "tint_dark": "#271611"},
    },
    {
        "name": "Caspian University",
        "short_name": "Caspian",
        "city": "Almaty",
        "domains": ("cu.edu.kz",),
        "theme": {"primary": "#0e7490", "primary_hover": "#155e75", "accent": "#f59e0b", "tint_light": "#ecfeff", "tint_dark": "#10242c"},
    },
    {
        "name": "Eurasian Technological University (ETU)",
        "short_name": "ETU",
        "city": "Almaty",
        "domains": ("etu.edu.kz",),
        "theme": {"primary": "#1d4ed8", "primary_hover": "#1e40af", "accent": "#10b981", "tint_light": "#eff6ff", "tint_dark": "#142038"},
    },
    {
        "name": "Kazakh-German University (DKU)",
        "short_name": "DKU",
        "city": "Almaty",
        "domains": ("dku.kz",),
        "theme": {"primary": "#1e293b", "primary_hover": "#0f172a", "accent": "#dc2626", "tint_light": "#f8fafc", "tint_dark": "#19202b"},
    },
    {
        "name": "DMUK (De Montfort Kazakhstan)",
        "short_name": "DMUK",
        "city": "Almaty",
        "domains": ("dmuk.edu.kz",),
        "theme": {"primary": "#991b1b", "primary_hover": "#7f1d1d", "accent": "#1e293b", "tint_light": "#fef2f2", "tint_dark": "#291416"},
    },
    {
        "name": "Coventry University Kazakhstan",
        "short_name": "Coventry KZ",
        "city": "Astana",
        "domains": ("coventry.edu.kz",),
        "theme": {"primary": "#005596", "primary_hover": "#003f70", "accent": "#0ea5e9", "tint_light": "#eff6ff", "tint_dark": "#102336"},
    },
    {
        "name": "Cardiff University Kazakhstan",
        "short_name": "Cardiff KZ",
        "city": "Astana",
        "domains": ("cardiff.edu.kz",),
        "theme": {"primary": "#b91c1c", "primary_hover": "#991b1b", "accent": "#0f172a", "tint_light": "#fef2f2", "tint_dark": "#2a1417"},
    },
    {
        "name": "Auezov University (SKU)",
        "short_name": "Auezov",
        "city": "Shymkent",
        "domains": ("auezov.edu.kz",),
        "theme": {"primary": "#047857", "primary_hover": "#065f46", "accent": "#d97706", "tint_light": "#ecfdf5", "tint_dark": "#102720"},
    },
    {
        "name": "South Kazakhstan Pedagogical University",
        "short_name": "OKMPU",
        "city": "Shymkent",
        "domains": ("okmpu.kz",),
        "theme": {"primary": "#1d4ed8", "primary_hover": "#1e40af", "accent": "#16a34a", "tint_light": "#eff6ff", "tint_dark": "#142038"},
    },
    {
        "name": "Akhmet Yassawi University (IKTU)",
        "short_name": "IKTU",
        "city": "Turkestan",
        "domains": ("ayu.edu.kz",),
        "theme": {"primary": "#0e7490", "primary_hover": "#155e75", "accent": "#d97706", "tint_light": "#ecfeff", "tint_dark": "#10262c"},
    },
    {
        "name": "Toraighyrov University",
        "short_name": "ToU",
        "city": "Pavlodar",
        "domains": ("tou.edu.kz", "psu.kz"),
        "theme": {"primary": "#0369a1", "primary_hover": "#075985", "accent": "#10b981", "tint_light": "#f0f9ff", "tint_dark": "#112433"},
    },
    {
        "name": "Shakarim University",
        "short_name": "Shakarim",
        "city": "Semey",
        "domains": ("shakarim.edu.kz", "shakarim.kz"),
        "theme": {"primary": "#1e3a8a", "primary_hover": "#172554", "accent": "#ca8a04", "tint_light": "#eff6ff", "tint_dark": "#141f36"},
    },
    {
        "name": "Dulaty University (TarRU)",
        "short_name": "Dulaty",
        "city": "Taraz",
        "domains": ("dulaty.kz", "tarsu.kz"),
        "theme": {"primary": "#047857", "primary_hover": "#065f46", "accent": "#0284c7", "tint_light": "#ecfdf5", "tint_dark": "#10261f"},
    },
    {
        "name": "Zhubanov University (ARSU)",
        "short_name": "ARSU",
        "city": "Aktobe",
        "domains": ("zhubanov.edu.kz", "arsu.kz"),
        "theme": {"primary": "#1d4ed8", "primary_hover": "#1e40af", "accent": "#eab308", "tint_light": "#eff6ff", "tint_dark": "#142038"},
    },
    {
        "name": "Yessenov University",
        "short_name": "Yessenov",
        "city": "Aktau",
        "domains": ("yu.edu.kz",),
        "theme": {"primary": "#0284c7", "primary_hover": "#0369a1", "accent": "#0d9488", "tint_light": "#f0f9ff", "tint_dark": "#102433"},
    },
    {
        "name": "Serikbayev University (EKTU)",
        "short_name": "EKTU",
        "city": "Oskemen",
        "domains": ("ektu.kz",),
        "theme": {"primary": "#0f4c81", "primary_hover": "#0b3962", "accent": "#f59e0b", "tint_light": "#eff6fc", "tint_dark": "#132336"},
    },
    {
        "name": "Amanzholov University (EKU)",
        "short_name": "EKU",
        "city": "Oskemen",
        "domains": ("vku.edu.kz", "vkgu.kz"),
        "theme": {"primary": "#1e40af", "primary_hover": "#1e3a8a", "accent": "#10b981", "tint_light": "#eff6ff", "tint_dark": "#141f38"},
    },
    {
        "name": "Kozybayev University",
        "short_name": "NKU",
        "city": "Petropavl",
        "domains": ("ku.edu.kz", "nkzu.kz"),
        "theme": {"primary": "#166534", "primary_hover": "#14532d", "accent": "#0284c7", "tint_light": "#f0fdf4", "tint_dark": "#122519"},
    },
    {
        "name": "Baitursynov University (KRU)",
        "short_name": "KRU",
        "city": "Kostanay",
        "domains": ("ksu.edu.kz",),
        "theme": {"primary": "#1e3a8a", "primary_hover": "#172554", "accent": "#ea580c", "tint_light": "#eff6ff", "tint_dark": "#131e36"},
    },
    {
        "name": "Dosmukhamedov University (AtSU)",
        "short_name": "AtSU",
        "city": "Atyrau",
        "domains": ("asu.edu.kz",),
        "theme": {"primary": "#0369a1", "primary_hover": "#075985", "accent": "#d97706", "tint_light": "#f0f9ff", "tint_dark": "#112433"},
    },
    {
        "name": "Utemisov University (WKU)",
        "short_name": "WKU",
        "city": "Oral",
        "domains": ("wku.edu.kz", "wksu.kz"),
        "theme": {"primary": "#15803d", "primary_hover": "#166534", "accent": "#0284c7", "tint_light": "#f0fdf4", "tint_dark": "#12261c"},
    },
    {
        "name": "Korkyt Ata University",
        "short_name": "Korkyt Ata",
        "city": "Kyzylorda",
        "domains": ("korkyt.edu.kz", "korkyt.kz"),
        "theme": {"primary": "#0f766e", "primary_hover": "#115e59", "accent": "#d97706", "tint_light": "#f0fdfa", "tint_dark": "#102726"},
    },
    {
        "name": "Ualikhanov University (Kokshetau)",
        "short_name": "Kokshetau",
        "city": "Kokshetau",
        "domains": ("shokan.edu.kz",),
        "theme": {"primary": "#1e40af", "primary_hover": "#1e3a8a", "accent": "#0ea5e9", "tint_light": "#eff6ff", "tint_dark": "#141f38"},
    },
    {
        "name": "Kazakh-American Free University (KAFU)",
        "short_name": "KAFU",
        "city": "Oskemen",
        "domains": ("kafu.edu.kz",),
        "theme": {"primary": "#1d4ed8", "primary_hover": "#1e40af", "accent": "#dc2626", "tint_light": "#eff6ff", "tint_dark": "#141f38"},
    },
)

ALLOWED_UNIVERSITIES: tuple[str, ...] = tuple(u["name"] for u in KAZAKHSTAN_UNIVERSITIES)

UNIVERSITY_THEME_MAP: dict[str, dict] = {
    u["name"]: {
        "short_name": u["short_name"],
        "city": u["city"],
        "domains": list(u["domains"]),
        **u["theme"],
    }
    for u in KAZAKHSTAN_UNIVERSITIES
}

KZ_ACADEMIC_DOMAIN_SUFFIXES: tuple[str, ...] = (".edu.kz", ".ac.kz")

KZ_KNOWN_UNI_DOMAINS: frozenset[str] = frozenset(
    domain.lower()
    for u in KAZAKHSTAN_UNIVERSITIES
    for domain in u["domains"]
) | frozenset(
    {
        "kaznu.kz",
        "kbtu.kz",
        "enu.kz",
        "satbayev.university",
        "satbayev.kz",
        "iitu.kz",
        "narxoz.kz",
        "kimep.kz",
        "kazatu.kz",
        "mnu.kz",
        "kazguu.kz",
        "aues.kz",
        "kazatk.kz",
        "kaznpu.kz",
        "ablaikhan.kz",
        "kazgasa.kz",
        "kaznau.kz",
        "kaznmu.kz",
        "mua.kz",
        "kgmu.kz",
        "ksu.kz",
        "kstu.kz",
        "uib.kz",
        "dku.kz",
        "okmpu.kz",
        "psu.kz",
        "shakarim.kz",
        "dulaty.kz",
        "tarsu.kz",
        "arsu.kz",
        "ektu.kz",
        "vkgu.kz",
        "nkzu.kz",
        "wksu.kz",
        "korkyt.kz",
        "riu.kz",
    }
)


def is_valid_kz_university_email(email: str) -> bool:
    """Accept student emails from any Kazakhstan university (.edu.kz, .ac.kz, or known KZ domains)."""
    cleaned = email.strip().lower()
    if "@" not in cleaned:
        return False
    domain = cleaned.rsplit("@", 1)[1]
    if not domain or "." not in domain:
        return False
    if any(domain.endswith(suffix) for suffix in KZ_ACADEMIC_DOMAIN_SUFFIXES):
        return True
    return any(domain == known or domain.endswith(f".{known}") for known in KZ_KNOWN_UNI_DOMAINS)


ALLOWED_ROLES: tuple[str, ...] = (
    "Frontend",
    "Backend",
    "Fullstack",
    "AI / ML",
    "Data Science",
    "Data Engineering",
    "DevOps / SRE",
    "Cloud Architect",
    "Mobile",
    "UI/UX",
    "Product Design",
    "Product Manager",
    "Project Manager",
    "Business Analyst",
    "Security",
    "QA",
    "Blockchain / Web3",
    "Game Dev",
    "Embedded / IoT",
    "Robotics",
    "AR / VR",
    "Algorithms",
    "Competitive Programming",
    "Systems Programming",
    "Tech Writer",
    "Pitch / Marketing",
)

TECH_STACK_CATEGORIES: dict[str, tuple[str, ...]] = {
    "Languages": (
        "Python",
        "TypeScript",
        "JavaScript",
        "Java",
        "Go",
        "C++",
        "C",
        "C#",
        "Rust",
        "Kotlin",
        "Swift",
        "Dart",
        "PHP",
        "Ruby",
        "SQL",
    ),
    "Frontend & Mobile": (
        "React",
        "Next.js",
        "Vue.js",
        "Nuxt.js",
        "Angular",
        "Svelte",
        "Tailwind CSS",
        "HTML/CSS",
        "Flutter",
        "React Native",
    ),
    "Backend & APIs": (
        "FastAPI",
        "Django",
        "Flask",
        "Node.js",
        "Express.js",
        "NestJS",
        "Spring Boot",
        ".NET",
        "Laravel",
        "GraphQL",
        "gRPC",
    ),
    "AI & Data": (
        "LangGraph",
        "LangChain",
        "PyTorch",
        "TensorFlow",
        "scikit-learn",
        "Hugging Face",
        "OpenCV",
        "Pandas",
    ),
    "Databases": (
        "PostgreSQL",
        "MySQL",
        "MongoDB",
        "Redis",
        "SQLite",
    ),
    "Cloud & DevOps": (
        "Docker",
        "Kubernetes",
        "AWS",
        "GCP",
        "Linux",
        "GitHub Actions",
        "Terraform",
    ),
    "Web3 & Game/3D": (
        "Solidity",
        "Unity",
        "Three.js",
    ),
}

ALLOWED_TECH_STACK: tuple[str, ...] = tuple(
    tech
    for items in TECH_STACK_CATEGORIES.values()
    for tech in items
)

TECH_CATEGORY_BY_NAME: dict[str, str] = {
    tech: category
    for category, items in TECH_STACK_CATEGORIES.items()
    for tech in items
}
