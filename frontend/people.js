/**
 * UniForge - People Directory Logic
 * Search and filter students and open their public profiles.
 */
(() => {
  const { escapeHTML, setupMobileNav, getSampleProfiles } = window.UniForgeData;
  const auth = window.UniForgeAuth;

  let allUsers = [];
  const state = {
    roles: new Set(),
    skills: new Set(),
    uni: new Set(),
    query: ""
  };

  function initialsFor(name) {
    const parts = String(name || "S").trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return (parts[0] || "S").slice(0, 2).toUpperCase();
  }

  function avatarHue(userId) {
    if (typeof userId === "number" || /^\d+$/.test(String(userId))) {
      return Math.round((Number(userId || 1) * 137.508) % 360);
    }
    let hash = 0;
    const text = String(userId || "demo");
    for (let i = 0; i < text.length; i += 1) {
      hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
    }
    return Math.round(((hash || 1) * 137.508) % 360);
  }

  function getFilteredUsers() {
    const q = state.query.trim().toLowerCase();
    return allUsers.filter(user => {
      if (state.roles.size > 0 && !state.roles.has(user.role)) return false;
      if (state.uni.size > 0 && !state.uni.has(user.university)) return false;
      if (state.skills.size > 0 && !(user.skills || []).some(s => state.skills.has(s))) return false;
      if (q) {
        const hay = [user.full_name, user.university, user.role, user.about, ...(user.skills || [])]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function syncSidebarChips() {
    document.querySelectorAll(".filter-chip").forEach(chip => {
      const group = chip.getAttribute("data-filter");
      const val = chip.getAttribute("data-value");
      let active = false;
      if (group === "role") active = state.roles.has(val);
      else if (group === "skill") active = state.skills.has(val);
      else if (group === "uni") active = state.uni.has(val);
      chip.classList.toggle("active", active);
    });
  }

  function renderActiveFiltersBar() {
    const bar = document.getElementById("active-filters-bar");
    const resetBtn = document.getElementById("btn-reset-filters");
    if (!bar || !resetBtn) return;

    const pills = [];
    state.roles.forEach(val => pills.push({ group: "role", value: val, label: `Role: ${val}` }));
    state.skills.forEach(val => pills.push({ group: "skill", value: val, label: `Skill: ${val}` }));
    state.uni.forEach(val => pills.push({ group: "uni", value: val, label: `Uni: ${val}` }));
    if (state.query.trim()) {
      pills.push({ group: "query", value: state.query, label: `Search: "${state.query.trim()}"` });
    }

    if (pills.length === 0) {
      bar.innerHTML = "";
      bar.classList.add("hidden");
      resetBtn.classList.add("hidden");
      return;
    }

    resetBtn.classList.remove("hidden");
    bar.classList.remove("hidden");
    bar.innerHTML = pills
      .map(
        p => `
        <button class="active-filter-pill" data-group="${escapeHTML(p.group)}" data-value="${escapeHTML(p.value)}" type="button">
          <span>${escapeHTML(p.label)}</span>
          <span>&times;</span>
        </button>`
      )
      .join("");

    bar.querySelectorAll(".active-filter-pill").forEach(btn => {
      btn.addEventListener("click", () => {
        const group = btn.getAttribute("data-group");
        const val = btn.getAttribute("data-value");
        if (group === "role") state.roles.delete(val);
        else if (group === "skill") state.skills.delete(val);
        else if (group === "uni") state.uni.delete(val);
        else if (group === "query") {
          state.query = "";
          const input = document.getElementById("people-search-input");
          if (input) input.value = "";
          document.getElementById("people-search-clear")?.classList.add("hidden");
        }
        syncSidebarChips();
        renderPeople();
      });
    });
  }

  function resetAllFilters() {
    state.roles.clear();
    state.skills.clear();
    state.uni.clear();
    state.query = "";
    const input = document.getElementById("people-search-input");
    if (input) input.value = "";
    document.getElementById("people-search-clear")?.classList.add("hidden");
    syncSidebarChips();
    renderPeople();
  }

  function buildPersonCardHTML(user) {
    const avatarUrl = auth?.resolveAvatarUrl ? auth.resolveAvatarUrl(user.avatar_url) : user.avatar_url;
    const hue = avatarHue(user.id);
    const avatarHtml = avatarUrl
      ? `<img src="${escapeHTML(avatarUrl)}" alt="${escapeHTML(user.full_name)}" class="person-avatar-img">`
      : `<span>${escapeHTML(initialsFor(user.full_name))}</span>`;

    const skillTags = (user.skills || [])
      .slice(0, 6)
      .map(s => `<span class="hf-tag">${escapeHTML(s)}</span>`)
      .join("");
    const extraCount = (user.skills || []).length > 6 ? `<span class="hf-tag">+${user.skills.length - 6}</span>` : "";
    const bio = user.about ? escapeHTML(user.about) : "Student innovator on UniForge.";
    const href = `profile/profile.html?id=${encodeURIComponent(user.id)}${user.demo ? "&source=demo" : ""}`;

    return `
      <a class="hf-card person-card" href="${href}">
        <div class="hf-card-header">
          <div class="hf-card-identity">
            <div class="person-avatar-badge" style="background-color: hsl(${hue}, 66%, 42%);">${avatarHtml}</div>
            <div class="hf-slug">
              <span class="hf-name">${escapeHTML(user.full_name)}</span>
              <span class="person-uni-sub">${escapeHTML(user.university)}</span>
            </div>
          </div>
          <span class="hf-tag hf-tag-role">${escapeHTML(user.role)}</span>
        </div>
        <p class="hf-card-desc">${bio}</p>
        <div class="hf-tags-row">${skillTags}${extraCount}</div>
      </a>
    `;
  }

  function renderPeople() {
    const grid = document.getElementById("people-grid");
    const emptyState = document.getElementById("people-empty-state");
    if (!grid || !emptyState) return;

    renderActiveFiltersBar();
    const items = getFilteredUsers();
    if (items.length === 0) {
      grid.innerHTML = "";
      emptyState.classList.remove("hidden");
      return;
    }

    emptyState.classList.add("hidden");
    grid.innerHTML = items.map(buildPersonCardHTML).join("");
  }

  function toggleFilterChip(group, val) {
    const target = group === "role" ? state.roles : group === "skill" ? state.skills : state.uni;
    if (target.has(val)) target.delete(val);
    else target.add(val);
    syncSidebarChips();
    renderPeople();
  }

  function setupCatalog() {
    if (!window.UniForgeCatalog) return;
    window.UniForgeCatalog.loadOptions().then(opts => {
      window.UniForgeCatalog.populateFilterChips(
        document.getElementById("people-filter-roles"),
        "role",
        opts.roles,
        state.roles,
        toggleFilterChip,
        { searchPlaceholder: "Search roles..." }
      );
      window.UniForgeCatalog.populateFilterChips(
        document.getElementById("people-filter-skills"),
        "skill",
        opts.tech_stack,
        state.skills,
        toggleFilterChip,
        { searchPlaceholder: "Search skills..." }
      );
      window.UniForgeCatalog.populateFilterChips(
        document.getElementById("people-filter-uni"),
        "uni",
        opts.universities,
        state.uni,
        toggleFilterChip,
        { searchPlaceholder: "Search KZ universities...", universityDetails: opts.university_details }
      );
      syncSidebarChips();
    });
  }

  function setupControls() {
    const searchInput = document.getElementById("people-search-input");
    const searchClear = document.getElementById("people-search-clear");

    searchInput?.addEventListener("input", e => {
      state.query = e.target.value;
      searchClear?.classList.toggle("hidden", state.query.length === 0);
      renderPeople();
    });

    searchClear?.addEventListener("click", () => {
      if (searchInput) searchInput.value = "";
      state.query = "";
      searchClear.classList.add("hidden");
      renderPeople();
    });

    document.getElementById("btn-reset-filters")?.addEventListener("click", resetAllFilters);
    document.getElementById("btn-empty-reset")?.addEventListener("click", resetAllFilters);

    const sidebar = document.getElementById("filter-sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");
    const openBtn = document.getElementById("btn-mobile-filter");
    const closeBtn = document.getElementById("btn-close-sidebar");
    const toggleSidebar = open => {
      sidebar?.classList.toggle("open", open);
      backdrop?.classList.toggle("hidden", !open);
    };
    openBtn?.addEventListener("click", () => toggleSidebar(true));
    closeBtn?.addEventListener("click", () => toggleSidebar(false));
    backdrop?.addEventListener("click", () => toggleSidebar(false));
  }

  async function loadUsers() {
    const errEl = document.getElementById("people-load-error");
    const samples = typeof getSampleProfiles === "function" ? getSampleProfiles() : [];
    let remoteUsers = [];
    try {
      remoteUsers = await auth.apiRequest("/api/users?limit=200", { auth: false });
      if (errEl) errEl.textContent = "";
    } catch (error) {
      if (errEl && samples.length === 0) {
        errEl.textContent = "Could not load students. " + (error.message || "");
      }
    }
    const existingIds = new Set(remoteUsers.map(u => String(u.id)));
    allUsers = [...remoteUsers, ...samples.filter(s => !existingIds.has(String(s.id)))];
    renderPeople();
  }

  document.addEventListener("DOMContentLoaded", () => {
    setupMobileNav();
    setupControls();
    setupCatalog();
    loadUsers();
  });
})();
