function setupProjectChat(listingId, listingRequest) {
  const section = document.getElementById("project-chat");
  const panel = section.closest("[data-project-section]");
  const list = document.getElementById("chat-messages");
  const feedback = document.getElementById("chat-feedback");
  const older = document.getElementById("chat-older");
  const form = document.getElementById("chat-form");
  const body = document.getElementById("chat-body");
  const submit = document.getElementById("chat-send-btn") || form.querySelector('[type="submit"]');
  const fileInput = document.getElementById("chat-file-input");
  const attachBtn = document.getElementById("chat-attach-btn");
  const voiceBtn = document.getElementById("chat-voice-btn");
  const pendingBar = document.getElementById("chat-pending-files");
  const idleBar = document.getElementById("chat-idle-bar");
  const recBar = document.getElementById("chat-recording-bar");
  const recTimerEl = document.getElementById("chat-rec-timer");
  const recWaveEl = document.getElementById("chat-rec-wave");
  const recCancelBtn = document.getElementById("chat-rec-cancel");
  const recSendBtn = document.getElementById("chat-rec-send");
  const endpoint = `/${listingId}/messages`;

  const auth = window.UniForgeAuth;
  const currentUserId = auth?.getUser()?.id ?? null;
  const blobUrlCache = new Map();
  let pendingFiles = [];
  const replyDraft = document.getElementById("chat-reply-draft");
  const replyAuthor = document.getElementById("chat-reply-author");
  const replyExcerpt = document.getElementById("chat-reply-excerpt");
  const clearReply = document.getElementById("chat-clear-reply");
  const unreadBadge = document.getElementById("chat-unread");
  const tools = document.getElementById("chat-tools");
  const clearChat = document.getElementById("chat-clear");
  const messageMenu = document.getElementById("chat-message-menu");
  const replyAction = document.getElementById("chat-reply-action");
  const deleteMe = document.getElementById("chat-delete-me");
  const deleteEveryone = document.getElementById("chat-delete-everyone");
  const selectionBar = document.getElementById("chat-selection-bar");
  const selectionCount = document.getElementById("chat-selection-count");
  const bulkDeleteMe = document.getElementById("chat-bulk-delete-me");
  const bulkCopy = document.getElementById("chat-bulk-copy");
  const bulkDeleteEveryone = document.getElementById("chat-bulk-delete-everyone");
  const cancelSelection = document.getElementById("chat-cancel-selection");
  const searchDialog = document.getElementById("chat-search-dialog");
  const searchTitle = document.getElementById("chat-search-title");
  const searchForm = document.getElementById("chat-search-form");
  const searchInput = document.getElementById("chat-search-input");
  const searchFeedback = document.getElementById("chat-search-feedback");
  const searchResults = document.getElementById("chat-search-results");
  const searchOlder = document.getElementById("chat-search-older");
  const viewerId = currentUserId;
  let firstId;
  let lastId;
  let loading = false;
  let revoked = false;
  let activeVoiceAudio = null;

  // Voice recording state
  let mediaRecorder = null;
  let recStream = null;
  let recChunks = [];
  let recStartTime = 0;
  let recTimerId = null;
  let recAnimId = null;
  let recAudioCtx = null;
  let recShouldSend = false;

  const WAVE_HEIGHTS = [28, 52, 76, 40, 88, 64, 34, 92, 72, 46, 82, 58, 96, 44, 70, 86, 38, 62, 78, 50, 84, 68, 42, 74, 56, 36, 66, 48];

  function userHue(userId) {
    return Math.round((Number(userId || 1) * 137.508) % 360);
  }

  function initialsFor(name) {
    const parts = String(name || "S").trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return (parts[0] || "S").slice(0, 2).toUpperCase();
  }

  function formatSize(bytes) {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function formatDuration(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function getAuthToken() {
    if (auth?.getToken) return auth.getToken();
    try {
      return localStorage.getItem("uniforge_auth_token") || "";
    } catch {
      return "";
    }
  }

  function resolveApiRoot() {
    if (auth?.API_BASE) return auth.API_BASE;
    const { protocol, hostname, port, origin } = window.location;
    if (protocol === "file:" || ((hostname === "localhost" || hostname === "127.0.0.1") && ["3000", "5500"].includes(port))) {
      return "http://127.0.0.1:8000";
    }
    return origin;
  }

  async function fetchAttachmentBlobUrl(att) {
    if (blobUrlCache.has(att.id)) {
      return blobUrlCache.get(att.id);
    }
    const headers = {};
    const token = getAuthToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    const fullUrl = att.url.startsWith("http") ? att.url : `${resolveApiRoot()}${att.url}`;
    const res = await fetch(fullUrl, { headers });
    if (!res.ok) throw new Error(`Failed to load ${att.original_name}`);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    blobUrlCache.set(att.id, objectUrl);
    return objectUrl;
  }

  let followSentMessage = false;
  let seekUnread = false;
  let lastMarked = 0;
  let marking = false;
  let unreadRequest = 0;
  let readByOthersThrough = 0;
  let replyToId = null;
  let selectedMessage;
  let selecting = false;
  let deletingSelection = false;
  const selection = new Map();
  const maxSelection = 100;
  let clearedThrough = 0;
  const removedIds = new Set();
  let searchFiles = false;
  let searchBefore;
  let searchTerm = "";
  let searchRequest = 0;

  function isRemoved(id) {
    return id <= clearedThrough || removedIds.has(id);
  }

  function syncSelectionRow(row) {
    const checkbox = row.querySelector(".chat-message-select");
    const checked = selection.has(Number(row.dataset.messageId));
    checkbox.hidden = !selecting;
    checkbox.checked = checked;
    checkbox.disabled = deletingSelection;
    row.classList.toggle("chat-message-selectable", selecting);
    row.classList.toggle("chat-message-selected", selecting && checked);
  }

  function syncSelection() {
    const count = selection.size;
    selectionBar.hidden = !selecting;
    selectionCount.textContent = `${count} selected`;
    bulkCopy.disabled = deletingSelection || !count;
    bulkDeleteMe.disabled = deletingSelection || !count;
    bulkDeleteEveryone.hidden = !count || includesTeammateMessage();
    bulkDeleteEveryone.disabled = deletingSelection;
    cancelSelection.disabled = deletingSelection;
    for (const row of section.querySelectorAll("[data-message-id]")) syncSelectionRow(row);
  }

  function includesTeammateMessage() {
    return [...selection.values()].some(message => message.user_id !== viewerId);
  }

  function toggleSelected(message) {
    if (deletingSelection || isRemoved(message.id)) return;
    if (selection.has(message.id)) selection.delete(message.id);
    else if (selection.size < maxSelection) selection.set(message.id, message);
    else feedback.textContent = `Select up to ${maxSelection} messages at a time.`;
    syncSelection();
  }

  function stopSelection() {
    selection.clear();
    selecting = false;
    syncSelection();
  }

  function startSelection() {
    tools.open = false;
    selecting = true;
    syncSelection();
  }

  function applyVisibility() {
    for (const row of section.querySelectorAll("[data-message-id]")) {
      if (isRemoved(Number(row.dataset.messageId))) row.remove();
    }
    for (const quote of section.querySelectorAll("[data-reply-id]")) {
      if (isRemoved(Number(quote.dataset.replyId))) quote.remove();
    }
    if (replyToId !== null && isRemoved(replyToId)) resetReply();
    if (messageMenu.open && selectedMessage && isRemoved(selectedMessage.id)) messageMenu.close();
    let selectionChanged = false;
    for (const id of selection.keys()) {
      if (isRemoved(id)) selectionChanged = selection.delete(id) || selectionChanged;
    }
    if (selectionChanged) syncSelection();
    firstId = list.firstElementChild ? Number(list.firstElementChild.dataset.messageId) : undefined;
    if (!firstId) older.classList.add("hidden");
  }

  document.getElementById("chat-select-messages").addEventListener("click", () => {
    startSelection();
    list.querySelector(".chat-message-select")?.focus();
  });
  document.getElementById("chat-select-message").addEventListener("click", () => {
    if (!selectedMessage || revoked) return;
    const message = selectedMessage;
    messageMenu.close();
    if (searchDialog.open) searchDialog.close();
    startSelection();
    if (!selection.has(message.id)) toggleSelected(message);
    const row = list.querySelector(`[data-message-id="${message.id}"]`);
    (row?.querySelector(".chat-message-select") || cancelSelection).focus();
  });
  cancelSelection.addEventListener("click", () => {
    stopSelection();
    tools.querySelector("summary").focus();
  });

  async function copyMessages(messages) {
    const ordered = [...messages].sort((first, second) => first.id - second.id);
    const text = ordered.map(message => [message.body, message.attachments?.map(attachment => attachment.original_name).join(", ")].filter(Boolean).join("\n"))
      .join("\n\n");
    const status = searchDialog.open ? searchFeedback : feedback;
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = ordered.length === 1 ? "Message copied." : `${ordered.length} messages copied.`;
    } catch {
      status.textContent = "Could not copy to the clipboard.";
    }
  }

  document.getElementById("chat-copy-message").addEventListener("click", () => {
    if (!selectedMessage || isRemoved(selectedMessage.id)) return;
    copyMessages([selectedMessage]);
    messageMenu.close();
  });
  bulkCopy.addEventListener("click", () => {
    if (selection.size && !deletingSelection) copyMessages(selection.values());
  });

  async function deleteSelection(scope) {
    if (!selection.size || deletingSelection || revoked) return;
    if (scope === "everyone" && (includesTeammateMessage() ||
        !confirm(`Delete ${selection.size} selected messages for everyone?`))) return;
    const messageIds = [...selection.keys()];
    deletingSelection = true;
    feedback.textContent = "";
    syncSelection();
    try {
      await listingRequest(`${endpoint}/bulk-delete`, {
        method: "POST", body: { message_ids: messageIds, scope }
      });
      for (const id of messageIds) removedIds.add(id);
      stopSelection();
      applyVisibility();
      tools.querySelector("summary").focus();
      updateUnreadBadge().catch(showError);
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      deletingSelection = false;
      syncSelection();
    }
  }
  bulkDeleteMe.addEventListener("click", () => deleteSelection("me"));
  bulkDeleteEveryone.addEventListener("click", () => deleteSelection("everyone"));

  function resetReply() {
    replyToId = null;
    replyDraft.hidden = true;
    replyAuthor.textContent = "";
    replyExcerpt.textContent = "";
  }

  replyAction.addEventListener("click", () => {
    if (!selectedMessage || submit.disabled || revoked) return;
    const message = selectedMessage;
    const author = message.user_id === viewerId ? "You" : message.full_name;
    replyToId = message.id;
    replyAuthor.textContent = `Replying to ${author}`;
    replyExcerpt.textContent = message.body || message.attachments?.map(attachment => attachment.original_name).join(", ");
    messageMenu.close();
    if (searchDialog.open) searchDialog.close();
    replyDraft.hidden = false;
    body.focus();
  });

  async function deleteMessage(scope) {
    if (!selectedMessage || revoked || deleteMe.disabled) return;
    if (scope === "everyone" && !confirm("Delete this message for everyone?")) return;
    const id = selectedMessage.id;
    deleteMe.disabled = true;
    deleteEveryone.disabled = true;
    try {
      await listingRequest(`${endpoint}/${id}?scope=${scope}`, { method: "DELETE" });
      removedIds.add(id);
      applyVisibility();
      updateUnreadBadge().catch(showError);
    } catch (error) {
      messageMenu.close();
      (searchDialog.open ? searchFeedback : feedback).textContent = error.message;
    } finally {
      deleteMe.disabled = false;
      deleteEveryone.disabled = false;
    }
  }
  deleteMe.addEventListener("click", () => deleteMessage("me"));
  deleteEveryone.addEventListener("click", () => deleteMessage("everyone"));

  clearChat.addEventListener("click", async () => {
    tools.open = false;
    if (!confirm("Clear the current chat history for you?")) return;
    clearChat.disabled = true;
    try {
      const result = await listingRequest(endpoint, { method: "DELETE" });
      clearedThrough = Math.max(clearedThrough, result.cleared_through);
      applyVisibility();
      feedback.textContent = "Chat cleared for you.";
      updateUnreadBadge().catch(showError);
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      clearChat.disabled = false;
    }
  });

  async function searchMessages(more = false) {
    const request = ++searchRequest;
    if (!more) {
      searchTerm = searchInput.value.trim();
      searchBefore = undefined;
      searchResults.replaceChildren();
    }
    searchFeedback.textContent = "Searching…";
    searchOlder.hidden = true;
    const query = new URLSearchParams({ q: searchTerm, files_only: String(searchFiles) });
    if (more && searchBefore) query.set("before", searchBefore);
    try {
      const messages = await listingRequest(`${endpoint}?${query}`);
      if (request !== searchRequest || !searchDialog.open) return;
      searchBefore = messages[0]?.id;
      searchResults.append(...messages.reverse().filter(message => !isRemoved(message.id)).map(renderMessage));
      applyVisibility();
      searchOlder.hidden = messages.length < 50;
      searchFeedback.textContent = searchResults.childElementCount ? "" : "No matches found.";
    } catch (error) {
      if (request === searchRequest) searchFeedback.textContent = error.message;
    }
  }

  function openSearch(filesOnly) {
    tools.open = false;
    searchFiles = filesOnly;
    searchTitle.textContent = filesOnly ? "Find Files" : "Search Messages";
    searchInput.placeholder = filesOnly ? "Search by filename…" : "Search messages and filenames…";
    searchInput.value = "";
    searchResults.replaceChildren();
    searchFeedback.textContent = "";
    searchOlder.hidden = true;
    searchDialog.showModal();
    searchInput.focus();
    if (filesOnly) searchMessages();
  }

  document.getElementById("chat-search").addEventListener("click", () => openSearch(false));
  document.getElementById("chat-files").addEventListener("click", () => openSearch(true));
  searchForm.addEventListener("submit", event => {
    event.preventDefault();
    searchMessages();
  });
  searchOlder.addEventListener("click", () => searchMessages(true));
  searchDialog.addEventListener("close", () => {
    searchRequest++;
    searchResults.replaceChildren();
  });
  document.addEventListener("click", event => {
    if (tools.open && !tools.contains(event.target)) tools.open = false;
  });
  tools.addEventListener("keydown", event => {
    if (event.key === "Escape" && tools.open) {
      tools.open = false;
      tools.querySelector("summary").focus();
    }
  });

  clearReply.addEventListener("click", () => {
    resetReply();
    body.focus();
  });

  function updateReceipt(receipt, messageId) {
    const read = messageId <= readByOthersThrough;
    const label = read ? "Read by a teammate" : "Sent";
    receipt.classList.toggle("chat-receipt-read", read);
    receipt.setAttribute("aria-label", label);
    receipt.title = label;
  }

  async function updateUnreadBadge() {
    const requestId = ++unreadRequest;
    let visibleFrom = replyToId || Infinity;
    for (const id of selection.keys()) visibleFrom = Math.min(visibleFrom, id);
    for (const node of section.querySelectorAll("[data-message-id], [data-reply-id]")) {
      visibleFrom = Math.min(visibleFrom, Number(node.dataset.messageId || node.dataset.replyId));
    }
    const query = Number.isFinite(visibleFrom) ? `?visible_from=${visibleFrom}` : "";
    const unread = await listingRequest(`${endpoint}/unread${query}`);
    if (requestId === unreadRequest) {
      clearedThrough = Math.max(clearedThrough, unread.cleared_through || 0);
      for (const id of unread.removed_ids || []) removedIds.add(id);
      applyVisibility();
      unreadBadge.hidden = unread.count === 0;
      unreadBadge.textContent = unread.count ? ` (${unread.count})` : "";
      const readThrough = unread.read_by_others_through || 0;
      if (readThrough > readByOthersThrough) {
        readByOthersThrough = readThrough;
        for (const receipt of section.querySelectorAll(".chat-receipt:not(.chat-receipt-read)")) {
          updateReceipt(receipt, Number(receipt.closest(".chat-message").dataset.messageId));
        }
      }
    }
    return unread;
  }

  async function markVisibleMessages() {
    if (panel.hidden || document.hidden || loading || marking || revoked || seekUnread ||
        searchDialog.open || messageMenu.open) return;
    const bounds = list.getBoundingClientRect();
    const visibleTop = Math.max(0, bounds.top);
    const visibleBottom = Math.min(window.innerHeight, bounds.bottom);
    if (visibleTop >= visibleBottom) return;
    let row = list.lastElementChild;
    while (row) {
      const position = row.getBoundingClientRect();
      if (position.top < visibleBottom && position.bottom > visibleTop) break;
      row = row.previousElementSibling;
    }
    const messageId = Number(row?.dataset.messageId);
    if (!(messageId > lastMarked)) return;
    marking = true;
    try {
      await listingRequest(`${endpoint}/read`, { method: "PUT", body: { message_id: messageId } });
      lastMarked = messageId;
      await updateUnreadBadge();
    } catch (error) {
      showError(error);
    } finally {
      marking = false;
    }
  }

  function showError(error) {
    if ([401, 403, 404].includes(error.status)) {
      revoked = true;
      section.classList.add("hidden");
      list.replaceChildren();
      body.value = "";
      location.reload();
      return;
    }
    feedback.textContent = error.message;
  }

  function buildAvatar(message, hue) {
    const wrap = document.createElement("a");
    wrap.className = "chat-avatar";
    wrap.style.backgroundColor = `hsl(${hue}, 68%, 42%)`;

    const resolved = auth?.resolveAvatarUrl ? auth.resolveAvatarUrl(message.avatar_url) : message.avatar_url;
    if (resolved) {
      const img = document.createElement("img");
      img.src = resolved;
      img.alt = message.full_name || "Member";
      img.addEventListener("error", () => {
        img.remove();
        wrap.textContent = initialsFor(message.full_name);
      });
      wrap.appendChild(img);
    } else {
      wrap.textContent = initialsFor(message.full_name);
    }
    return wrap;
  }

  function buildVoicePlayer(att, objectUrl) {
    const wrap = document.createElement("div");
    wrap.className = "voice-player";

    const audio = new Audio(objectUrl);
    audio.preload = "metadata";

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "voice-play-btn";
    playBtn.setAttribute("aria-label", "Play voice message");
    playBtn.textContent = "▶";

    const center = document.createElement("div");
    center.className = "voice-center";

    const wave = document.createElement("div");
    wave.className = "voice-waveform";
    wave.setAttribute("role", "slider");
    wave.setAttribute("aria-label", "Audio progress");
    wave.setAttribute("tabindex", "0");

    const bars = WAVE_HEIGHTS.map(h => {
      const bar = document.createElement("span");
      bar.className = "voice-wave-bar";
      bar.style.height = `${h}%`;
      wave.appendChild(bar);
      return bar;
    });

    const footer = document.createElement("div");
    footer.className = "voice-meta-row";

    const timeLabel = document.createElement("span");
    timeLabel.className = "voice-duration";
    timeLabel.textContent = "0:00";

    const controlsRight = document.createElement("span");
    controlsRight.className = "voice-controls-right";

    const speedBtn = document.createElement("button");
    speedBtn.type = "button";
    speedBtn.className = "voice-speed-btn";
    speedBtn.textContent = "1x";
    const speeds = [1, 1.5, 2];
    let speedIdx = 0;

    const dlLink = document.createElement("a");
    dlLink.href = objectUrl;
    dlLink.download = att.original_name;
    dlLink.className = "voice-dl-link";
    dlLink.title = `Download ${att.original_name}`;
    dlLink.textContent = "⬇";

    controlsRight.append(speedBtn, dlLink);
    footer.append(timeLabel, controlsRight);
    center.append(wave, footer);
    wrap.append(playBtn, center);

    function syncProgress() {
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
      const cur = audio.currentTime || 0;
      const ratio = dur > 0 ? Math.min(1, cur / dur) : 0;
      const litCount = Math.round(ratio * bars.length);
      bars.forEach((b, i) => b.classList.toggle("played", i < litCount));
      timeLabel.textContent = dur > 0
        ? (audio.paused && cur === 0 ? formatDuration(dur) : `${formatDuration(cur)} / ${formatDuration(dur)}`)
        : formatDuration(cur);
    }

    audio.addEventListener("loadedmetadata", syncProgress);
    audio.addEventListener("timeupdate", syncProgress);
    audio.addEventListener("play", () => {
      if (activeVoiceAudio && activeVoiceAudio !== audio) {
        activeVoiceAudio.pause();
      }
      activeVoiceAudio = audio;
      playBtn.textContent = "⏸";
      playBtn.setAttribute("aria-label", "Pause voice message");
    });
    audio.addEventListener("pause", () => {
      playBtn.textContent = "▶";
      playBtn.setAttribute("aria-label", "Play voice message");
    });
    audio.addEventListener("ended", () => {
      playBtn.textContent = "▶";
      audio.currentTime = 0;
      syncProgress();
    });

    playBtn.addEventListener("click", () => {
      if (audio.paused) {
        audio.play().catch(() => {});
      } else {
        audio.pause();
      }
    });

    speedBtn.addEventListener("click", () => {
      speedIdx = (speedIdx + 1) % speeds.length;
      const nextSpeed = speeds[speedIdx];
      audio.playbackRate = nextSpeed;
      speedBtn.textContent = `${nextSpeed}x`;
    });

    wave.addEventListener("click", e => {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
      const rect = wave.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      audio.currentTime = ratio * audio.duration;
      syncProgress();
    });

    return wrap;
  }

  function buildAttachmentNode(att) {
    const card = document.createElement("div");
    card.className = `chat-attachment chat-attachment-${att.media_kind}`;

    const loadingLabel = document.createElement("span");
    loadingLabel.className = "chat-attachment-loading";
    loadingLabel.textContent = `Decrypting ${att.original_name}...`;
    card.appendChild(loadingLabel);

    fetchAttachmentBlobUrl(att)
      .then(objectUrl => {
        card.replaceChildren();

        if (att.media_kind === "audio") {
          card.appendChild(buildVoicePlayer(att, objectUrl));
          return;
        }

        if (att.media_kind === "image") {
          const img = document.createElement("img");
          img.src = objectUrl;
          img.alt = att.original_name;
          img.className = "chat-media-image";
          card.appendChild(img);
        } else if (att.media_kind === "video") {
          const video = document.createElement("video");
          video.src = objectUrl;
          video.controls = true;
          video.preload = "metadata";
          video.className = "chat-media-video";
          card.appendChild(video);
        }

        const metaRow = document.createElement("div");
        metaRow.className = att.media_kind === "file" ? "chat-file-card" : "chat-attachment-meta";
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = att.original_name;
        link.className = "chat-file-download";
        link.textContent = att.media_kind === "file"
          ? `📄 ${att.original_name} (${formatSize(att.size_bytes)})`
          : `${att.original_name} (${formatSize(att.size_bytes)})`;
        metaRow.appendChild(link);
        card.appendChild(metaRow);
      })
      .catch(() => {
        loadingLabel.textContent = `Could not load ${att.original_name}`;
      });

    return card;
  }

  function renderMessage(message) {
    const hue = userHue(message.user_id);
    const isOwn = currentUserId !== null && Number(message.user_id) === Number(currentUserId);

    const row = document.createElement("li");
    row.dataset.messageId = message.id;
    const displayName = isOwn ? "You" : message.full_name;
    const profileUrl = isOwn ? "profile/profile.html" :
      `profile/member.html?listing=${listingId}&user=${message.user_id}&view=chat`;
    row.className = "chat-message";
    row.classList.toggle("chat-message-own", isOwn);
    row.style.setProperty("--project-avatar-color", PROJECT_AVATAR_COLORS[message.user_id % PROJECT_AVATAR_COLORS.length]);
    const avatar = buildAvatar(message, hue);
    avatar.href = profileUrl;
    avatar.setAttribute("aria-label", `Open profile for ${displayName}`);
    const bubble = document.createElement("div");
    bubble.className = "chat-bubble";
    const header = document.createElement("div");
    header.className = "chat-message-header";
    const author = document.createElement("a");
    author.href = profileUrl;
    author.textContent = displayName;
    const time = document.createElement("time");
    const timestamp = message.created_at;
    time.dateTime = /(?:Z|[+-]\d{2}:\d{2})$/.test(timestamp) ? timestamp : timestamp + "Z";
    const date = new Date(time.dateTime);
    time.textContent = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    time.title = date.toLocaleString();
    author.style.color = `hsl(${hue}, 70%, 52%)`;
    const lock = document.createElement("span");
    lock.className = "chat-msg-lock";
    lock.textContent = message.encrypted ? "🔒" : "";
    lock.title = message.encrypted ? "Encrypted at rest" : "Legacy plaintext";

    header.append(author, lock, time);
    if (isOwn) {
      const receipt = document.createElement("span");
      receipt.className = "chat-receipt";
      receipt.setAttribute("role", "img");
      receipt.textContent = "✓";
      updateReceipt(receipt, message.id);
      header.append(receipt);
    }
    const options = document.createElement("button");
    options.type = "button";
    options.className = "chat-more-button chat-message-options";
    options.textContent = "⋯";
    options.setAttribute("aria-label", `Options for message from ${displayName}`);
    options.setAttribute("aria-haspopup", "dialog");
    options.addEventListener("click", () => {
      selectedMessage = message;
      deleteEveryone.hidden = !isOwn;
      messageMenu.showModal();
    });
    header.append(options);
    bubble.append(header);
    if (message.reply_to) {
      const quoted = document.createElement("div");
      quoted.className = "chat-quoted-message";
      quoted.dataset.replyId = message.reply_to.id;
      const quotedAuthor = document.createElement("strong");
      quotedAuthor.textContent = message.reply_to.user_id === viewerId ? "You" : message.reply_to.full_name;
      const quotedExcerpt = document.createElement("span");
      quotedExcerpt.textContent = message.reply_to.excerpt;
      quoted.append(quotedAuthor, quotedExcerpt);
      bubble.append(quoted);
    }
    if (message.body) {
      const text = document.createElement("p");
      text.textContent = message.body;
      bubble.append(text);
    }
    if (Array.isArray(message.attachments) && message.attachments.length > 0) {
      const attList = document.createElement("div");
      attList.className = "chat-attachments-list";
      message.attachments.forEach(att => attList.appendChild(buildAttachmentNode(att)));
      bubble.appendChild(attList);
    }

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "chat-message-select";
    checkbox.setAttribute("aria-label", `Select message from ${displayName}`);
    checkbox.addEventListener("change", () => toggleSelected(message));
    row.addEventListener("click", event => {
      if (selecting && !event.target.closest("a, button, input")) toggleSelected(message);
    });
    row.append(checkbox, avatar, bubble);
    syncSelectionRow(row);
    return row;
  }

  function renderPendingFiles() {
    if (!pendingBar) return;
    pendingBar.replaceChildren();
    if (pendingFiles.length === 0) {
      pendingBar.classList.add("hidden");
      return;
    }
    pendingBar.classList.remove("hidden");
    pendingFiles.forEach((file, idx) => {
      const chip = document.createElement("span");
      chip.className = "chat-pending-chip";
      chip.textContent = `${file.name} (${formatSize(file.size)}) `;
      const rm = document.createElement("button");
      rm.type = "button";
      rm.textContent = "×";
      rm.setAttribute("aria-label", `Remove ${file.name}`);
      rm.addEventListener("click", () => {
        pendingFiles = pendingFiles.filter((_, i) => i !== idx);
        renderPendingFiles();
      });
      chip.appendChild(rm);
      pendingBar.appendChild(chip);
    });
  }

  async function uploadMessageWithFiles(messageText, filesToUpload, replyId = null) {
    const formData = new FormData();
    formData.append("body", messageText);
    if (replyId !== null) formData.append("reply_to_id", replyId);
    filesToUpload.forEach(file => formData.append("files", file));

    const token = getAuthToken();
    const res = await fetch(`${resolveApiRoot()}/api/listings/${listingId}/messages/upload`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const err = new Error(data?.detail || `Upload failed (${res.status}).`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  attachBtn?.addEventListener("click", () => fileInput?.click());
  fileInput?.addEventListener("change", () => {
    const picked = Array.from(fileInput.files || []);
    pendingFiles = [...pendingFiles, ...picked].slice(0, 5);
    fileInput.value = "";
    renderPendingFiles();
  });

  // Auto-resize composer textarea and support Enter to send
  body?.addEventListener("input", () => {
    body.style.height = "auto";
    body.style.height = `${Math.min(body.scrollHeight, 120)}px`;
  });
  body?.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      if (!e.repeat) form.requestSubmit();
    }
  });

  // WhatsApp / Telegram live recording bar
  function cleanupRecordingUi() {
    window.clearInterval(recTimerId);
    recTimerId = null;
    if (recAnimId) {
      window.cancelAnimationFrame(recAnimId);
      recAnimId = null;
    }
    if (recAudioCtx) {
      recAudioCtx.close().catch(() => {});
      recAudioCtx = null;
    }
    recStream?.getTracks().forEach(t => t.stop());
    recStream = null;
    recBar?.classList.add("hidden");
    idleBar?.classList.remove("hidden");
    if (recTimerEl) recTimerEl.textContent = "0:00";
  }

  function pickRecorderMime() {
    if (typeof MediaRecorder?.isTypeSupported !== "function") return "";
    const candidates = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/ogg;codecs=opus",
      "audio/mp4"
    ];
    return candidates.find(m => MediaRecorder.isTypeSupported(m)) || "";
  }

  function startRecordingVisualizer(stream) {
    if (!recWaveEl) return;
    recWaveEl.replaceChildren();
    const bars = Array.from({ length: 22 }, () => {
      const b = document.createElement("span");
      b.className = "chat-rec-wave-bar";
      b.style.height = "25%";
      recWaveEl.appendChild(b);
      return b;
    });

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      recAudioCtx = new AudioCtx();
      const source = recAudioCtx.createMediaStreamSource(stream);
      const analyser = recAudioCtx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(data);
        bars.forEach((b, i) => {
          const val = data[i % data.length] || 0;
          const pct = Math.max(20, Math.min(100, Math.round((val / 255) * 100)));
          b.style.height = `${pct}%`;
        });
        recAnimId = window.requestAnimationFrame(tick);
      };
      recAnimId = window.requestAnimationFrame(tick);
    } catch {
      // Visualizer optional
    }
  }

  voiceBtn?.addEventListener("click", async () => {
    if (revoked || (mediaRecorder && mediaRecorder.state === "recording")) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      feedback.textContent = "Microphone recording requires HTTPS or localhost in a modern browser; use the paperclip button to attach an audio file.";
      return;
    }

    feedback.textContent = "";
    try {
      recStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recChunks = [];
      recShouldSend = false;
      const mimeType = pickRecorderMime();
      mediaRecorder = mimeType
        ? new MediaRecorder(recStream, { mimeType })
        : new MediaRecorder(recStream);

      mediaRecorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) recChunks.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const shouldSend = recShouldSend;
        const actualMime = (mediaRecorder?.mimeType || mimeType || "audio/webm").split(";", 1)[0];
        const ext = actualMime.includes("ogg") ? "ogg" : actualMime.includes("mp4") ? "m4a" : "webm";
        const recordedChunks = [...recChunks];
        cleanupRecordingUi();
        mediaRecorder = null;

        if (!shouldSend || recordedChunks.length === 0) return;
        const blob = new Blob(recordedChunks, { type: actualMime });
        if (blob.size === 0) return;

        const voiceFile = new File([blob], `voice-${Date.now()}.${ext}`, { type: actualMime });
        if (submit) submit.disabled = true;
        try {
          await uploadMessageWithFiles(body.value.trim(), [voiceFile], replyToId);
          body.value = "";
          body.style.height = "auto";
          resetReply();
          followSentMessage = true;
          await load();
        } catch (error) {
          showError(error);
        } finally {
          if (submit) submit.disabled = false;
        }
      };

      mediaRecorder.start(250);
      recStartTime = Date.now();
      idleBar?.classList.add("hidden");
      recBar?.classList.remove("hidden");
      startRecordingVisualizer(recStream);
      recTimerId = window.setInterval(() => {
        if (recTimerEl) {
          recTimerEl.textContent = formatDuration((Date.now() - recStartTime) / 1000);
        }
      }, 250);
    } catch {
      cleanupRecordingUi();
      feedback.textContent = "Microphone permission was denied.";
    }
  });

  recCancelBtn?.addEventListener("click", () => {
    recShouldSend = false;
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
    } else {
      cleanupRecordingUi();
    }
  });

  recSendBtn?.addEventListener("click", () => {
    recShouldSend = true;
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
    }
  });

  async function load(previous = false) {
    if (loading || revoked) return;
    loading = true;
    older.disabled = true;
    try {
      const opening = !previous && seekUnread;
      const firstUnread = opening ? (await updateUnreadBadge()).first_unread_id : null;
      let anchor = null;
      let fromUnread = false;
      if (opening) {
        seekUnread = false;
        list.querySelector(".chat-first-unread")?.classList.remove("chat-first-unread");
        if (firstUnread) {
          anchor = list.querySelector(`[data-message-id="${firstUnread}"]`);
          fromUnread = !anchor;
        }
      }
      const cursor = previous ? `?before=${firstId}` :
        fromUnread ? `?after=${firstUnread - 1}` : lastId ? `?after=${lastId}` : "";
      const messages = await listingRequest(endpoint + cursor);
      if (fromUnread) {
        list.replaceChildren();
        firstId = undefined;
        lastId = undefined;
      }
      const rows = messages.filter(message => !isRemoved(message.id)).map(renderMessage);
      if (previous) {
        const height = list.scrollHeight;
        list.prepend(...rows);
        list.scrollTop += list.scrollHeight - height;
      } else {
        const atBottom = !firstId || followSentMessage ||
          list.scrollHeight - list.clientHeight - list.scrollTop < 40;
        list.append(...rows);
        if (!firstUnread && atBottom && !panel.hidden) {
          list.scrollTop = list.scrollHeight;
          if (messages.length) followSentMessage = false;
        }
        if (!firstId && panel.hidden && messages.length) followSentMessage = true;
      }
      if (messages.length) {
        if (!firstId || previous) firstId = messages[0].id;
        if (!previous) lastId = messages.at(-1).id;
      }
      if (fromUnread) older.classList.toggle("hidden", !firstId || firstId === 1);
      else if (previous || !cursor) older.classList.toggle("hidden", messages.length < 50);
      if (firstUnread && !panel.hidden) {
        anchor ||= list.querySelector(`[data-message-id="${firstUnread}"]`);
        if (anchor) {
          anchor.classList.add("chat-first-unread");
          list.scrollTop += anchor.getBoundingClientRect().top - list.getBoundingClientRect().top;
          followSentMessage = false;
        }
      }
      applyVisibility();
      if (!opening && !previous) {
        updateUnreadBadge().catch(showError);
      }
    } catch (error) {
      showError(error);
    } finally {
      loading = false;
      older.disabled = false;
      markVisibleMessages();
    }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const message = body.value.trim();
    if ((!message && pendingFiles.length === 0) || submit?.disabled || revoked) return;
    if (submit) submit.disabled = true;
    body.readOnly = true;
    feedback.textContent = "";
    try {
      if (pendingFiles.length > 0) {
        await uploadMessageWithFiles(message, pendingFiles, replyToId);
        pendingFiles = [];
        renderPendingFiles();
      } else {
        await listingRequest(endpoint, { method: "POST", body: { body: message, reply_to_id: replyToId } });
      }
      body.value = "";
      body.style.height = "auto";
      resetReply();
      followSentMessage = true;
      await load();
    } catch (error) {
      if ([401, 403, 404].includes(error.status)) showError(error);
      else feedback.textContent = `Not sent. ${error.message}`;
    } finally {
      if (submit) submit.disabled = false;
      body.readOnly = false;
    }
  });

  older.addEventListener("click", () => load(true));
  list.addEventListener("scroll", markVisibleMessages);
  section.classList.remove("hidden");
  function refresh() {
    if (document.hidden || revoked) return;
    if (panel.hidden) updateUnreadBadge().catch(showError);
    else load();
  }
  window.addEventListener("focus", refresh);
  window.addEventListener("scroll", markVisibleMessages, { passive: true });
  window.setInterval(refresh, 3000);
  refresh();
  return () => {
    seekUnread = true;
    refresh();
  };
}
