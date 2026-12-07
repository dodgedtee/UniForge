/**
 * UniForge - Shared Catalog Data & Storage Helpers
 * Used by both explore.html and project.html so listings and requests stay in sync.
 */

(() => {
const DEFAULT_LISTINGS = [
  {
    id: 1,
    type: "project",
    title: "NarrAI - Multi-Agent Storyteller",
    desc: "Experimental platform where multiple LLM agents collaborate to write interactive, branching storylines in real-time with user steering.",
    overview:
      "NarrAI explores how specialized AI agents (Worldbuilder, Character Lead, and Plot Critic) can coordinate via stateful graphs to generate coherent, interactive fiction. Students working on this project gain hands-on experience with multi-agent orchestration, streaming WebSocket UIs, and prompt evaluation.",
    roles: [],
    tech: ["Python", "LangGraph", "React", "FastAPI"],
    uni: "SDU",
    leader: "Alikhan Saparov",
    contributorsCount: 12,
    createdText: "2 hours ago",
    createdDays: 0.1,
    likes: 42
  },
  {
    id: 2,
    type: "hackathon",
    title: "Almaty Student Incubation Hackathon",
    desc: "48-hour flagship hackathon building scalable civic-tech and AI startups. Multiple university student teams currently recruiting backend & ML builders.",
    overview:
      "A 48-hour inter-university build sprint focused on launching real civic-tech, FinTech, and campus utility MVPs. Participating teams pitch to industry mentors and alumni founders at the end of the weekend.",
    roles: ["Backend", "AI / ML", "UI/UX"],
    tech: ["Python", "FastAPI", "PostgreSQL", "Docker"],
    uni: "KBTU",
    leader: "KBTU Tech Hub",
    teamCurrent: 2,
    teamMax: 4,
    createdText: "5 hours ago",
    createdDays: 0.2,
    likes: 68
  },
  {
    id: 3,
    type: "project",
    title: "FinTrack Student Club API",
    desc: "High-performance financial tracking and transparent budget ledger API designed for university student clubs and event treasurers.",
    overview:
      "Student organizations often track event budgets across messy spreadsheets. FinTrack provides a clean REST API with role-based approvals, receipt attachments, and automated expense reports tailored for university clubs.",
    roles: [],
    tech: ["Java", "PostgreSQL", "Docker"],
    uni: "KBTU",
    leader: "Dana Bekova",
    contributorsCount: 7,
    createdText: "1 day ago",
    createdDays: 1,
    likes: 29
  },
  {
    id: 4,
    type: "project",
    title: "EcoCampus Insights Mobile",
    desc: "Cross-platform mobile app tracking campus energy usage and incentivizing sustainable student habits through gamified challenges.",
    overview:
      "EcoCampus connects dorms and university departments through friendly sustainability challenges. Students log recycling and energy-saving actions, earn campus badges, and track real-time leaderboard impact.",
    roles: [],
    tech: ["Flutter", "Node.js", "PostgreSQL"],
    uni: "Nazarbayev University",
    leader: "Timur Nurlanov",
    contributorsCount: 14,
    createdText: "1 day ago",
    createdDays: 1.2,
    likes: 51
  },
  {
    id: 5,
    type: "hackathon",
    title: "CAIR Selection AI Competition",
    desc: "Applied NLP and LLM optimization challenge hosted by Center for AI Research. Looking for strong Python & prompt-engineering teammates.",
    overview:
      "An applied AI research competition testing retrieval-augmented generation, structured extraction, and inference latency optimization on real multilingual datasets.",
    roles: ["AI / ML", "Backend"],
    tech: ["Python", "LangGraph", "FastAPI"],
    uni: "Nazarbayev University",
    leader: "Amina Serikova",
    teamCurrent: 3,
    teamMax: 4,
    createdText: "2 days ago",
    createdDays: 2,
    likes: 84
  },
  {
    id: 6,
    type: "project",
    title: "CyberDefense Red-Team Sandbox",
    desc: "Isolated containerized virtual labs for university students to practice network defense, CTF challenges, and penetration testing safely.",
    overview:
      "Designed for university cybersecurity clubs, CyberDefense Sandbox spins up ephemeral Docker network topologies where students can practice offensive/defensive scenarios without risking campus networks.",
    roles: [],
    tech: ["Docker", "Go", "Python"],
    uni: "AITU",
    leader: "Dias Marat",
    contributorsCount: 9,
    createdText: "3 days ago",
    createdDays: 3,
    likes: 37
  },
  {
    id: 7,
    type: "competition",
    title: "ICPC Regional Training Squad",
    desc: "Weekly dynamic programming, graph theory, and Div.1 Codeforces virtual contests preparing a 3-student team for upcoming regionals.",
    overview:
      "A focused 3-person competitive programming squad training together twice a week on 5-hour virtual ICPC problem sets, followed by editorial upsolving sessions.",
    roles: ["Algorithms"],
    tech: ["C++", "Python"],
    uni: "KBTU",
    leader: "Erlan Tolegen",
    teamCurrent: 2,
    teamMax: 3,
    createdText: "4 days ago",
    createdDays: 4,
    likes: 33
  },
  {
    id: 8,
    type: "hackathon",
    title: "FinTech Innovators Jam",
    desc: "Build next-gen micro-investing and student payment tools in 36 hours. Mentorship from senior banking engineers and cash prizes.",
    overview:
      "Focused on practical personal finance tools for university students: bill-splitting, scholarship budgeting, and transparent group trip tracking with instant UX.",
    roles: ["Frontend", "Backend", "UI/UX"],
    tech: ["React", "Node.js", "Go", "PostgreSQL"],
    uni: "KBTU",
    leader: "Jusan & KBTU",
    teamCurrent: 2,
    teamMax: 4,
    createdText: "5 days ago",
    createdDays: 5,
    likes: 47
  },
  {
    id: 9,
    type: "project",
    title: "StudySync Collaborative Notes",
    desc: "Real-time markdown workspace with AI flashcard generation and shared course roadmaps built by SDU sophomore students.",
    overview:
      "StudySync turns lecture notes into structured study guides and spaced-repetition flashcards that classmates can co-edit and review together before midterms.",
    roles: [],
    tech: ["React", "Node.js", "PostgreSQL"],
    uni: "SDU",
    leader: "Madina Karim",
    contributorsCount: 8,
    createdText: "6 days ago",
    createdDays: 6,
    likes: 21
  },
  {
    id: 10,
    type: "competition",
    title: "AITU Algorithmic CodeCup",
    desc: "Inter-university team competitive programming sprint focusing on greedy algorithms, segment trees, and speed problem solving.",
    overview:
      "An inter-university algorithmic competition bringing together student coders to tackle classic data structures, math, and optimization problems under time pressure.",
    roles: ["Algorithms"],
    tech: ["C++", "Java"],
    uni: "AITU",
    leader: "Nursultan Zhan",
    teamCurrent: 2,
    teamMax: 3,
    createdText: "1 week ago",
    createdDays: 7,
    likes: 39
  },
  {
    id: 11,
    type: "project",
    title: "MedScan Diagnostic Assistant",
    desc: "Open-source medical imaging triage assistant built by NU bioengineering and CS students using lightweight vision-language pipelines.",
    overview:
      "MedScan is an educational research tool exploring fast local triage summaries for clinical study datasets, pairing a Python FastAPI inference service with a clean React viewer.",
    roles: [],
    tech: ["Python", "FastAPI", "React"],
    uni: "Nazarbayev University",
    leader: "Arman Kassymov",
    contributorsCount: 11,
    createdText: "1 week ago",
    createdDays: 8,
    likes: 56
  },
  {
    id: 12,
    type: "hackathon",
    title: "Civic & EdTech AI Sprint",
    desc: "36-hour challenge building transparent public-service automation and multilingual Kazakh/Russian document assistants.",
    overview:
      "Students collaborate to solve real administrative and educational bottlenecks with secure document parsing, bilingual search, and clear citation trails.",
    roles: ["Backend", "AI / ML", "Security"],
    tech: ["Python", "Docker", "PostgreSQL"],
    uni: "AITU",
    leader: "AITU Innovation Lab",
    teamCurrent: 3,
    teamMax: 5,
    createdText: "1 week ago",
    createdDays: 9,
    likes: 63
  },
  {
    id: 13,
    type: "project",
    title: "Autonomous Drone Path Simulator",
    desc: "3D multi-agent pathfinding and obstacle avoidance simulator for search-and-rescue student robotics competitions.",
    overview:
      "A simulation testbed for testing A*, RRT*, and multi-drone collision avoidance algorithms before deploying code onto physical student robotics hardware.",
    roles: [],
    tech: ["C++", "Python", "Docker"],
    uni: "KBTU",
    leader: "Ilyas Akhmetov",
    contributorsCount: 10,
    createdText: "2 weeks ago",
    createdDays: 10,
    likes: 44
  },
  {
    id: 14,
    type: "project",
    title: "DormSwap Campus Marketplace",
    desc: "Verified student-only mobile app for buying, selling, and exchanging textbooks, electronics, and dorm essentials on campus.",
    overview:
      "DormSwap replaces chaotic dorm group chats with a clean, student-verified marketplace featuring campus pickup spots, saved searches, and fair peer reviews.",
    roles: [],
    tech: ["Flutter", "Node.js", "PostgreSQL"],
    uni: "SDU",
    leader: "Aigerim Tursyn",
    contributorsCount: 13,
    createdText: "2 weeks ago",
    createdDays: 11,
    likes: 35
  },
  {
    id: 15,
    type: "hackathon",
    title: "AITU Interactive Web & Game Jam",
    desc: "Weekend creative coding jam focused on browser-based multiplayer experiences, WebGL shaders, and collaborative storytelling.",
    overview:
      "A 48-hour creative engineering sprint where programmers and UI/UX designers team up to ship playable browser games and interactive web experiments.",
    roles: ["Frontend", "UI/UX"],
    tech: ["React", "Node.js"],
    uni: "AITU",
    leader: "AITU DevClub",
    teamCurrent: 2,
    teamMax: 4,
    createdText: "2 weeks ago",
    createdDays: 12,
    likes: 49
  },
  {
    id: 16,
    type: "competition",
    title: "NU Open Competitive Programming Cup",
    desc: "5-hour ICPC-format team contest open to university students across Kazakhstan. Recruiting 3rd member proficient in C++ templates.",
    overview:
      "An official-style 5-hour ICPC contest testing algorithmic breadth, debugging discipline, and teamwork across 10–12 challenging problems.",
    roles: ["Algorithms"],
    tech: ["C++", "Java"],
    uni: "Nazarbayev University",
    leader: "Sanzhar Omar",
    teamCurrent: 2,
    teamMax: 3,
    createdText: "2 weeks ago",
    createdDays: 13,
    likes: 41
  },
  {
    id: 17,
    type: "project",
    title: "KubeLite Student Cloud Runner",
    desc: "Lightweight container orchestration dashboard allowing student teams to deploy hackathon backends in one click on university servers.",
    overview:
      "KubeLite simplifies deploying Dockerized student projects with automatic preview URLs, log streaming, and resource quotas tailored for university lab clusters.",
    roles: [],
    tech: ["Go", "Docker", "PostgreSQL"],
    uni: "KBTU",
    leader: "Olzhas Bekturov",
    contributorsCount: 9,
    createdText: "3 weeks ago",
    createdDays: 14,
    likes: 58
  },
  {
    id: 18,
    type: "hackathon",
    title: "SDU EdTech Startup Weekend",
    desc: "Build and pitch a working EdTech MVP in 48 hours with mentorship from alumni founders and venture analysts.",
    overview:
      "An intensive weekend dedicated to reimagining university learning tools — from adaptive exam prep to peer tutoring marketplaces.",
    roles: ["Frontend", "Backend", "Mobile", "UI/UX"],
    tech: ["React", "Flutter", "FastAPI"],
    uni: "SDU",
    leader: "SDU Technopark",
    teamCurrent: 3,
    teamMax: 5,
    createdText: "3 weeks ago",
    createdDays: 15,
    likes: 72
  },
  {
    id: 19,
    type: "project",
    title: "KazNLP Open Benchmark & Corpus",
    desc: "Collaborative open-source tool for cleaning, annotating, and evaluating Kazakh-language instruction datasets for student AI research.",
    overview:
      "KazNLP empowers student researchers to build higher-quality Kazakh NLP models through transparent dataset curation, deduplication, and reproducible evaluation suites.",
    roles: [],
    tech: ["Python", "LangGraph", "PostgreSQL"],
    uni: "Nazarbayev University",
    leader: "Zere Suleimen",
    contributorsCount: 17,
    createdText: "3 weeks ago",
    createdDays: 16,
    likes: 77
  },
  {
    id: 20,
    type: "competition",
    title: "SDU Winter ICPC Qualification Squad",
    desc: "Structured problem-solving bootcamp covering number theory, flows, and bitmasks ahead of winter university qualifiers.",
    overview:
      "Peer-led competitive programming study group preparing SDU students for winter regional qualifiers through structured topic sheets and mock rounds.",
    roles: ["Algorithms"],
    tech: ["C++", "Python"],
    uni: "SDU",
    leader: "Baurzhan Ali",
    teamCurrent: 2,
    teamMax: 3,
    createdText: "1 month ago",
    createdDays: 18,
    likes: 28
  }
];

const TYPE_META = {
  project: { label: "Project", badgeClass: "badge-project", avatarClass: "avatar-project", letter: "P" },
  hackathon: { label: "Hackathon", badgeClass: "badge-hackathon", avatarClass: "avatar-hackathon", letter: "H" },
  competition: { label: "Competition", badgeClass: "badge-competition", avatarClass: "avatar-competition", letter: "C" }
};

const DEFAULT_PROFILES = [
  {
    id: "demo-1",
    demo: true,
    full_name: "Alikhan Saparov",
    university: "SDU",
    role: "AI / ML",
    about: "Building multi-agent LLM orchestration systems, stateful evaluation pipelines, and interactive storytelling tools.",
    skills: ["Python", "LangGraph", "FastAPI", "React", "PostgreSQL"],
    github: "https://github.com/alikhan-saparov",
    linkedin: "https://www.linkedin.com/in/alikhan-saparov",
    telegram: "https://t.me/alikhan_saparov",
    avatar_url: "",
    rating: 94,
    owned_listing_ids: [1],
    joined_listing_ids: [5, 19]
  },
  {
    id: "demo-2",
    demo: true,
    full_name: "Dana Bekova",
    university: "KBTU",
    role: "Backend",
    about: "Backend engineer focused on clean REST APIs, distributed ledgers, and reliable PostgreSQL schemas for student orgs.",
    skills: ["Java", "Spring Boot", "PostgreSQL", "Docker", "Redis"],
    github: "https://github.com/dana-bekova",
    linkedin: "https://www.linkedin.com/in/dana-bekova",
    telegram: "https://t.me/dana_bekova",
    avatar_url: "",
    rating: 88,
    owned_listing_ids: [3],
    joined_listing_ids: [2, 8]
  },
  {
    id: "demo-3",
    demo: true,
    full_name: "Timur Nurlanov",
    university: "Nazarbayev University",
    role: "Mobile",
    about: "Cross-platform mobile developer shipping campus sustainability apps and offline-first student utilities in Flutter.",
    skills: ["Flutter", "Dart", "Node.js", "PostgreSQL", "GitHub Actions"],
    github: "https://github.com/timur-nurlanov",
    linkedin: "https://www.linkedin.com/in/timur-nurlanov",
    telegram: "",
    avatar_url: "",
    rating: 86,
    owned_listing_ids: [4],
    joined_listing_ids: [14, 18]
  },
  {
    id: "demo-4",
    demo: true,
    full_name: "Amina Serikova",
    university: "Nazarbayev University",
    role: "Data Science",
    about: "NLP researcher working on multilingual Kazakh/Russian retrieval pipelines, LLM benchmarking, and structured extraction.",
    skills: ["Python", "PyTorch", "Hugging Face", "LangGraph", "FastAPI"],
    github: "https://github.com/amina-serikova",
    linkedin: "https://www.linkedin.com/in/amina-serikova",
    telegram: "https://t.me/amina_serikova",
    avatar_url: "",
    rating: 96,
    owned_listing_ids: [5],
    joined_listing_ids: [11, 19]
  },
  {
    id: "demo-5",
    demo: true,
    full_name: "Dias Marat",
    university: "AITU",
    role: "Security",
    about: "CTF player and infrastructure builder designing ephemeral Docker labs for defensive security and red-team practice.",
    skills: ["Go", "Docker", "Python", "Linux", "Kubernetes"],
    github: "https://github.com/dias-marat",
    linkedin: "",
    telegram: "https://t.me/dias_marat",
    avatar_url: "",
    rating: 91,
    owned_listing_ids: [6],
    joined_listing_ids: [12, 17]
  },
  {
    id: "demo-6",
    demo: true,
    full_name: "Erlan Tolegen",
    university: "KBTU",
    role: "Algorithms",
    about: "ICPC regionalist mentoring university squads in graph theory, dynamic programming, and high-speed C++ templates.",
    skills: ["C++", "Python", "Java", "GitHub Actions"],
    github: "https://github.com/erlan-tolegen",
    linkedin: "https://www.linkedin.com/in/erlan-tolegen",
    telegram: "https://t.me/erlan_tolegen",
    avatar_url: "",
    rating: 92,
    owned_listing_ids: [7],
    joined_listing_ids: [10, 16]
  },
  {
    id: "demo-7",
    demo: true,
    full_name: "Madina Karim",
    university: "SDU",
    role: "Frontend",
    about: "Frontend & product builder crafting collaborative real-time workspaces, accessible React interfaces, and study tools.",
    skills: ["TypeScript", "React", "Next.js", "Tailwind CSS", "Node.js"],
    github: "https://github.com/madina-karim",
    linkedin: "https://www.linkedin.com/in/madina-karim",
    telegram: "https://t.me/madina_karim",
    avatar_url: "",
    rating: 85,
    owned_listing_ids: [9],
    joined_listing_ids: [1, 18]
  },
  {
    id: "demo-8",
    demo: true,
    full_name: "Arman Kassymov",
    university: "Nazarbayev University",
    role: "Fullstack",
    about: "CS & bioengineering dual-track student building vision-language triage assistants with FastAPI and React.",
    skills: ["Python", "FastAPI", "React", "OpenCV", "Docker"],
    github: "https://github.com/arman-kassymov",
    linkedin: "https://www.linkedin.com/in/arman-kassymov",
    telegram: "https://t.me/arman_kassymov",
    avatar_url: "",
    rating: 89,
    owned_listing_ids: [11],
    joined_listing_ids: [5, 19]
  },
  {
    id: "demo-9",
    demo: true,
    full_name: "Ilyas Akhmetov",
    university: "KBTU",
    role: "Robotics",
    about: "Working on 3D multi-agent pathfinding simulators, embedded telemetry, and autonomous search-and-rescue drones.",
    skills: ["C++", "Python", "OpenCV", "Docker", "Linux"],
    github: "https://github.com/ilyas-akhmetov",
    linkedin: "https://www.linkedin.com/in/ilyas-akhmetov",
    telegram: "",
    avatar_url: "",
    rating: 87,
    owned_listing_ids: [13],
    joined_listing_ids: [6, 17]
  },
  {
    id: "demo-10",
    demo: true,
    full_name: "Zere Suleimen",
    university: "Nazarbayev University",
    role: "AI / ML",
    about: "Curating open Kazakh instruction corpora, dataset deduplication pipelines, and reproducible NLP benchmarks.",
    skills: ["Python", "LangGraph", "LangChain", "Pandas", "PostgreSQL"],
    github: "https://github.com/zere-suleimen",
    linkedin: "https://www.linkedin.com/in/zere-suleimen",
    telegram: "https://t.me/zere_suleimen",
    avatar_url: "",
    rating: 95,
    owned_listing_ids: [19],
    joined_listing_ids: [1, 5]
  },
  {
    id: "demo-11",
    demo: true,
    full_name: "Aruzhan Baimukhan",
    university: "KazNU (Al-Farabi)",
    role: "UI/UX",
    about: "Design systems and frontend engineer focused on mobile-first student workflows, micro-interactions, and clean typography.",
    skills: ["React", "TypeScript", "HTML/CSS", "Tailwind CSS", "Three.js"],
    github: "https://github.com/aruzhan-baimukhan",
    linkedin: "https://www.linkedin.com/in/aruzhan-baimukhan",
    telegram: "https://t.me/aruzhan_ux",
    avatar_url: "",
    rating: 81,
    owned_listing_ids: [],
    joined_listing_ids: [8, 15]
  },
  {
    id: "demo-12",
    demo: true,
    full_name: "Bekzat Serik",
    university: "Satbayev University",
    role: "Embedded / IoT",
    about: "Hardware-software integrator connecting ESP32 sensor arrays with low-latency Rust and Go telemetry backends.",
    skills: ["C", "C++", "Rust", "Go", "Linux"],
    github: "https://github.com/bekzat-serik",
    linkedin: "https://www.linkedin.com/in/bekzat-serik",
    telegram: "https://t.me/bekzat_iot",
    avatar_url: "",
    rating: 79,
    owned_listing_ids: [],
    joined_listing_ids: [4, 13]
  },
  {
    id: "demo-13",
    demo: true,
    full_name: "Kamila Ospanova",
    university: "ENU (L.N. Gumilyov)",
    role: "Cloud Architect",
    about: "Automating hackathon deployments with Terraform, Kubernetes, and observability stacks on university cluster nodes.",
    skills: ["AWS", "Docker", "Kubernetes", "Terraform", "Go"],
    github: "https://github.com/kamila-ospanova",
    linkedin: "https://www.linkedin.com/in/kamila-ospanova",
    telegram: "https://t.me/kamila_cloud",
    avatar_url: "",
    rating: 84,
    owned_listing_ids: [],
    joined_listing_ids: [12, 17]
  },
  {
    id: "demo-14",
    demo: true,
    full_name: "Nurdaulet Tleuberdi",
    university: "IITU",
    role: "DevOps / SRE",
    about: "Full-cycle DevOps and backend contributor maintaining CI pipelines, FastAPI services, and Postgres migrations for student startups.",
    skills: ["Python", "FastAPI", "Docker", "PostgreSQL", "GitHub Actions"],
    github: "https://github.com/nurdaulet-tleuberdi",
    linkedin: "https://www.linkedin.com/in/nurdaulet-tleuberdi",
    telegram: "https://t.me/nurdaulet_sre",
    avatar_url: "",
    rating: 83,
    owned_listing_ids: [],
    joined_listing_ids: [2, 18]
  }
];


const STORAGE_KEYS = {
  CUSTOM_LISTINGS: "uniforge_custom_listings",
  REQUESTED_IDS: "uniforge_requested_ids",
  LIKED_IDS: "uniforge_liked_ids",
  CURRENT_USER: "uniforge_demo_user_id"
};


function readStorageJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorageJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode failures
  }
}


