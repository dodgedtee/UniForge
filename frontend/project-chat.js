function setupProjectChat(listingId, listingRequest) {
  const section = document.getElementById("project-chat");
  const list = document.getElementById("chat-messages");
  const feedback = document.getElementById("chat-feedback");
  const older = document.getElementById("chat-older");
  const form = document.getElementById("chat-form");
  const body = document.getElementById("chat-body");
  const submit = form.querySelector('[type="submit"]');
  const endpoint = `/${listingId}/messages`;
  let firstId;
  let lastId;
  let loading = false;
  let revoked = false;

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

  function renderMessage(message) {
    const row = document.createElement("li");
    const header = document.createElement("div");
    header.className = "chat-message-header";
    const author = document.createElement("strong");
    author.textContent = message.full_name;
    const time = document.createElement("time");
    const timestamp = message.created_at;
    time.dateTime = /(?:Z|[+-]\d{2}:\d{2})$/.test(timestamp) ? timestamp : timestamp + "Z";
    time.textContent = new Date(time.dateTime).toLocaleString();
    const text = document.createElement("p");
    text.textContent = message.body;
    header.append(author, time);
    row.append(header, text);
    return row;
  }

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
    if (!message || submit.disabled || revoked) return;
    submit.disabled = true;
    body.readOnly = true;
    try {
      await listingRequest(endpoint, { method: "POST", body: { body: message } });
      body.value = "";
      await load();
    } catch (error) {
      showError(error);
    } finally {
      submit.disabled = false;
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
