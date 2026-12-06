/**
 * UniForge - Shared Catalog Options Loader & Searchable Chip/Select Helpers
 * Fetches Kazakhstan universities, roles, tech stacks, and logo themes from /api/auth/options.
 */
(() => {
  const CACHE_KEY = "uniforge_catalog_options_v2";
  const FALLBACK_OPTIONS = {
    universities: ["SDU", "KBTU", "Nazarbayev University", "AITU"],
    university_details: [],
    university_themes: {},
    roles: ["Frontend", "Backend", "Fullstack", "AI / ML", "UI/UX", "Mobile", "Security", "QA", "Algorithms"],
    tech_stack: ["Python", "React", "FastAPI", "LangGraph", "Node.js", "Java", "PostgreSQL", "Docker", "Go", "C++", "Flutter"],
    tech_categories: {}
  };

  let inflightPromise = null;
  let memoryOptions = null;

  function resolveApiOrigin() {
    if (window.UniForgeAuth?.API_BASE) {
      return `${window.UniForgeAuth.API_BASE}/api`;
    }
    const { protocol, hostname, port, origin } = window.location;
    if (protocol === "file:") return "http://127.0.0.1:8000/api";
    if ((hostname === "localhost" || hostname === "127.0.0.1") && ["3000", "5500"].includes(port)) {
      return "http://127.0.0.1:8000/api";
    }
    return `${origin}/api`;
  }

  function readCachedOptions() {
    if (memoryOptions) return memoryOptions;
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.universities) && parsed.universities.length > 4) {
          memoryOptions = parsed;
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return null;
  }

  async function loadOptions(forceRefresh = false) {
    if (!forceRefresh) {
      const cached = readCachedOptions();
      if (cached) return cached;
    }
    if (inflightPromise && !forceRefresh) {
      return inflightPromise;
    }

    inflightPromise = (async () => {
      try {
        const res = await fetch(`${resolveApiOrigin()}/auth/options`, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (data && Array.isArray(data.universities)) {
          memoryOptions = data;
          try {
            sessionStorage.setItem(CACHE_KEY, JSON.stringify(data));
          } catch {
            // Ignore quota errors
          }
          return data;
        }
      } catch {
        // Fallback to cached or minimal options
      }
      return memoryOptions || FALLBACK_OPTIONS;
    })().finally(() => {
      inflightPromise = null;
    });

    return inflightPromise;
  }

  function populateSelect(selectEl, items, config = {}) {
    if (!selectEl || !Array.isArray(items)) return;
    const { placeholder = "Select option", currentValue } = config;
    const targetVal = currentValue !== undefined ? currentValue : selectEl.value;
    selectEl.innerHTML = "";

    if (placeholder !== null) {
      const ph = document.createElement("option");
      ph.value = "";
      ph.textContent = placeholder;
      ph.disabled = true;
      ph.selected = !targetVal;
      selectEl.appendChild(ph);
    }

    items.forEach(item => {
      const opt = document.createElement("option");
      opt.value = item;
      opt.textContent = item;
      if (targetVal && item === targetVal) opt.selected = true;
      selectEl.appendChild(opt);
    });
  }

  function ensureSearchInput(containerEl, placeholderText, onInput) {
    if (!containerEl || !containerEl.parentElement) return null;
    let searchEl = containerEl.previousElementSibling;
    if (!searchEl || !searchEl.classList.contains("chip-search-input")) {
      searchEl = document.createElement("input");
      searchEl.type = "search";
      searchEl.className = "chip-search-input";
      searchEl.autocomplete = "off";
      containerEl.parentElement.insertBefore(searchEl, containerEl);
    }
    searchEl.placeholder = placeholderText || "Filter options...";
    searchEl.oninput = () => onInput(searchEl.value.trim().toLowerCase());
    return searchEl;
  }

  function populateChoiceChips(containerEl, items, selectedValues = [], config = {}) {
    if (!containerEl || !Array.isArray(items)) return;
    const selectedSet = new Set(selectedValues || []);
    const searchThreshold = config.searchThreshold ?? 14;

    containerEl.innerHTML = "";
    const labels = items.map(value => {
      const label = document.createElement("label");
      label.className = "choice-chip";
      label.dataset.searchText = String(value).toLowerCase();

      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = value;
      input.checked = selectedSet.has(value);

      const span = document.createElement("span");
      span.textContent = value;

      label.appendChild(input);
      label.appendChild(span);
      containerEl.appendChild(label);
      return label;
    });

    if (items.length > searchThreshold) {
      containerEl.classList.add("choice-chips-scrollable");
      ensureSearchInput(
        containerEl,
        config.searchPlaceholder || "Search...",
        query => {
          labels.forEach(label => {
            const matches = !query || label.dataset.searchText.includes(query);
            label.classList.toggle("hidden", !matches);
          });
        }
      );
    }
  }

  function populateFilterChips(containerEl, filterGroup, items, activeSet, onToggle, config = {}) {
    if (!containerEl || !Array.isArray(items)) return;
    const searchThreshold = config.searchThreshold ?? 12;
    const detailsByName = new Map(
      (config.universityDetails || []).map(entry => [entry.name, entry])
    );

    containerEl.innerHTML = "";
    const buttons = items.map(value => {
      const detail = detailsByName.get(value);
      const displayLabel = detail?.short_name || value;
      const searchTokens = detail
        ? `${value} ${detail.short_name || ""} ${detail.city || ""}`.toLowerCase()
        : String(value).toLowerCase();

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `filter-chip${activeSet && activeSet.has(value) ? " active" : ""}`;
      btn.setAttribute("data-filter", filterGroup);
      btn.setAttribute("data-value", value);
      btn.title = value;
      btn.dataset.searchText = searchTokens;
      btn.textContent = displayLabel;

      btn.addEventListener("click", () => onToggle(filterGroup, value));
      containerEl.appendChild(btn);
      return btn;
    });

    if (items.length > searchThreshold) {
      containerEl.classList.add("filter-chips-scrollable");
      ensureSearchInput(
        containerEl,
        config.searchPlaceholder || "Filter...",
        query => {
          buttons.forEach(btn => {
            const matches = !query || btn.dataset.searchText.includes(query);
            btn.classList.toggle("hidden", !matches);
          });
        }
      );
    }
  }

  window.UniForgeCatalog = {
    loadOptions,
    readCachedOptions,
    populateSelect,
    populateChoiceChips,
    populateFilterChips,
  };
})();