// Temporary user identity for frontend testing.
// Replace with authenticated user ID when backend is ready.

function getCurrentUserId() {
  try {
    const auth = window.UniForgeAuth;
    if (auth?.isLoggedIn()) return `user-${auth.getUser().id}`;

    let key = STORAGE_KEYS.CURRENT_USER;
    let userId = localStorage.getItem(key);
    if (userId?.startsWith("user-")) {
      key += "_anonymous";
      userId = localStorage.getItem(key);
    }

    if (!userId) {
      userId = crypto.randomUUID();
      localStorage.setItem(key, userId);
    }

    return userId;
  } catch (error) {
    console.warn("Could not create demo user ID:", error);
    return null;
  }
}

// Get only projects belonging to the current demo user.
function getMyListings() {
  const userId = getCurrentUserId();

  if (!userId) return [];

  return getListings().filter(item =>
    item.ownerId === userId
  );
}


function getListings() {
  const custom = readStorageJSON(STORAGE_KEYS.CUSTOM_LISTINGS, []);
  return [...custom, ...DEFAULT_LISTINGS];
}

function addCustomListing(item) {
  const custom = readStorageJSON(STORAGE_KEYS.CUSTOM_LISTINGS, []);
  custom.unshift(item);
  writeStorageJSON(STORAGE_KEYS.CUSTOM_LISTINGS, custom);
}


