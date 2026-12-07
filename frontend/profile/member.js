async function loadTeamMember() {
  const params = new URLSearchParams(location.search);
  const listingId = Number(params.get("listing"));
  const userId = Number(params.get("user"));
  const status = document.getElementById("member-status");
  if (![listingId, userId].every(id => Number.isSafeInteger(id) && id > 0)) {
    status.textContent = "Team member not found.";
    return;
  }

  const fromChat = params.get("view") === "chat";
  const back = document.getElementById("member-back");
  back.href = `../project.html?id=${listingId}&source=server&view=${fromChat ? "chat" : "team"}`;
  if (fromChat) back.textContent = "← Back to Chat";
  try {
    const profile = await window.UniForgeAuth.apiRequest(`/api/listings/${listingId}/members/${userId}/profile`);
    document.title = `${profile.full_name} — UniForge`;
    document.getElementById("member-name").textContent = profile.full_name;
    document.getElementById("member-university").textContent = profile.university;
    const role = document.getElementById("member-role");
    role.textContent = profile.role;
    role.classList.toggle("hidden", !profile.role);
    document.getElementById("member-about").textContent = profile.about || "No bio added yet.";
    const skills = profile.skills.map(skill => {
      const chip = document.createElement("span");
      chip.className = "skill-tag";
      chip.textContent = skill;
      return chip;
    });
    const skillsList = document.getElementById("member-skills");
    if (skills.length) skillsList.append(...skills);
    else skillsList.textContent = "No skills added yet.";

    const social = document.getElementById("member-social");
    const platforms = [
      ["GitHub", profile.github, ["github.com", "www.github.com"]],
      ["LinkedIn", profile.linkedin, ["linkedin.com", "www.linkedin.com"]],
      ["Telegram", profile.telegram, ["t.me"]]
    ];
    for (const [label, value, hosts] of platforms) {
      if (!value) continue;
      let url;
      try {
        url = new URL(value);
      } catch {
        continue;
      }
      if (url.protocol !== "https:" || !hosts.includes(url.hostname) ||
          url.username || url.password || url.pathname === "/") continue;
      const link = document.createElement("a");
      link.className = "social-link";
      link.href = url.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = label;
      social.append(link);
    }
    document.getElementById("member-social-empty").hidden = social.childElementCount > 0;
    document.getElementById("member-profile").classList.remove("hidden");
    status.hidden = true;
  } catch (error) {
    status.textContent = error.message;
  }
}

loadTeamMember();
