
function setupProfile(auth, user, readOnly = false) {
    const nameEl = document.getElementById("profile-name");
    const universityEl = document.getElementById("profile-university");
    const roleEl = document.getElementById("profile-role");
    const aboutEl = document.getElementById("profile-about");
    const skillsEl = document.getElementById("profile-skills");
    const socialLinksDisplay = document.getElementById("social-links-display");

    const editBtn = document.getElementById("btn-edit-profile-all");
    const editActions = document.getElementById("profile-edit-actions");
    const saveAllBtn = document.getElementById("btn-save-profile-all");
    const cancelAllBtn = document.getElementById("btn-cancel-profile-all");
    const errBanner = document.getElementById("profile-edit-error");

    const fullNameInput = document.getElementById("inline-input-full_name");
    const uniSelect = document.getElementById("inline-input-university");
    const roleSelect = document.getElementById("inline-input-role");
    const aboutInput = document.getElementById("inline-input-about");
    const skillsGroup = document.getElementById("inline-input-skills");
    const githubInput = document.getElementById("inline-input-github");
    const linkedinInput = document.getElementById("inline-input-linkedin");
    const telegramInput = document.getElementById("inline-input-telegram");

    const editorIds = [
        "inline-editor-full_name",
        "inline-editor-university",
        "inline-editor-role",
        "inline-editor-about",
        "inline-editor-skills",
        "inline-editor-socials"
    ];

    const githubLink = document.getElementById("social-github");
    const linkedinLink = document.getElementById("social-linkedin");
    const telegramLink = document.getElementById("social-telegram");
    const socialEmpty = document.getElementById("social-empty");

    let currentProfile = { ...user, name: user.full_name };

    if (!readOnly && window.UniForgeCatalog) {
        window.UniForgeCatalog.loadOptions().then(opts => {
            window.UniForgeCatalog.populateSelect(uniSelect, opts.universities, {
                placeholder: "Select university",
                currentValue: currentProfile.university
            });
            window.UniForgeCatalog.populateSelect(roleSelect, opts.roles, {
                placeholder: "Select role",
                currentValue: currentProfile.role
            });
            window.UniForgeCatalog.populateChoiceChips(
                skillsGroup,
                opts.tech_stack,
                currentProfile.skills || [],
                { searchPlaceholder: "Search skills..." }
            );
        });
    }

    function validSocialUrl(value, platform) {
        if (!value) return "";

        try {
            const url = new URL(value);

            if (url.protocol !== "https:") return null;

            const allowedHosts = {
                github: ["github.com", "www.github.com"],
                linkedin: ["linkedin.com", "www.linkedin.com"],
                telegram: ["t.me"]
            };

            if (!allowedHosts[platform].includes(url.hostname.toLowerCase())) {
                return null;
            }

            if (url.username || url.password || url.pathname === "/") {
                return null;
            }

            return url.href;
        } catch {
            return null;
        }
    }

    function renderSocialLinks(profile) {
        const links = [
            [githubLink, profile.github, "github"],
            [linkedinLink, profile.linkedin, "linkedin"],
            [telegramLink, profile.telegram, "telegram"]
        ];

        let visibleCount = 0;

        links.forEach(([element, value, platform]) => {
            const url = validSocialUrl(value || "", platform);

            if (url) {
                element.href = url;
                element.classList.remove("hidden");
                visibleCount++;
            } else {
                element.removeAttribute("href");
                element.classList.add("hidden");
            }
        });

        socialEmpty?.classList.toggle("hidden", visibleCount > 0);
    }

    function renderProfile(profile) {
        nameEl.textContent = profile.name || profile.full_name;
        universityEl.textContent = profile.university;
        roleEl.textContent = profile.role;
        aboutEl.textContent = profile.about || "No bio added yet.";

        skillsEl.replaceChildren();

        (profile.skills || []).forEach(skill => {
            const tag = document.createElement("span");
            tag.className = "skill-tag";
            tag.textContent = skill;
            skillsEl.appendChild(tag);
        });
        renderSocialLinks(profile);
    }

    function setCheckedChips(container, values) {
        const selected = new Set(values || []);
        container.querySelectorAll('input[type="checkbox"]').forEach(input => {
            input.checked = selected.has(input.value);
        });
    }

    function getCheckedChips(container) {
        return Array.from(
            container.querySelectorAll('input[type="checkbox"]:checked')
        ).map(input => input.value);
    }

    function setSelectValue(selectEl, value) {
        const options = Array.from(selectEl.options).filter(opt => !opt.disabled);
        const exact = options.find(opt => opt.value === value);
        if (exact) {
            selectEl.value = exact.value;
            return;
        }
        const partial = value
            ? options.find(opt => value.toLowerCase().includes(opt.value.toLowerCase()))
            : null;
        selectEl.value = partial ? partial.value : (options[0]?.value || "");
    }

    function setError(msg) {
        if (!errBanner) return;
        errBanner.textContent = msg || "";
        errBanner.classList.toggle("hidden", !msg);
    }

    function enterEditMode() {
        setError("");
        if (fullNameInput) fullNameInput.value = currentProfile.full_name || currentProfile.name || "";
        if (uniSelect) setSelectValue(uniSelect, currentProfile.university || "");
        if (roleSelect) setSelectValue(roleSelect, currentProfile.role || "");
        if (aboutInput) aboutInput.value = currentProfile.about || "";
        if (skillsGroup) setCheckedChips(skillsGroup, currentProfile.skills || []);
        if (githubInput) githubInput.value = currentProfile.github || "";
        if (linkedinInput) linkedinInput.value = currentProfile.linkedin || "";
        if (telegramInput) telegramInput.value = currentProfile.telegram || "";

        [nameEl, universityEl, roleEl, aboutEl, skillsEl, socialLinksDisplay, socialEmpty, editBtn].forEach(el => {
            el?.classList.add("hidden");
        });
        editorIds.forEach(id => document.getElementById(id)?.classList.remove("hidden"));
        editActions?.classList.remove("hidden");
        fullNameInput?.focus();
    }

    function exitEditMode() {
        setError("");
        editorIds.forEach(id => document.getElementById(id)?.classList.add("hidden"));
        editActions?.classList.add("hidden");
        [nameEl, universityEl, roleEl, aboutEl, skillsEl, socialLinksDisplay, editBtn].forEach(el => {
            el?.classList.remove("hidden");
        });
        renderSocialLinks(currentProfile);
    }

    async function saveAllProfileFields() {
        setError("");
        const fullName = fullNameInput?.value.trim() || "";
        const university = uniSelect?.value || "";
        const role = roleSelect?.value || "";
        const about = aboutInput?.value.trim() || "";
        const skills = skillsGroup ? getCheckedChips(skillsGroup) : [];

        if (fullName.length < 2) {
            setError("Full name must be at least 2 characters.");
            return;
        }
        if (!university) {
            setError("Please choose your university.");
            return;
        }
        if (!role) {
            setError("Please choose a primary role.");
            return;
        }

        const socials = {};
        for (const [platform, inputEl, label] of [
            ["github", githubInput, "GitHub"],
            ["linkedin", linkedinInput, "LinkedIn"],
            ["telegram", telegramInput, "Telegram"]
        ]) {
            const raw = inputEl?.value.trim() || "";
            const validated = validSocialUrl(raw, platform);
            if (validated === null) {
                setError(`Please enter a valid HTTPS ${label} URL.`);
                return;
            }
            socials[platform] = validated;
        }

        const nextPayload = {
            full_name: fullName,
            university,
            role,
            about,
            skills,
            ...socials
        };

        if (saveAllBtn) saveAllBtn.disabled = true;
        try {
            const saved = await auth.updateProfile(nextPayload);
            currentProfile = { ...saved, name: saved.full_name };
            renderProfile(currentProfile);
            exitEditMode();
        } catch (error) {
            if (error.status === 401) {
                window.location.replace("../auth.html?next=profile/profile.html");
                return;
            }
            setError(error.message || "Could not save profile changes.");
        } finally {
            if (saveAllBtn) saveAllBtn.disabled = false;
        }
    }

    renderProfile(currentProfile);

    if (readOnly) {
        editBtn?.classList.add("hidden");
        editActions?.classList.add("hidden");
        return;
    }

    editBtn?.addEventListener("click", enterEditMode);
    cancelAllBtn?.addEventListener("click", exitEditMode);
    saveAllBtn?.addEventListener("click", saveAllProfileFields);
}