/* Update an existing listing owned by current user */
function updateListing(id, changes) {
  const userId = getCurrentUserId();
  if (!userId) return false;

  const custom = readStorageJSON(
    STORAGE_KEYS.CUSTOM_LISTINGS,
    []
  );

  if (!Array.isArray(custom)) return false;

  const index = custom.findIndex(item =>
    item.id === id && item.ownerId === userId
  );

  if (index === -1) return false;

  const allowedFields = [
    "title",
    "desc",
    "overview",
    "tech",
    "roles",
    "uni",
    "github",
    "status"
  ];

  const safeChanges = {};

  allowedFields.forEach(field => {
    if (Object.prototype.hasOwnProperty.call(changes, field)) {
      safeChanges[field] = changes[field];
    }
  });

  custom[index] = {
    ...custom[index],
    ...safeChanges
  };

  try {
    localStorage.setItem(
      STORAGE_KEYS.CUSTOM_LISTINGS,
      JSON.stringify(custom)
    );
    return true;
  } catch (error) {
    console.error("Could not update listing:", error);
    return false;
  }
}

/* Delete a listing owned by current user */
function deleteListing(id) {
  const userId = getCurrentUserId();
  if (!userId) return false;

  const custom = readStorageJSON(
    STORAGE_KEYS.CUSTOM_LISTINGS,
    []
  );

  if (!Array.isArray(custom)) return false;

  const exists = custom.some(item =>
    item.id === id && item.ownerId === userId
  );

  if (!exists) return false;

  const updated = custom.filter(item =>
    !(item.id === id && item.ownerId === userId)
  );

  try {
    localStorage.setItem(
      STORAGE_KEYS.CUSTOM_LISTINGS,
      JSON.stringify(updated)
    );
    return true;
  } catch (error) {
    console.error("Could not delete listing:", error);
    return false;
  }
}


