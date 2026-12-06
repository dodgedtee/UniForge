function setupProjectChat(listingId, listingRequest) {
  const section = document.getElementById("project-chat");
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
    const wrap = document.createElement("div");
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
    row.className = `chat-item${isOwn ? " chat-item-own" : ""}`;

    const avatar = buildAvatar(message, hue);
    const bubble = document.createElement("div");
    bubble.className = "chat-bubble";
    bubble.style.setProperty("--chat-user-color", `hsl(${hue}, 72%, 44%)`);
    bubble.style.setProperty("--chat-user-tint", `hsla(${hue}, 78%, 52%, 0.1)`);

    const header = document.createElement("div");
    header.className = "chat-message-header";

    const author = document.createElement("strong");
    author.className = "chat-author";
    author.textContent = message.full_name;
    author.style.color = `hsl(${hue}, 72%, 42%)`;

    const lock = document.createElement("span");
    lock.className = "chat-msg-lock";
    lock.textContent = message.encrypted ? "🔒" : "";
    lock.title = message.encrypted ? "Encrypted at rest" : "Legacy plaintext";

    const time = document.createElement("time");
    const timestamp = message.created_at;
    time.dateTime = /(?:Z|[+-]\d{2}:\d{2})$/.test(timestamp) ? timestamp : timestamp + "Z";
    time.textContent = new Date(time.dateTime).toLocaleString();

    header.append(author, lock, time);
    bubble.appendChild(header);

    if (message.body) {
      const text = document.createElement("p");
      text.textContent = message.body;
      bubble.appendChild(text);
    }

    if (Array.isArray(message.attachments) && message.attachments.length > 0) {
      const attList = document.createElement("div");
      attList.className = "chat-attachments-list";
      message.attachments.forEach(att => attList.appendChild(buildAttachmentNode(att)));
      bubble.appendChild(attList);
    }

    row.append(avatar, bubble);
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

  async function uploadMessageWithFiles(messageText, filesToUpload) {
    const formData = new FormData();
    formData.append("body", messageText);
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
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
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
          await uploadMessageWithFiles(body.value.trim(), [voiceFile]);
          body.value = "";
          body.style.height = "auto";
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
    const cursor = previous ? `?before=${firstId}` : lastId ? `?after=${lastId}` : "";
    try {
      const messages = await listingRequest(endpoint + cursor);
      const rows = messages.map(renderMessage);
      if (previous) {
        const height = list.scrollHeight;
        list.prepend(...rows);
        list.scrollTop += list.scrollHeight - height;
      } else {
        const atBottom = list.scrollHeight - list.clientHeight - list.scrollTop < 40;
        list.append(...rows);
        if (atBottom) list.scrollTop = list.scrollHeight;
      }
      if (messages.length) {
        if (!firstId || previous) firstId = messages[0].id;
        if (!previous) lastId = messages.at(-1).id;
      }
      if (previous || !cursor) older.classList.toggle("hidden", messages.length < 50);
      feedback.textContent = firstId ? "" : "No messages yet.";
    } catch (error) {
      showError(error);
    } finally {
      loading = false;
      older.disabled = false;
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
        await uploadMessageWithFiles(message, pendingFiles);
        pendingFiles = [];
        renderPendingFiles();
      } else {
        await listingRequest(endpoint, { method: "POST", body: { body: message } });
      }
      body.value = "";
      body.style.height = "auto";
      await load();
    } catch (error) {
      showError(error);
    } finally {
      if (submit) submit.disabled = false;
      body.readOnly = false;
    }
  });

  older.addEventListener("click", () => load(true));
  section.classList.remove("hidden");
  load();
  window.addEventListener("focus", () => load());
  window.setInterval(() => {
    if (!document.hidden) load();
  }, 3000);
}