/* ==================================================
   UniForge Profile Photo Crop Editor
   ================================================== */

function setupProfilePhoto(publicUser = null) {
    const avatarBtn = document.getElementById("avatar-upload-btn");
    const avatarInput = document.getElementById("avatar-file-input");
    const avatarImage = document.getElementById("profile-avatar-image");
    const defaultAvatar = document.getElementById("default-avatar");
    const changeLink = document.getElementById("change-avatar-link");

    const photoModal = document.getElementById("photo-modal");
    const closeBtn = document.getElementById("close-photo-modal");
    const cancelBtn = document.getElementById("cancel-photo-btn");
    const saveBtn = document.getElementById("save-photo-btn");
    const resetBtn = document.getElementById("reset-photo-btn");
    const zoomSlider = document.getElementById("crop-zoom");

    const canvas = document.getElementById("crop-canvas");
    const ctx = canvas.getContext("2d");

    const accountKey = key => window.UniForgeAuth?.accountStorageKey(key) ?? key;
    const avatarKey = accountKey("uniforge-demo-avatar");
    const sourceKey = accountKey("uniforge-demo-avatar-source");

    const SIZE = 360;
    const RADIUS = 150;

    let image = null;
    let originalSource = "";
    let offsetX = 0;
    let offsetY = 0;
    let zoom = 1;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let previousFocus = null;

    // Show saved circular avatar
    function displayAvatar(src) {
        avatarImage.src = src;
        avatarImage.classList.remove("hidden");
        defaultAvatar.classList.add("hidden");
    }

    function loadSavedAvatar() {
        const auth = window.UniForgeAuth;
        const remoteUrl = auth?.resolveAvatarUrl(auth?.getUser()?.avatar_url);
        if (remoteUrl) {
            displayAvatar(remoteUrl);
            return;
        }
        try {
            const saved = localStorage.getItem(avatarKey);
            if (saved && saved.startsWith("data:image/")) {
                displayAvatar(saved);
            }
        } catch (error) {
            console.warn("Avatar loading failed:", error);
        }
    }

    loadSavedAvatar();
    if (publicUser) {
        const pubUrl = window.UniForgeAuth?.resolveAvatarUrl(publicUser.avatar_url);
        avatarImage.classList.add("hidden");
        defaultAvatar.classList.remove("hidden");
        if (pubUrl) displayAvatar(pubUrl);
        changeLink?.classList.add("hidden");
        avatarBtn.disabled = true;
        avatarBtn.style.cursor = "default";
        return;
    }
    if (window.UniForgeAuth?.isLoggedIn()) {
        window.UniForgeAuth.refreshMe().then(user => {
            const remoteUrl = window.UniForgeAuth.resolveAvatarUrl(user?.avatar_url);
            if (remoteUrl) displayAvatar(remoteUrl);
        }).catch(() => {});
    }

    // Calculate image size to cover the circular crop
    function getGeometry() {
        const baseScale = Math.max(
            (RADIUS * 2) / image.width,
            (RADIUS * 2) / image.height
        );

        const scale = baseScale * zoom;

        return {
            width: image.width * scale,
            height: image.height * scale
        };
    }

    // Prevent empty space inside the avatar
    function clampOffset() {
        if (!image) return;

        const { width, height } = getGeometry();

        const maxX = (width - RADIUS * 2) / 2;
        const maxY = (height - RADIUS * 2) / 2;

        offsetX = Math.max(-maxX, Math.min(maxX, offsetX));
        offsetY = Math.max(-maxY, Math.min(maxY, offsetY));
    }

    function drawImage(targetCtx, size, circularOnly = false) {
        if (!image) return;

        const ratio = size / SIZE;
        const { width, height } = getGeometry();

        targetCtx.clearRect(0, 0, size, size);

        if (circularOnly) {
            targetCtx.save();
            targetCtx.beginPath();
            targetCtx.arc(
                size / 2,
                size / 2,
                RADIUS * ratio,
                0,
                Math.PI * 2
            );
            targetCtx.clip();
        }

        targetCtx.drawImage(
            image,
            (SIZE / 2 + offsetX - width / 2) * ratio,
            (SIZE / 2 + offsetY - height / 2) * ratio,
            width * ratio,
            height * ratio
        );

        if (circularOnly) {
            targetCtx.restore();
        }
    }

    function renderCrop() {
        if (!image) return;

        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(0, 0, SIZE, SIZE);

        drawImage(ctx, SIZE);

        // Darken everything outside the circular avatar
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, SIZE, SIZE);
        ctx.arc(
            SIZE / 2,
            SIZE / 2,
            RADIUS,
            0,
            Math.PI * 2
        );
        ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
        ctx.fill("evenodd");
        ctx.restore();

        // Blue circular crop guide
        ctx.beginPath();
        ctx.arc(
            SIZE / 2,
            SIZE / 2,
            RADIUS,
            0,
            Math.PI * 2
        );
        ctx.strokeStyle = "#2563eb";
        ctx.lineWidth = 3;
        ctx.stroke();
    }

    function resetCrop() {
        zoom = 1;
        offsetX = 0;
        offsetY = 0;
        zoomSlider.value = "1";
        renderCrop();
    }

    function closeModal() {
        photoModal.classList.add("hidden");
        document.body.classList.remove("modal-open");
        dragging = false;
        image = null;
        previousFocus?.focus();
    }

    // Load a photo into the crop editor
    function openEditor(source) {
        const newImage = new Image();

        newImage.onload = () => {
            image = newImage;
            originalSource = source;

            previousFocus = document.activeElement;
            resetCrop();

            photoModal.classList.remove("hidden");
            document.body.classList.add("modal-open");
            closeBtn.focus();
        };

        newImage.onerror = () => {
            alert("Could not open the selected image.");
        };

        newImage.src = source;
    }

    // Open previously saved photo for adjustment
    avatarBtn.addEventListener("click", () => {
        let source = "";

        try {
            source = localStorage.getItem(sourceKey)
                || localStorage.getItem(avatarKey)
                || "";
        } catch (error) {
            console.warn("Could not access saved photo:", error);
        }

        if (source) {
            openEditor(source);
        } else {
            avatarInput.click();
        }
    });

    changeLink.addEventListener("click", () => {
        avatarInput.click();
    });

    // Select a new image
    avatarInput.addEventListener("change", () => {
        const file = avatarInput.files?.[0];
        if (!file) return;

        const types = ["image/jpeg", "image/png", "image/webp"];

        if (!types.includes(file.type)) {
            alert("Please choose a JPG, PNG or WebP image.");
            avatarInput.value = "";
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            alert("Maximum image size is 2 MB.");
            avatarInput.value = "";
            return;
        }

        const reader = new FileReader();

        reader.onload = () => {
            const source = reader.result;
            if (typeof source !== "string") return;

            // Resize source to reduce browser storage usage
            const tempImage = new Image();

            tempImage.onload = () => {
                const maxSize = 1200;
                const scale = Math.min(
                    1,
                    maxSize / Math.max(
                        tempImage.width,
                        tempImage.height
                    )
                );

                const tempCanvas = document.createElement("canvas");
                tempCanvas.width = Math.round(tempImage.width * scale);
                tempCanvas.height = Math.round(tempImage.height * scale);

                const tempCtx = tempCanvas.getContext("2d");
                tempCtx.drawImage(
                    tempImage,
                    0,
                    0,
                    tempCanvas.width,
                    tempCanvas.height
                );

                openEditor(tempCanvas.toDataURL("image/jpeg", 0.82));
            };

            tempImage.onerror = () => {
                alert("Could not process this image.");
            };

            tempImage.src = source;
        };

        reader.onerror = () => {
            alert("Could not read the image.");
        };

        reader.readAsDataURL(file);
        avatarInput.value = "";
    });

    // Drag image with mouse or touch
    canvas.addEventListener("pointerdown", event => {
        if (!image) return;

        dragging = true;
        lastX = event.clientX;
        lastY = event.clientY;

        canvas.setPointerCapture(event.pointerId);
    });

    canvas.addEventListener("pointermove", event => {
        if (!dragging || !image) return;

        const rect = canvas.getBoundingClientRect();
        const factor = SIZE / rect.width;

        offsetX += (event.clientX - lastX) * factor;
        offsetY += (event.clientY - lastY) * factor;

        lastX = event.clientX;
        lastY = event.clientY;

        clampOffset();
        renderCrop();
    });

    function stopDragging() {
        dragging = false;
    }

    canvas.addEventListener("pointerup", stopDragging);
    canvas.addEventListener("pointercancel", stopDragging);
    canvas.addEventListener("lostpointercapture", stopDragging);

    // Zoom slider
    zoomSlider.addEventListener("input", () => {
        zoom = Number(zoomSlider.value);
        clampOffset();
        renderCrop();
    });

    resetBtn.addEventListener("click", resetCrop);

    // Save exact circular crop
    saveBtn.addEventListener("click", async () => {
        if (!image) return;

        const output = document.createElement("canvas");
        output.width = 300;
        output.height = 300;

        const outputCtx = output.getContext("2d");

        // Scale circle to fill the whole output
        const scale = output.width / (RADIUS * 2);
        const { width, height } = getGeometry();

        outputCtx.beginPath();
        outputCtx.arc(150, 150, 150, 0, Math.PI * 2);
        outputCtx.clip();

        outputCtx.drawImage(
            image,
            (offsetX - width / 2 + RADIUS) * scale,
            (offsetY - height / 2 + RADIUS) * scale,
            width * scale,
            height * scale
        );

        const canvasToBlob = canvasEl =>
            new Promise(resolve => {
                canvasEl.toBlob(
                    blob => {
                        if (blob) {
                            resolve({ blob, filename: "avatar.webp" });
                            return;
                        }
                        canvasEl.toBlob(
                            pngBlob => resolve({ blob: pngBlob, filename: "avatar.png" }),
                            "image/png"
                        );
                    },
                    "image/webp",
                    0.88
                );
            });

        saveBtn.disabled = true;
        try {
            if (window.UniForgeAuth?.isLoggedIn()) {
                const { blob, filename } = await canvasToBlob(output);
                if (!blob) throw new Error("Could not encode cropped image.");
                const updatedUser = await window.UniForgeAuth.uploadAvatar(blob, filename);
                const resolved = window.UniForgeAuth.resolveAvatarUrl(updatedUser?.avatar_url);
                if (resolved) displayAvatar(resolved);
                try {
                    localStorage.setItem(sourceKey, originalSource);
                } catch {
                    // Ignore optional local source cache failure
                }
            } else {
                const result = output.toDataURL("image/png");
                localStorage.setItem(sourceKey, originalSource);
                localStorage.setItem(avatarKey, result);
                displayAvatar(result);
            }
            closeModal();
        } catch (error) {
            console.warn("Saving failed:", error);
            alert(error.message || "Could not save profile photo.");
        } finally {
            saveBtn.disabled = false;
        }
    });

    closeBtn.addEventListener("click", closeModal);
    cancelBtn.addEventListener("click", closeModal);

    photoModal.addEventListener("click", event => {
        if (event.target === photoModal) {
            closeModal();
        }
    });

    document.addEventListener("keydown", event => {
        if (photoModal.classList.contains("hidden")) return;

        if (event.key === "Escape") {
            closeModal();
        }

        if (event.key === "Tab") {
            const controls = [
                closeBtn,
                zoomSlider,
                resetBtn,
                cancelBtn,
                saveBtn
            ];

            const first = controls[0];
            const last = controls[controls.length - 1];

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
    });
}