function readStoredIdSet(storageKey) {
  return new Set(readStorageJSON(window.UniForgeAuth?.accountStorageKey(storageKey) ?? storageKey, []));
}

function toggleStoredId(storageKey, id) {
  const set = readStoredIdSet(storageKey);
  let added = false;
  if (set.has(id)) {
    set.delete(id);
  } else {
    set.add(id);
    added = true;
  }
  writeStorageJSON(window.UniForgeAuth?.accountStorageKey(storageKey) ?? storageKey, Array.from(set));
  return added;
}

function getRequestedIds() {
  return readStoredIdSet(STORAGE_KEYS.REQUESTED_IDS);
}

function addRequestedId(id) {
  const set = readStoredIdSet(STORAGE_KEYS.REQUESTED_IDS);
  if (set.has(id)) return false;
  set.add(id);
  const key = STORAGE_KEYS.REQUESTED_IDS;
  writeStorageJSON(window.UniForgeAuth?.accountStorageKey(key) ?? key, Array.from(set));
  return true;
}

function getLikedIds() {
  return readStoredIdSet(STORAGE_KEYS.LIKED_IDS);
}

function toggleLikedId(id) {
  return toggleStoredId(STORAGE_KEYS.LIKED_IDS, id);
}

function getLikesCount(item, likedIds = getLikedIds()) {
  const base = Number.isFinite(item?.likes) ? item.likes : 0;
  return base + (!item?.remote && likedIds.has(item?.id) ? 1 : 0);
}

