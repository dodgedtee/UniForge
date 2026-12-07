/**
 * UniForge - Project, Hackathon & Competition Detail Page Logic
 * Loads listing info by URL ?id=... and tailors roles & join/contribute flow by listing type.
 */

function renderTitleHistory(historyEl, previousTitles) {
  if (!historyEl) return;
  if (!Array.isArray(previousTitles) || previousTitles.length === 0) {
    historyEl.innerHTML = "";
    historyEl.classList.add("hidden");
    return;
  }

  const escapeHTML = window.UniForgeData.escapeHTML;
  const items = previousTitles
    .map(entry => {
      const dateStr = entry.changed_at
        ? new Date(entry.changed_at).toLocaleDateString()
        : "";
      const dateLabel = dateStr ? ` <small>(${escapeHTML(dateStr)})</small>` : "";
      return `<span class="title-history-item"><del>${escapeHTML(entry.previous_title)}</del>${dateLabel}</span>`;
    })
    .join(" ");

  historyEl.innerHTML = `<span class="title-history-label">Previously named:</span><span class="title-history-list">${items}</span>`;
  historyEl.classList.remove("hidden");
}

const DETAIL_COPY = {
  project: {
    aboutHeading: "Project Goal",
    participantsLabel: "Contributing now:",
    contributeHeading: "Ready to Contribute?",
    contributeSubtitle:
      "Send an invite request to register your participation and start counting your contributions toward your student achievements.",
    noteLabel: "Short Note / GitHub or Portfolio Link (Optional)",
    notePlaceholder: "Share how you'd like to help or link your GitHub profile...",
    idleStatus: "Verified students • Registers project for future contribution achievements",
    sentStatus: leader =>
      `Invite sent to ${leader} • Registered for your future contribution achievements.`,
    idleBtn: "Contribute",
    sentBtn: "&#10003; Contribution Invite Sent"
  },
  hackathon: {
    aboutHeading: "About This Hackathon",
    participantsLabel: "Teammates:",
    contributeHeading: "Ready to Join This Hackathon Team?",
    contributeSubtitle:
      "Choose an open role and send a teammate request directly to the hackathon team lead.",
    noteLabel: "Skills, Hackathon Experience, or GitHub Link (Optional)",
    notePlaceholder: "Share your tech stack, past hackathons, or GitHub/portfolio link...",
    idleStatus: "Verified students • Direct teammate request to hackathon lead",
    sentStatus: leader => `Team join request sent to ${leader}.`,
    idleBtn: "Request to Join Team",
    sentBtn: "&#10003; Join Request Sent"
  },
  competition: {
    aboutHeading: "About This Competition",
    participantsLabel: "Teammates:",
    contributeHeading: "Ready to Join This Squad?",
    contributeSubtitle:
      "Pick the role you want to cover and apply to join this competition squad.",
    noteLabel: "Contest Handle / Algorithmic Experience or Note (Optional)",
    notePlaceholder: "Share your Codeforces/LeetCode handle, language preference, or contest history...",
    idleStatus: "Verified students • Direct teammate request to squad lead",
    sentStatus: leader => `Squad join request sent to ${leader}.`,
    idleBtn: "Request to Join Squad",
    sentBtn: "&#10003; Join Request Sent"
  }
};