/* ==========================================
   UniForge — My Projects
   Shared Integration with Explore
   ========================================== */

function setupProfileProjects(publicProfile = null) {
    const modal = document.getElementById("project-modal");
    const closeBtn = document.getElementById("close-project-modal");
    const cancelBtn = document.getElementById("cancel-project-btn");
    const form = document.getElementById("project-form");

    const nameInput = document.getElementById("project-name");
    const descriptionInput = document.getElementById("project-description");
    const technologiesInput = document.getElementById("project-technologies");
    const universityInput = document.getElementById("project-university");
    const rolesGroup = document.getElementById("project-roles-group");
    const rolesInput = document.getElementById("project-roles");
    const githubInput = document.getElementById("project-github");

    if (window.UniForgeCatalog) {
        window.UniForgeCatalog.loadOptions().then(opts => {
            window.UniForgeCatalog.populateSelect(universityInput, opts.universities, {
                placeholder: "Select university"
            });
            window.UniForgeCatalog.populateChoiceChips(rolesInput, opts.roles, [], {
                searchPlaceholder: "Search roles..."
            });
            window.UniForgeCatalog.populateChoiceChips(technologiesInput, opts.tech_stack, [], {
                searchPlaceholder: "Search technologies..."
            });
        });
    }

    const projectsList = document.getElementById("profile-projects");
    const emptyState = document.getElementById("projects-empty");

    const data = window.UniForgeData;

    let projects = [];
    let editingProject = null;
    let previousFocus = null;

    if (!data ||
        typeof data.getMyListings !== "function" ||
        typeof data.updateListing !== "function" ||
        typeof data.deleteListing !== "function") {
        console.error("UniForge shared data is not available.");
        return;
    }

    const loadError = document.getElementById("projects-load-error");
    const joinedList = document.getElementById("joined-projects");
    const joinedEmpty = document.getElementById("joined-projects-empty");
    let sharedListings = [];
    let joinedListings = [];

    let projectsLoad = 0;
    let projectsRendered = false;
    const projectSnapshot = listings => JSON.stringify(listings, (key, value) => key === "createdDays" ? undefined : value);

    async function refreshProjects(force = true) {
        if (publicProfile) {
            sharedListings = (publicProfile.owned_listings || []).map(item => ({
                ...item,
                remote: item.remote !== undefined ? item.remote : !publicProfile.demo
            }));
            joinedListings = (publicProfile.joined_listings || []).map(item => ({
                ...item,
                remote: item.remote !== undefined ? item.remote : !publicProfile.demo
            }));
            loadError.textContent = "";
            renderProjects();
            return;
        }
        const loadId = ++projectsLoad;
        try {
            const [owned, joined] = await Promise.all([
                data.fetchListings("/mine"),
                data.fetchListings("/joined")
            ]);
            if (loadId !== projectsLoad) return;
            const changed = projectSnapshot([owned, joined]) !== projectSnapshot([sharedListings, joinedListings]);
            [sharedListings, joinedListings] = [owned, joined];
            loadError.textContent = "";
            if (force || changed || !projectsRendered) renderProjects();
        } catch (error) {
            if (loadId !== projectsLoad) return;
            loadError.textContent = "Could not load shared listings. " + error.message;
            if (force || !projectsRendered) renderProjects();
        }
    }

    function validateGithubUrl(value) {
        if (!value) return "";

        try {
            const url = new URL(value);

            if (
                url.protocol !== "https:" ||
                !["github.com", "www.github.com"].includes(
                    url.hostname.toLowerCase()
                ) ||
                url.username ||
                url.password ||
                url.pathname === "/"
            ) {
                return null;
            }

            return url.href;
        } catch {
            return null;
        }
    }

    function createElement(tag, className, text) {
        const element = document.createElement(tag);

        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;

        return element;
    }

    // Render shared project cards
    function renderProjects() {
        projectsRendered = true;
        const localMine = publicProfile ? [] : data.getMyListings().filter(item => item.type === "project");
        projects = [...sharedListings, ...localMine];
        projectsList.replaceChildren();
        joinedList.replaceChildren();
        joinedEmpty.classList.toggle("hidden", joinedListings.length > 0);

        emptyState.classList.toggle(
            "hidden",
            projects.length > 0
        );

        [...projects, ...joinedListings].forEach(project => {
            const access = publicProfile
                ? (sharedListings.includes(project) ? "owner" : "member")
                : (project.my_access_role || "owner");
            const owned = access === "owner";
            const card = createElement(
                "article",
                "project-item"
            );

            const top = createElement(
                "div",
                "project-item-top"
            );

            const title = createElement(
                "h3",
                "project-item-title"
            );

            const titleLink = createElement(
                "a",
                "",
                project.title
            );

            titleLink.href = "../" + data.listingHref(project);

            title.appendChild(titleLink);

            const accessLabel = { owner: "Owner", admin: "Admin", member: "Member" }[access];
            const label = [accessLabel, project.my_team_role].filter(Boolean).join(" / ");
            top.append(title, createElement("span", "project-tech-tag", label));

            const description = createElement(
                "p",
                "project-item-description",
                project.desc || ""
            );

            const techList = createElement(
                "div",
                "project-tech-list"
            );

            (project.tech || []).forEach(technology => {
                techList.appendChild(
                    createElement(
                        "span",
                        "project-tech-tag",
                        technology
                    )
                );
            });

            card.append(top, description, techList);

            if (!publicProfile && project.remote && (owned || access === "admin")) {
                card.append(createApplications(project));
            }

            card.addEventListener("click", event => {
                if (event.target.closest("a, button, details, summary, input, select, textarea")) {
                    return;
                }
                if (window.getSelection?.().toString()) return;
                window.location.href = titleLink.href;
            });

            (owned ? projectsList : joinedList).appendChild(card);
        });
    }

    function createApplications(project) {
        const details = createElement("details", "project-applications");
        const summary = createElement("summary", "", `Applications (${project.pending_application_count ?? 0})`);
        const list = createElement("div", "application-list");
        const feedback = createElement("p", "");
        feedback.setAttribute("role", "status");
        details.append(summary, feedback, list);

        function renderApplication(application) {
            const entry = createElement("article", "application-entry");
            const subtitle = [application.university, application.role].filter(Boolean).join(" / ");
            entry.append(
                createElement("strong", "", application.full_name),
                createElement("p", "", subtitle),
                createElement("p", "", application.note)
            );

            const actions = createElement("div", "project-item-actions");
            const choices = [["accepted", "Accept"], ["rejected", "Decline"]];
            for (const [status, label] of choices) {
                const button = createElement("button", "project-action-btn", label);
                button.type = "button";
                button.addEventListener("click", async () => {
                    feedback.textContent = "";
                    for (const control of actions.children) control.disabled = true;
                    try {
                        await data.listingRequest(
                            `/${project.id}/applications/${application.id}`,
                            { method: "PATCH", body: { status, expected_created_at: application.created_at } }
                        );
                        entry.remove();
                        updatePendingCount();
                    } catch (error) {
                        feedback.textContent = error.message;
                    } finally {
                        for (const control of actions.children) control.disabled = false;
                    }
                });
                actions.append(button);
            }
            entry.append(actions);
            return entry;
        }

        function updatePendingCount() {
            project.pending_application_count = list.childElementCount;
            summary.textContent = `Applications (${project.pending_application_count})`;
            feedback.textContent = project.pending_application_count ? "" : "No pending applications.";
        }

        details.addEventListener("toggle", async () => {
            if (!details.open) return;
            feedback.textContent = "Loading applications...";
            try {
                const applications = await data.listingRequest(`/${project.id}/applications?pending_only=true`);
                list.replaceChildren(...applications.map(renderApplication));
                updatePendingCount();
            } catch (error) {
                feedback.textContent = error.message;
            }
        });
        return details;
    }

    function setCheckedChips(container, values) {
        const selected = new Set(values || []);
        container.querySelectorAll('input[type="checkbox"]').forEach(input => {
            input.checked = selected.has(input.value);
        });
    }

    function getCheckedChips(container) {
        return Array.from(
            container.querySelectorAll('input[type="checkbox"]:checked')
        ).map(input => input.value);
    }

    function openEditModal(project) {
        editingProject = project;
        const isProject = project.type === "project";

        nameInput.value = project.title;
        descriptionInput.value = project.desc || "";
        universityInput.value = project.uni || "";
        if (rolesGroup) rolesGroup.style.display = isProject ? "none" : "";
        setCheckedChips(rolesInput, isProject ? [] : (project.roles || []));
        setCheckedChips(technologiesInput, project.tech || []);
        githubInput.value = project.github || "";

        previousFocus = document.activeElement;

        modal.classList.remove("hidden");
        document.body.classList.add("modal-open");
        nameInput.focus();
    }

    function closeModal() {
        modal.classList.add("hidden");
        document.body.classList.remove("modal-open");
        editingProject = null;
        previousFocus?.focus();
    }

    async function deleteProject(project) {
        if (!confirm(`Are you sure you want to delete "${project.title}"?`)) return;

        try {
            if (project.remote) {
                await data.listingRequest(`/${project.id}`, { method: "DELETE" });
                projectsLoad++;
                sharedListings = sharedListings.filter(item => item.id !== project.id);
            } else if (!data.deleteListing(project.id)) {
                throw new Error("Could not delete this project.");
            }
            renderProjects();
        } catch (error) {
            alert(error.message);
        }
    }

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const isProject = editingProject?.type === "project";
        const uni = universityInput.value;
        const roles = isProject ? [] : getCheckedChips(rolesInput);
        const title = nameInput.value.trim();
        const desc = descriptionInput.value.trim();
        const tech = getCheckedChips(technologiesInput);

        const github = validateGithubUrl(
            githubInput.value.trim()
        );

        if (!title || !desc || !uni) {
            alert("Project name, description and university are required.");
            return;
        }

        if (tech.length === 0 || (!isProject && roles.length === 0)) {
            alert(
                isProject
                    ? "Please select at least one technology."
                    : "Please select at least one role and one technology."
            );
            return;
        }

        if (github === null) {
            alert("Enter a valid HTTPS GitHub URL.");
            githubInput.focus();
            return;
        }

        const projectData = {
            title,
            desc,
            overview: desc,
            uni,
            roles,
            tech,
            github
        };

        const project = editingProject;
        const submit = form.querySelector('[type="submit"]');
        if (!project || submit.disabled) return;

        submit.disabled = true;
        try {
            if (project.remote) {
                const saved = await data.listingRequest(`/${project.id}`, { method: "PUT", body: projectData });
                projectsLoad++;
                sharedListings = sharedListings.map(item => item.id === project.id ? { ...item, ...saved } : item);
            } else if (!data.updateListing(project.id, projectData)) {
                throw new Error("Could not update this project.");
            }
            closeModal();
            renderProjects();
        } catch (error) {
            alert(error.message);
        } finally {
            submit.disabled = false;
        }
    });

    closeBtn.addEventListener("click", closeModal);
    cancelBtn.addEventListener("click", closeModal);

    modal.addEventListener("click", event => {
        if (event.target === modal) closeModal();
    });

    document.addEventListener("keydown", event => {
        if (modal.classList.contains("hidden")) return;

        if (event.key === "Escape") {
            closeModal();
            return;
        }

        if (event.key === "Tab") {
            const controls = Array.from(
                modal.querySelectorAll(
                    "button, input, textarea, select"
                )
            ).filter(element => !element.disabled);

            const first = controls[0];
            const last = controls[controls.length - 1];

            if (event.shiftKey &&
                document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey &&
                document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
    });

    refreshProjects();

    // Refresh after returning to Profile
    window.addEventListener("focus", () => refreshProjects(false));
    window.addEventListener("pageshow", event => {
        if (event.persisted) refreshProjects();
    });

    // Refresh when shared storage changes in another tab
    window.addEventListener("storage", event => {
        if (event.key === "uniforge_custom_listings") {
            renderProjects();
        }
    });
}



/* ==========================================
   Profile Back Navigation
   ========================================== */

document.getElementById("profile-back-link")
    ?.addEventListener("click", event => {
        const referrer = document.referrer;

        if (!referrer) return;

        try {
            const previousPage = new URL(referrer);

            if (
                previousPage.origin === window.location.origin &&
                previousPage.pathname !== window.location.pathname &&
                window.history.length > 1
            ) {
                event.preventDefault();
                window.history.back();
            }
        } catch (error) {
            console.warn("Unable to read previous page:", error);
        }
    });

function setupMyApplications() {
    const data = window.UniForgeData;
    const list = document.getElementById("my-applications-list");
    const feedback = document.getElementById("my-applications-feedback");
    const statusLabels = { pending: "Application Sent", accepted: "Accepted", rejected: "Declined" };
    const membershipLabels = { removed: "Removed from project", left: "Left project" };
    let loading = false;

    async function refresh() {
        if (loading) return;
        loading = true;
        try {
            const applications = await data.listingRequest("/applications/mine");
            list.replaceChildren(...applications.map(application => {
                const row = document.createElement("li");
                const link = document.createElement("a");
                link.href = "../" + data.listingHref({ id: application.listing_id, remote: true });
                link.textContent = application.listing_title;
                const status = document.createElement("span");
                status.className = "project-tech-tag";
                const outcome = membershipLabels[application.membership_state] || statusLabels[application.status];
                status.textContent = application.archived ? outcome + " (previous)" : outcome;
                const role = document.createElement("span");
                role.textContent = application.role;
                row.append(link, role, status);
                return row;
            }));
            feedback.textContent = applications.length ? "" : "You have not sent any applications yet.";
        } catch (error) {
            feedback.textContent = "Could not load your applications. " + error.message;
        } finally {
            loading = false;
        }
    }

    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", event => {
        if (event.persisted) refresh();
    });
}

