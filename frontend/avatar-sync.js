
/* UniForge — Shared Navbar Avatar */

document.addEventListener("DOMContentLoaded", () => {
    const avatar = document.querySelector(".navbar .profile-pic");
    if (!avatar) return;

    const demoKey = "uniforge-demo-avatar";
    const defaultSource = avatar.getAttribute("src");

    function updateNavbarAvatar() {
        try {
            const key = window.UniForgeAuth?.accountStorageKey(demoKey) ?? demoKey;
            const saved = localStorage.getItem(key);

            if (saved && /^data:image\/(?:png|jpeg|webp);base64,/.test(saved)) {
                avatar.src = saved;
            } else if (avatar.getAttribute("src") !== defaultSource) {
                avatar.src = defaultSource;
            }
        } catch (error) {
            console.warn("Could not load navbar avatar:", error);
        }
    }

    updateNavbarAvatar();

    window.addEventListener("pageshow", updateNavbarAvatar);

    window.addEventListener("storage", event => {
        if (event.key === null || event.key.startsWith(demoKey) ||
            event.key === "uniforge_auth_user" || event.key === "uniforge_auth_token") {
            updateNavbarAvatar();
        }
    });
});