function escapeHTML(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function showToast(message) {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
      <polyline points="22 4 12 14.01 9 11.01"></polyline>
    </svg>
    <span>${escapeHTML(message)}</span>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3300);
}

function setupFooterYear() {
  const yearEl = document.getElementById("current-year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();
}

function setupMobileNav() {
  const toggleBtn = document.getElementById("mobile-menu-toggle");
  const mobileMenu = document.getElementById("mobile-menu");
  const hamburgerIcon = toggleBtn?.querySelector(".hamburger-icon");
  const closeIcon = toggleBtn?.querySelector(".close-icon");

  if (!toggleBtn || !mobileMenu) return;

  const toggleNav = open => {
    const isOpen = open !== undefined ? open : !mobileMenu.classList.contains("open");
    mobileMenu.classList.toggle("open", isOpen);
    hamburgerIcon?.classList.toggle("hidden", isOpen);
    closeIcon?.classList.toggle("hidden", !isOpen);
  };

  toggleBtn.addEventListener("click", () => toggleNav());
  mobileMenu.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => toggleNav(false));
  });
}

function isTeamListing(item) {
  return item?.type === "hackathon" || item?.type === "competition";
}

function formatParticipantsLabel(item, requestedIds = getRequestedIds(), isCard = false) {
  const joined = !item?.remote && requestedIds.has(item?.id) ? 1 : 0;
  if (isTeamListing(item)) {
    const fallback = Number.isFinite(item?.contributorsCount) ? item.contributorsCount : 1;
    const current = (Number.isFinite(item?.teamCurrent) ? item.teamCurrent : fallback) + joined;
    if (Number.isFinite(item?.teamMax)) {
      return isCard ? `${current} / ${item.teamMax} teammates` : `${current} / ${item.teamMax}`;
    }
    const noun = current === 1 ? "teammate" : "teammates";
    return isCard ? `${current} ${noun} needed` : `${current} ${noun}`;
  }
  const base = Number.isFinite(item?.contributorsCount) ? item.contributorsCount : 1;
  const count = base + joined;
  const noun = count === 1 ? "student" : "students";
  return isCard ? `${count} ${noun} contributing` : `${count} ${noun}`;
}