document.addEventListener("DOMContentLoaded", async () => {
    const auth = window.UniForgeAuth;
    const params = new URLSearchParams(window.location.search);
    const requestedId = params.get("id");
    const loggedInUser = auth?.isLoggedIn() ? auth.getUser() : null;

    if (requestedId && (!loggedInUser || String(loggedInUser.id) !== String(requestedId))) {
        try {
            const isDemo = params.get("source") === "demo" || String(requestedId).startsWith("demo-");
            const publicProfile = isDemo
                ? window.UniForgeData?.getSampleProfileById?.(requestedId)
                : await auth.apiRequest(`/api/users/${encodeURIComponent(requestedId)}`, { auth: false });
            if (!publicProfile) {
                throw new Error("Student profile not found");
            }
            document.title = `${publicProfile.full_name} | UniForge`;
            const backLink = document.getElementById("profile-back-link");
            if (backLink) {
                backLink.href = "../people.html";
                const backSpan = backLink.querySelector("span:last-child");
                if (backSpan) backSpan.textContent = "Back to People";
            }
            const titleEl = document.getElementById("projects-card-title");
            if (titleEl) titleEl.textContent = `${publicProfile.full_name}'s Projects`;
            document.getElementById("projects-card-subtitle")?.classList.add("hidden");
            document.getElementById("my-applications-card")?.classList.add("hidden");
            document.querySelector(".profile-footer-actions")?.classList.add("hidden");

            setupProfile(auth, publicProfile, true);
            setupProfilePhoto(publicProfile);
            setupProfileProjects(publicProfile);
            document.querySelector(".profile-page").classList.remove("hidden");
        } catch (error) {
            const page = document.querySelector(".profile-page");
            if (page) {
                page.classList.remove("hidden");
                page.innerHTML = `<div class="container"><p role="alert">Could not load this profile (${error.message || "Not found"}).</p><a href="../people.html" class="btn btn-primary" style="margin-top:12px;">Browse People</a></div>`;
            }
        }
        return;
    }

    const signInUrl = "../auth.html?next=profile/profile.html";
    if (!auth?.isLoggedIn()) {
        window.location.replace(signInUrl);
        return;
    }

    let user = loggedInUser;
    try {
        user = await auth.refreshMe();
    } catch (error) {
        if (error.status === 401) {
            window.location.replace(signInUrl);
            return;
        }
        console.warn("Could not refresh profile:", error);
    }

    if (!user || !auth.isLoggedIn()) {
        window.location.replace(signInUrl);
        return;
    }

    setupProfile(auth, user, false);
    setupProfilePhoto(null);
    setupProfileProjects(null);
    setupMyApplications();
    document.querySelector(".profile-page").classList.remove("hidden");
});