async function renderProjectDetail() {
  const {
    TYPE_META,
    getListings,
    fetchListing,
    listingRequest,
    getRequestedIds,
    addRequestedId,
    getLikedIds,
    toggleLikedId,
    getLikesCount,
    isTeamListing,
    formatParticipantsLabel,
    escapeHTML
  } = window.UniForgeData;

  const params = new URLSearchParams(window.location.search);
  const idParam = Number(params.get("id"));
  const auth = window.UniForgeAuth;
  const remote = params.get("source") === "server";
  const signInUrl = "auth.html?next=" + encodeURIComponent("project.html?id=" + idParam + "&source=server");
  const contentEl = document.getElementById("project-content");
  const notFoundEl = document.getElementById("project-not-found");
  let item;

  if (Number.isSafeInteger(idParam) && idParam > 0) {
    try {
      item = remote ? await fetchListing(idParam) : getListings().find(entry => entry.id === idParam);
    } catch (error) {
      if (error.status !== 404) {
        document.getElementById("project-load-error").textContent = error.message;
        return;
      }
    }
  }

  if (!item) {
    contentEl?.classList.add("hidden");
    notFoundEl?.classList.remove("hidden");
    return;
  }

  notFoundEl?.classList.add("hidden");
  contentEl?.classList.remove("hidden");

  const meta = TYPE_META[item.type] || TYPE_META.project;
  const copy = DETAIL_COPY[item.type] || DETAIL_COPY.project;
  const isTeam = isTeamListing(item);

  document.title = `${item.title} — UniForge`;

  const typeBadge = document.getElementById("project-type-badge");
  typeBadge.textContent = meta.label;
  typeBadge.className = `hf-type-badge ${meta.badgeClass}`;

  const likesBtn = document.getElementById("project-likes");
  const likesCountEl = document.getElementById("project-likes-count");

  if (!isTeam && likesBtn && likesCountEl) {
    likesBtn.classList.remove("hidden");
    const syncLikesState = () => {
      const likedIds = getLikedIds();
      const isLiked = remote ? item.liked_by_me : likedIds.has(item.id);
      const count = getLikesCount(item, likedIds);
      likesCountEl.textContent = count;
      likesBtn.classList.toggle("is-liked", isLiked);
      likesBtn.setAttribute("aria-pressed", String(isLiked));
      likesBtn.setAttribute("aria-label", `${count} likes`);
      likesBtn.title = isLiked ? "Unlike" : "Like";
    };
    syncLikesState();
    likesBtn.addEventListener("click", async () => {
      if (remote && !auth.isLoggedIn()) {
        window.location.href = signInUrl;
        return;
      }

      likesBtn.disabled = true;
      try {
        if (remote) {
          const result = await listingRequest(`/${item.id}/like`, { method: "POST" });
          item.liked_by_me = result.liked;
          item.likes = result.likes;
        } else {
          toggleLikedId(item.id);
        }
        syncLikesState();
      } catch (error) {
        alert(error.message);
      } finally {
        likesBtn.disabled = false;
      }
    });
  } else {
    likesBtn?.classList.add("hidden");
  }

  document.getElementById("project-title").textContent = item.title;
  renderTitleHistory(document.getElementById("project-title-history"), item.previous_titles);
  document.getElementById("project-summary").textContent = item.desc;
  document.getElementById("project-uni").textContent = item.uni;


    // Project Status
    const existingExtra = document.getElementById("project-extra-info");
    existingExtra?.remove();

    if (item.type === "project") {
        const extraInfo = document.createElement("div");
        extraInfo.id = "project-extra-info";

        const status = document.createElement("p");
        const statusValue = item.status === "completed"
            ? "Completed"
            : "In Progress";

        status.textContent = `Project Status: ${statusValue}`;
        extraInfo.appendChild(status);

        document.getElementById("project-uni")
            .insertAdjacentElement("afterend", extraInfo);
    }

  const leaderEl = document.getElementById("project-leader");
  if (leaderEl) {
    if (remote && item.owner_id) {
      const link = document.createElement("a");
      link.href = `profile/profile.html?id=${encodeURIComponent(item.owner_id)}`;
      link.textContent = item.leader;
      link.className = "member-profile-link";
      leaderEl.replaceChildren(link);
    } else {
      const sampleLead = window.UniForgeData?.getSampleProfiles?.().find(p => p.full_name === item.leader);
      if (sampleLead) {
        const link = document.createElement("a");
        link.href = `profile/profile.html?id=${encodeURIComponent(sampleLead.id)}&source=demo`;
        link.textContent = item.leader;
        link.className = "member-profile-link";
        leaderEl.replaceChildren(link);
      } else {
        leaderEl.textContent = item.leader;
      }
    }
  }
  document.getElementById("project-participants-label").textContent = copy.participantsLabel;
  document.getElementById("project-created").textContent =
    item.createdText || item.updatedText || "Recently";

  document.getElementById("about-heading").textContent = copy.aboutHeading;
  document.getElementById("project-overview").textContent = item.overview || item.desc;

  const techListEl = document.getElementById("project-tech");
  const renderTechTags = techArr => {
    if (!techListEl) return;
    techListEl.innerHTML = (techArr || [])
      .map(t => `<span class="hf-tag">${escapeHTML(t)}</span>`)
      .join("");
  };
  renderTechTags(item.tech);

  if (remote && item.my_access_role === "owner") {
    setupOwnerInlineEditing(item, {
      escapeHTML,
      listingRequest,
      renderTechTags,
      refreshPinnedLinks: () => refreshPinnedLinks?.()
    });
  }


  let refreshChat;
  let renderMembers;
  if (remote) {
    const members = document.getElementById("project-members");
    const memberFeedback = document.getElementById("member-feedback");
    const access = item.my_access_role;
    const viewerId = auth.getUser()?.id;
    const dialog = document.getElementById("project-member-dialog");
    const actions = document.getElementById("project-member-dialog-actions");
    const feedback = document.getElementById("project-member-dialog-feedback");
    const close = document.getElementById("project-member-dialog-close");
    dialog.addEventListener("cancel", event => {
      if (close.disabled) event.preventDefault();
    });

    function addMemberAction(member, label, options, confirmation) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn btn-secondary";
      if (options.method === "DELETE") button.classList.add("project-member-danger");
      button.textContent = label;
      button.addEventListener("click", async () => {
        if (confirmation && !confirm(confirmation)) return;
        const controls = [...dialog.querySelectorAll("button")];
        for (const control of controls) control.disabled = true;
        feedback.textContent = "";
        memberFeedback.textContent = "";
        try {
          await listingRequest(`/${item.id}/members/${member.user_id}`, options);
          dialog.close();
          await refreshProjectTeam();
          document.querySelector('[data-project-view="team"]').focus();
        } catch (error) {
          (dialog.open ? feedback : memberFeedback).textContent = error.message;
        } finally {
          for (const control of controls) control.disabled = false;
        }
      });
      actions.append(button);
    }

    renderMembers = () => {
      members.replaceChildren();
      const sortedMembers = [...item.members].sort(
        (first, second) => Number(second.user_id === viewerId) - Number(first.user_id === viewerId)
      );
      for (const member of sortedMembers) {
        const self = member.user_id === viewerId;
        const profileUrl = self
          ? "profile/profile.html"
          : `profile/member.html?listing=${item.id}&user=${member.user_id}`;
        const row = createProjectMemberRow(
          self ? "You" : member.full_name,
          member.role,
          { owner: "Owner", admin: "Admin" }[member.access_role],
          profileUrl,
          self,
          member
        );
        function openMemberActions(event) {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          document.getElementById("project-member-dialog-title").textContent = self ? "You" : member.full_name;
          actions.replaceChildren();
          feedback.textContent = "";
          const profileLink = document.createElement("a");
          profileLink.className = "btn btn-secondary";
          profileLink.href = profileUrl;
          profileLink.textContent = "View Profile";
          actions.append(profileLink);
          if (access === "owner" && !self && member.access_role !== "owner") {
            const nextRole = member.access_role === "admin" ? "member" : "admin";
            addMemberAction(member, nextRole === "admin" ? "Make Admin" : "Remove Admin Role", {
              method: "PATCH", body: { access_role: nextRole }
            });
          }
          if (member.access_role !== "owner" &&
              (self || access === "owner" || (access === "admin" && member.access_role === "member"))) {
            addMemberAction(
              member, self ? "Leave Project" : "Remove Member", { method: "DELETE" },
              self ? "Leave this project?" : `Remove ${member.full_name} from this project?`
            );
          }
          dialog.showModal();
        }
        for (const link of row.querySelectorAll("a")) {
          link.setAttribute("aria-haspopup", "dialog");
          link.addEventListener("click", openMemberActions);
        }
        members.append(row);
      }
    };
    renderMembers();
    document.getElementById("project-members-section").classList.remove("hidden");
    if (access) refreshChat = setupProjectChat(item.id, listingRequest);
  }

  // The application form uses the roles offered by the listing.
  const rolesSection = document.getElementById("project-roles-section");
  const rolesListEl = document.getElementById("project-roles");
  const roleGroup = document.getElementById("contribute-role-group");
  const roleSelect = document.getElementById("contribute-role");

  if (isTeam || (remote && item.roles.length > 0)) {
    const rolesList = item.roles && item.roles.length > 0 ? item.roles : ["Teammate"];
    rolesSection?.classList.remove("hidden");
    if (rolesListEl) {
      rolesListEl.innerHTML = rolesList
        .map(r => `<span class="hf-tag hf-tag-role">${escapeHTML(r)}</span>`)
        .join("");
    }
    roleGroup?.classList.remove("hidden");
    if (roleSelect) {
      roleSelect.required = true;
      roleSelect.innerHTML = rolesList
        .map(r => `<option value="${escapeHTML(r)}">${escapeHTML(r)}</option>`)
        .join("");
    }
  } else {
    rolesSection?.classList.add("hidden");
    roleGroup?.classList.add("hidden");
    if (roleSelect) roleSelect.required = false;
  }

  document.getElementById("contribute-heading").textContent = remote ? "Apply to Join" : copy.contributeHeading;
  document.getElementById("contribute-subtitle").textContent = remote
    ? "Send your application to the listing owner for review."
    : copy.contributeSubtitle;
  document.getElementById("contribute-note-label").textContent = copy.noteLabel;

  const contributeForm = document.getElementById("contribute-form");
  const contributeBtn = document.getElementById("btn-contribute");
  const statusText = document.getElementById("contribute-status-text");
  const noteInput = document.getElementById("contribute-note");
  if (noteInput) noteInput.placeholder = copy.notePlaceholder;

  const access = item.my_access_role;
  const canReview = access === "owner" || access === "admin";
  const refreshPinnedLinks = setupProjectPinnedLinks(item, canReview, listingRequest);
  const primaryAction = document.getElementById("project-primary-action");
  const overviewAction = document.getElementById("project-overview-action");
  document.getElementById("project-overview-actions").hidden = Boolean(access);
  const sectionButtons = document.querySelectorAll("[data-project-view]");
  const sections = document.querySelectorAll("[data-project-section]");
  const review = document.getElementById("project-review");
  const contributeSection = document.getElementById("contribute-section");
  const applicationTab = document.querySelector('[data-project-view="applications"]');
  const applicationResult = document.getElementById("project-application-result");
  const applicationStatus = document.getElementById("project-application-status");
  const applicationChat = document.getElementById("project-application-chat");
  review.hidden = !canReview;
  contributeSection.hidden = Boolean(access);
  document.querySelector('[data-project-view="chat"]').hidden = !access;
  let loadApplications;
  async function refreshProjectTeam() {
    const fresh = await fetchListing(item.id);
    if (fresh.my_access_role !== access) {
      location.reload();
      return;
    }
    Object.assign(item, fresh);
    renderMembers();
    syncActionState();
  }
  if (canReview) {
    loadApplications = setupProjectApplications(item, listingRequest, refreshProjectTeam);
  }
  if (!remote) {
    document.getElementById("project-members").append(
      createProjectMemberRow(item.leader, "Project Lead")
    );
    document.getElementById("project-members-section").classList.remove("hidden");
  }

  function showSection(name) {
    const openingChat = name === "chat" &&
      document.querySelector('[data-project-section="chat"]').hidden;
    for (const button of sectionButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.projectView === name));
    }
    for (const section of sections) {
      section.hidden = section.dataset.projectSection !== name;
    }
    if (openingChat) refreshChat?.();
    if (name === "applications") loadApplications?.();
  }

  for (const button of sectionButtons) {
    button.addEventListener("click", () => showSection(button.dataset.projectView));
  }
  if (params.get("view") === "team") showSection("team");
  if (params.get("view") === "chat" && access) showSection("chat");
  function openPrimarySection() {
    const name = canReview || !access ? "applications" : "chat";
    showSection(name);
    document.querySelector(`[data-project-view="${name}"]`).focus();
  }

  primaryAction.addEventListener("click", openPrimarySection);
  overviewAction.addEventListener("click", openPrimarySection);
  applicationChat.addEventListener("click", () => {
    showSection("chat");
    document.getElementById("chat-body").focus();
  });

  function syncActionState() {
    const requestedIds = getRequestedIds();
    const isRequested = requestedIds.has(item.id);
    document.getElementById("project-participants").textContent = formatParticipantsLabel(
      item,
      requestedIds
    );
    if (remote) {
      const owner = item.my_access_role === "owner";
      const contributeSection = document.getElementById("contribute-section");
      contributeSection?.classList.toggle("hidden", owner);
      const full = item.teamMax != null && item.teamCurrent >= item.teamMax;
      document.getElementById("team-full-label").classList.toggle("hidden", !full);
      const membershipStatus = {
        removed: "Removed from project",
        left: "You left this project"
      }[item.my_membership_state];
      const applicant = auth.isLoggedIn();
      const statusLabels = {
        pending: "Application Sent",
        accepted: "Application accepted",
        rejected: "Application declined"
      };
      const pending = item.application_status === "pending";
      const applicationLabel = pending ? statusLabels.pending : membershipStatus || statusLabels[item.application_status];
      applicationTab.hidden = Boolean(access) && !canReview && !applicationLabel;
      applicationResult.hidden = !applicationLabel;
      applicationStatus.textContent = applicationLabel || "";
      applicationChat.hidden = !access || item.application_status !== "accepted";
      contributeSection.hidden = Boolean(access) || pending;
      const unavailable = owner || full || (applicant && !item.can_apply);
      const canFill = applicant && !unavailable;
      roleGroup?.classList.toggle("hidden", !canFill || !item.roles.length);
      noteInput.parentElement.classList.toggle("hidden", !canFill);
      roleSelect.disabled = !canFill || !item.roles.length;
      noteInput.disabled = !canFill;
      contributeBtn.disabled = unavailable;
      contributeBtn.classList.toggle("btn-secondary", pending || unavailable);
      contributeBtn.classList.toggle("btn-primary", !pending && !unavailable);
      const action = full
        ? "Team Full"
        : applicant ? (applicationLabel ? "Apply Again" : "Send Application") : "Sign In to Apply";
      const savedLabel = pending || item.my_access_role ? applicationLabel : "";
      contributeBtn.textContent = owner ? "Your Listing" : (pending ? "Application Sent" : (savedLabel || action));
      primaryAction.textContent = canReview ? "Review Applications" : access ? "Open Chat" :
        pending || full || (applicant && !item.can_apply) ? "View Application Status" : "Apply to Join";
      overviewAction.textContent = primaryAction.textContent;
      statusText.textContent = owner
        ? "Review applications in My Profile."
        : pending
          ? "Your application has been sent and is awaiting owner review."
          : applicationLabel || (full ? "Applications reopen when a place becomes available." : "The listing owner will review your application.");
      return;
    }
    primaryAction.textContent = isRequested ? "View Request" : copy.idleBtn;
    overviewAction.textContent = primaryAction.textContent;
    if (isRequested) {
      contributeBtn.innerHTML = `<span>${copy.sentBtn}</span>`;
      contributeBtn.classList.remove("btn-primary");
      contributeBtn.classList.add("btn-secondary");
      contributeBtn.disabled = true;
      statusText.textContent = copy.sentStatus(item.leader);
      if (roleSelect) roleSelect.disabled = true;
      noteInput.disabled = true;
    } else {
      contributeBtn.innerHTML = `
        <span>${copy.idleBtn}</span>
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="5" y1="12" x2="19" y2="12"></line>
          <polyline points="12 5 19 12 12 19"></polyline>
        </svg>
      `;
      contributeBtn.classList.remove("btn-secondary");
      contributeBtn.classList.add("btn-primary");
      contributeBtn.disabled = false;
      statusText.textContent = copy.idleStatus;
      if (roleSelect) roleSelect.disabled = false;
      noteInput.disabled = false;
    }
  }

  syncActionState();

  if (remote) {
    window.addEventListener("focus", async () => {
      try {
        const fresh = await fetchListing(item.id);
        if (fresh.my_access_role !== item.my_access_role ||
            fresh.teamCurrent !== item.teamCurrent ||
            fresh.application_status !== item.application_status ||
            fresh.my_membership_state !== item.my_membership_state) {
          location.reload();
        }
      } catch (error) {
        if (error.status === 404) location.reload();
      }
    });
  }

  contributeForm?.addEventListener("submit", async e => {
    e.preventDefault();
    if (!remote) {
      if (getRequestedIds().has(item.id)) return;
      addRequestedId(item.id);
      syncActionState();
      return;
    }
    if (!auth.isLoggedIn()) {
      window.location.href = signInUrl;
      return;
    }
    if (contributeBtn.disabled || !item.can_apply) return;

    contributeBtn.disabled = true;
    try {
      const result = await listingRequest(`/${item.id}/contribute`, {
        method: "POST",
        body: { role: roleSelect.disabled ? "" : roleSelect.value, note: noteInput.value }
      });
      item.application_status = result.status === "sent" ? "pending" : result.status;
      item.my_membership_state = null;
      item.can_apply = false;
      if (noteInput) noteInput.value = "";
      syncActionState();
      applicationTab.focus();
    } catch (error) {
      statusText.textContent = error.message;
      contributeBtn.disabled = false;
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  window.UniForgeData.setupMobileNav();
  window.UniForgeData.setupFooterYear();
  renderProjectDetail();
});

function setupOwnerInlineEditing(item, helpers) {
  const { escapeHTML, listingRequest, renderTechTags, refreshPinnedLinks } = helpers;
  const isProject = item.type === "project";
  const uniSelect = document.getElementById("owner-input-uni");
  const techGroup = document.getElementById("owner-input-tech");
  const rolesGroup = document.getElementById("owner-input-roles");
  const editBtn = document.getElementById("owner-edit-btn");
  const editActions = document.getElementById("owner-edit-actions");
  const cancelAllBtn = document.getElementById("owner-cancel-all-btn");
  const saveAllBtn = document.getElementById("owner-save-all-btn");
  const errBanner = document.getElementById("owner-edit-error");
  const deleteBtn = document.getElementById("owner-delete-btn");
  const syncGithubBtn = document.getElementById("btn-sync-github-tech");
  const syncStatusEl = document.getElementById("tech-sync-status");

  const titleEl = document.getElementById("project-title");
  const summaryEl = document.getElementById("project-summary");
  const overviewEl = document.getElementById("project-overview");
  const techEl = document.getElementById("project-tech");
  const rolesEl = document.getElementById("project-roles");

  const titleInput = document.getElementById("owner-input-title");
  const descInput = document.getElementById("owner-input-desc");
  const githubInput = document.getElementById("owner-input-github");
  const overviewInput = document.getElementById("owner-input-overview");

  const editorIds = [
    "owner-editor-title",
    "owner-editor-desc",
    "owner-editor-uni",
    "owner-editor-overview",
    "owner-editor-tech",
    ...(isProject ? ["owner-editor-github"] : ["owner-editor-roles"])
  ];

  if (editBtn) {
    editBtn.textContent = isProject ? "Edit Project" : "Edit Event";
    editBtn.classList.remove("hidden");
  }
  deleteBtn?.classList.remove("hidden");
  if (isProject) {
    syncGithubBtn?.classList.toggle("hidden", !item.github);
  }

  if (window.UniForgeCatalog) {
    window.UniForgeCatalog.loadOptions().then(opts => {
      window.UniForgeCatalog.populateSelect(uniSelect, opts.universities, {
        placeholder: "Select university",
        currentValue: item.uni
      });
      window.UniForgeCatalog.populateChoiceChips(techGroup, opts.tech_stack, item.tech || [], {
        searchPlaceholder: "Search technologies..."
      });
      if (!isProject) {
        window.UniForgeCatalog.populateChoiceChips(rolesGroup, opts.roles, item.roles || [], {
          searchPlaceholder: "Search roles..."
        });
      }
    });
  }

  const getChecked = el =>
    Array.from(el?.querySelectorAll('input[type="checkbox"]:checked') || []).map(cb => cb.value);
  const setChecked = (el, values) => {
    const selected = new Set(values || []);
    el?.querySelectorAll('input[type="checkbox"]').forEach(cb => {
      cb.checked = selected.has(cb.value);
    });
  };

  function setError(msg) {
    if (!errBanner) return;
    errBanner.textContent = msg || "";
    errBanner.classList.toggle("hidden", !msg);
  }

  function enterOwnerEditMode() {
    setError("");
    if (titleInput) titleInput.value = item.title || "";
    if (descInput) descInput.value = item.desc || "";
    if (uniSelect) uniSelect.value = item.uni || "";
    if (githubInput) githubInput.value = item.github || "";
    if (overviewInput) overviewInput.value = item.overview || item.desc || "";
    setChecked(techGroup, item.tech || []);
    if (!isProject) setChecked(rolesGroup, item.roles || []);

    editBtn?.classList.add("hidden");
    [titleEl, summaryEl, overviewEl, techEl, rolesEl].forEach(el => el?.classList.add("hidden"));
    editorIds.forEach(id => document.getElementById(id)?.classList.remove("hidden"));
    editActions?.classList.remove("hidden");
    titleInput?.focus();
  }

  function exitOwnerEditMode() {
    setError("");
    editorIds.forEach(id => document.getElementById(id)?.classList.add("hidden"));
    editActions?.classList.add("hidden");
    [titleEl, summaryEl, overviewEl, techEl, rolesEl, editBtn].forEach(el => el?.classList.remove("hidden"));
  }

  async function saveAllOwnerFields() {
    setError("");
    const title = titleInput?.value.trim() || "";
    const desc = descInput?.value.trim() || "";
    const uni = uniSelect?.value || "";
    const overview = overviewInput?.value.trim() || "";
    const tech = getChecked(techGroup);

    if (title.length < 2) {
      setError("Title must be at least 2 characters.");
      return;
    }
    if (desc.length < 5) {
      setError("Short summary must be at least 5 characters.");
      return;
    }
    if (!uni) {
      setError("Please select a university.");
      return;
    }
    if (tech.length === 0) {
      setError("Select at least one technology.");
      return;
    }

    const body = { title, desc, uni, overview: overview || desc, tech };
    if (isProject) {
      body.github = githubInput?.value.trim() || "";
    } else {
      const roles = getChecked(rolesGroup);
      if (roles.length === 0) {
        setError("Select at least one role needed.");
        return;
      }
      body.roles = roles;
    }

    if (saveAllBtn) saveAllBtn.disabled = true;
    try {
      const saved = await listingRequest(`/${item.id}`, { method: "PUT", body });
      Object.assign(item, saved);
      refreshPinnedLinks();

      document.title = `${saved.title} — UniForge`;
      if (titleEl) titleEl.textContent = saved.title;
      renderTitleHistory(document.getElementById("project-title-history"), saved.previous_titles);
      if (summaryEl) summaryEl.textContent = saved.desc;
      document.getElementById("project-uni").textContent = saved.uni;
      if (overviewEl) overviewEl.textContent = saved.overview || saved.desc;
      renderTechTags(saved.tech);

      if (!isProject && rolesEl) {
        rolesEl.innerHTML = (saved.roles || [])
          .map(r => `<span class="hf-tag hf-tag-role">${escapeHTML(r)}</span>`)
          .join("");
      }

      const existingExtra = document.getElementById("project-extra-info");
      if (existingExtra && isProject) {
        const oldLink = existingExtra.querySelector("a");
        if (oldLink) oldLink.remove();
        if (saved.github) {
          try {
            const url = new URL(saved.github);
            if (url.protocol === "https:") {
              const link = document.createElement("a");
              link.href = url.href;
              link.textContent = "View on GitHub ↗";
              link.target = "_blank";
              link.rel = "noopener noreferrer";
              existingExtra.appendChild(link);
            }
          } catch {
            // Ignore
          }
        }
        syncGithubBtn?.classList.toggle("hidden", !saved.github);
        setChecked(techGroup, saved.tech || []);
      }

      exitOwnerEditMode();
    } catch (error) {
      setError(error.message || "Could not update listing.");
    } finally {
      if (saveAllBtn) saveAllBtn.disabled = false;
    }
  }

  editBtn?.addEventListener("click", enterOwnerEditMode);
  cancelAllBtn?.addEventListener("click", exitOwnerEditMode);
  saveAllBtn?.addEventListener("click", saveAllOwnerFields);

  syncGithubBtn?.addEventListener("click", async () => {
    if (!item.github || syncGithubBtn.disabled) return;
    syncGithubBtn.disabled = true;
    if (syncStatusEl) {
      syncStatusEl.textContent = "Analyzing GitHub repository...";
      syncStatusEl.classList.remove("hidden");
    }
    try {
      const extracted = await listingRequest("/extract-tech", {
        method: "POST",
        body: { github: item.github }
      });
      const detected = extracted.tech || [];
      if (detected.length === 0) {
        if (syncStatusEl) syncStatusEl.textContent = extracted.message || "No technologies detected from GitHub.";
        return;
      }
      const merged = [...new Set([...(item.tech || []), ...detected])];
      const saved = await listingRequest(`/${item.id}`, {
        method: "PUT",
        body: { tech: merged }
      });
      Object.assign(item, saved);
      renderTechTags(saved.tech);
      setChecked(techGroup, saved.tech || []);
      if (syncStatusEl) syncStatusEl.textContent = extracted.message || `Synced ${detected.length} technologies from GitHub.`;
    } catch (error) {
      if (syncStatusEl) syncStatusEl.textContent = error.message || "Failed to sync from GitHub.";
    } finally {
      syncGithubBtn.disabled = false;
    }
  });

  deleteBtn?.addEventListener("click", async () => {
    if (!confirm(`Delete "${item.title}"? This action cannot be undone.`)) return;
    deleteBtn.disabled = true;
    try {
      await listingRequest(`/${item.id}`, { method: "DELETE" });
      window.location.href = "explore.html";
    } catch (error) {
      alert(error.message || "Could not delete listing.");
      deleteBtn.disabled = false;
    }
  });
}

window.addEventListener("pageshow", event => {
  if (event.persisted && new URLSearchParams(location.search).get("source") === "server") {
    location.reload();
  }
});

function setupProjectPinnedLinks(item, canEdit, listingRequest) {
  const section = document.getElementById("project-pinned-links");
  const list = document.getElementById("project-link-list");
  const empty = document.getElementById("project-link-empty");
  const edit = document.getElementById("project-edit-links");
  const form = document.getElementById("project-link-form");
  const feedback = document.getElementById("project-link-feedback");
  const fields = { github: "GitHub", figma: "Figma", docs: "Documents" };
  let links = { github: item.github, ...item.pinned_links };

  function render() {
    list.replaceChildren();
    for (const [key, label] of Object.entries(fields)) {
      if (!links[key]) continue;
      let url;
      try {
        url = new URL(links[key]);
      } catch {
        continue;
      }
      if (url.protocol !== "https:" || url.username || url.password) continue;
      if (key === "github" && !["github.com", "www.github.com"].includes(url.hostname)) continue;
      const link = document.createElement("a");
      link.className = "btn btn-secondary";
      link.href = url.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = `${label} ↗`;
      list.append(link);
    }
    const hasLinks = list.childElementCount > 0;
    empty.hidden = hasLinks;
    section.hidden = !canEdit && !hasLinks;
  }

  render();
  if (!canEdit) return;
  edit.hidden = false;
  edit.addEventListener("click", () => {
    for (const key of Object.keys(fields)) form.elements.namedItem(key).value = links[key] || "";
    feedback.textContent = "";
    form.hidden = false;
    edit.hidden = true;
    form.elements.namedItem("github").focus();
  });

  function closeEditor() {
    form.hidden = true;
    edit.hidden = false;
    edit.focus();
  }

  document.getElementById("project-cancel-links").addEventListener("click", closeEditor);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    for (const control of form.elements) control.disabled = true;
    feedback.textContent = "";
    try {
      links = await listingRequest(`/${item.id}/pinned-links`, { method: "PUT", body: values });
      if (item.github !== links.github && item.type === "project") {
        location.reload();
        return;
      }
      item.pinned_links = { figma: links.figma, docs: links.docs };
      item.github = links.github;
      render();
      closeEditor();
      feedback.textContent = "Links saved.";
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      for (const control of form.elements) control.disabled = false;
    }
  });
  return () => {
    links = { ...links, github: item.github };
    render();
  };
}