function listingFromApi(listing) {
  const timestamp = new Date(/(?:Z|[+-]\d{2}:\d{2})$/.test(listing.created_at)
    ? listing.created_at
    : listing.created_at + "Z");
  return {
    ...listing,
    remote: true,
    contributorsCount: listing.contributors_count,
    teamCurrent: listing.team_current,
    teamMax: listing.team_max,
    createdText: timestamp.toLocaleDateString(),
    createdDays: Math.max(0, (Date.now() - timestamp.getTime()) / 86400000)
  };
}

async function fetchListings(scope = "") {
  const items = await listingRequest(scope);
  return items.map(listingFromApi);
}

async function fetchListing(id) {
  return listingFromApi(await listingRequest("/" + id));
}

function listingRequest(path, options) {
  return window.UniForgeAuth.apiRequest("/api/listings" + path, options);
}

function listingHref(item) {
  return "project.html?id=" + encodeURIComponent(item.id) + (item.remote ? "&source=server" : "");
}

function getSampleProfiles() {
  return DEFAULT_PROFILES.map(profile => ({
    ...profile,
    skills: [...(profile.skills || [])]
  }));
}

function getSampleProfileById(id) {
  const profile = DEFAULT_PROFILES.find(item => String(item.id) === String(id));
  if (!profile) return null;
  const resolveListings = ids =>
    (ids || [])
      .map(listingId => DEFAULT_LISTINGS.find(listing => String(listing.id) === String(listingId)))
      .filter(Boolean)
      .map(listing => ({ ...listing, remote: false }));
  return {
    ...profile,
    demo: true,
    skills: [...(profile.skills || [])],
    owned_listings: resolveListings(profile.owned_listing_ids),
    joined_listings: resolveListings(profile.joined_listing_ids)
  };
}

window.UniForgeData = {
  TYPE_META,
  fetchListings,
  fetchListing,
  listingRequest,
  listingHref,
  getListings,
  getSampleProfiles,
  getSampleProfileById,
  addCustomListing,
  updateListing,
  deleteListing,
  getCurrentUserId,
  getMyListings,
  getRequestedIds,
  addRequestedId,
  getLikedIds,
  toggleLikedId,
  getLikesCount,
  isTeamListing,
  formatParticipantsLabel,
  escapeHTML,
  showToast,
  setupFooterYear,
  setupMobileNav
};

})();