function setupProjectApplications(item, listingRequest, refreshTeam) {
  const list = document.getElementById("project-review-list");
  const count = document.getElementById("project-review-count");
  const feedback = document.getElementById("project-review-feedback");
  const endpoint = `/${item.id}/applications`;
  let reviewing = false;
  let loading = false;

  function renderApplication(application) {
    const row = document.createElement("li");
    const details = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = application.full_name;
    const role = document.createElement("p");
    role.className = "project-member-role";
    role.textContent = [application.role, application.university].filter(Boolean).join(" · ");
    details.append(name, role);
    if (application.note) {
      const note = document.createElement("p");
      note.className = "project-application-note";
      note.textContent = application.note;
      details.append(note);
    }

    const actions = document.createElement("div");
    actions.className = "project-review-actions";
    for (const [status, label] of [["accepted", "Accept"], ["rejected", "Decline"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = status === "accepted" ? "btn btn-primary" : "btn btn-secondary";
      button.textContent = label;
      button.setAttribute("aria-label", `${label} application from ${application.full_name}`);
      button.addEventListener("click", () => reviewApplication(application, status));
      actions.append(button);
    }
    row.append(details, actions);
    return row;
  }

  async function loadApplications() {
    if (loading || reviewing) return;
    loading = true;
    feedback.textContent = "Loading applications…";
    list.replaceChildren();
    try {
      const applications = await listingRequest(`${endpoint}?pending_only=true`);
      list.replaceChildren(...applications.map(renderApplication));
      count.textContent = applications.length ? `Pending applications: ${applications.length}` : "No pending applications.";
      feedback.textContent = "";
    } catch (error) {
      count.textContent = "";
      feedback.textContent = error.message;
    } finally {
      loading = false;
    }
  }

  async function reviewApplication(application, status) {
    if (reviewing) return;
    reviewing = true;
    for (const button of list.querySelectorAll("button")) button.disabled = true;
    feedback.textContent = "";
    let message;
    try {
      await listingRequest(`${endpoint}/${application.id}`, {
        method: "PATCH",
        body: { status, expected_created_at: application.created_at }
      });
      message = status === "accepted" ? "Application accepted." : "Application declined.";
      if (status === "accepted") {
        try {
          await refreshTeam();
        } catch (error) {
          message += ` Could not refresh the team. ${error.message}`;
        }
      }
    } catch (error) {
      message = error.message;
    } finally {
      reviewing = false;
    }

    await loadApplications();
    feedback.textContent = [message, feedback.textContent].filter(Boolean).join(" ");
  }

  return loadApplications;
}

const PROJECT_AVATAR_COLORS = ["#2455a3", "#7b388e", "#17643f", "#8d431d", "#a13359", "#126771", "#4952a3"];

function createProjectAvatar(fullName, userId, profileUrl, label, avatarUrl) {
  const avatar = document.createElement(profileUrl ? "a" : "span");
  avatar.className = "project-avatar";
  if (profileUrl) {
    avatar.href = profileUrl;
    avatar.setAttribute("aria-label", label);
  } else {
    avatar.setAttribute("aria-hidden", "true");
  }
  avatar.textContent = fullName.trim().split(/\s+/).slice(0, 2)
    .map(part => Array.from(part)[0]).join("").toLocaleUpperCase();
  try {
    const saved = window.UniForgeAuth.resolveAvatarUrl(avatarUrl) ||
      localStorage.getItem(`uniforge-demo-avatar:user-${userId}`);
    if (/^data:image\/(?:png|jpeg|webp);base64,/.test(saved || "")) {
      const image = document.createElement("img");
      image.alt = "";
      image.src = saved;
      avatar.replaceChildren(image);
    }
  } catch {
    // The initials remain available when local storage is disabled.
  }
  return avatar;
}

function createProjectMemberRow(fullName, teamRole, accessLabel, profileUrl, self = false, member) {
  const row = document.createElement("li");
  row.classList.toggle("project-member-self", self);
  const color = PROJECT_AVATAR_COLORS[(member?.user_id ?? 0) % PROJECT_AVATAR_COLORS.length];
  row.style.setProperty("--project-avatar-color", color);
  row.append(createProjectAvatar(member?.full_name ?? fullName, member?.user_id, profileUrl, `Actions for ${fullName}`, member?.avatar_url));
  const details = document.createElement("div");
  details.className = "project-member-details";
  const name = document.createElement(profileUrl ? "a" : "strong");
  name.textContent = fullName;
  if (profileUrl) {
    name.href = profileUrl;
    name.className = "project-member-link";
  }
  details.append(name);
  row.append(details);

  if (accessLabel) {
    const badge = document.createElement("span");
    badge.className = "project-member-badge";
    badge.textContent = accessLabel;
    row.append(badge);
  }
  if (teamRole) {
    const role = document.createElement("span");
    role.className = "project-member-role";
    role.textContent = teamRole;
    details.append(role);
  }

  return row;
}
