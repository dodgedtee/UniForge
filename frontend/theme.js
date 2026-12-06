/**
 * UniForge - Theme Controller (Light/Dark + Logo-Derived University Palettes)
 */
(() => {
  const MODE_KEY = "uniforge_theme_mode";
  const UNI_KEY = "uniforge_uni_theme";

  function getSavedMode() {
    try {
      const saved = localStorage.getItem(MODE_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch {
      // Ignore storage errors
    }
    return "light";
  }

  function getSavedUniChoice() {
    try {
      return localStorage.getItem(UNI_KEY) || "auto";
    } catch {
      return "auto";
    }
  }

  function setSavedMode(mode) {
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  }

  function setSavedUniChoice(choice) {
    try {
      localStorage.setItem(UNI_KEY, choice);
    } catch {
      // Ignore storage errors
    }
  }

  function resolveEffectiveUniName(choice) {
    if (!choice || choice === "default") return "";
    if (choice === "auto") {
      return window.UniForgeAuth?.getUser()?.university || "";
    }
    return choice;
  }

  function clearUniversityTokens() {
    const root = document.documentElement;
    ["--blue-600", "--blue-700", "--blue-50", "--indigo-600", "--uni-primary", "--uni-accent"].forEach(
      prop => root.style.removeProperty(prop)
    );
  }

  function applyTheme(mode, uniChoice, themeMap = {}) {
    const root = document.documentElement;
    const activeMode = mode === "dark" ? "dark" : "light";
    root.setAttribute("data-theme", activeMode);

    const uniName = resolveEffectiveUniName(uniChoice);
    const palette = uniName && themeMap ? themeMap[uniName] : null;
    if (!palette) {
      clearUniversityTokens();
      root.removeAttribute("data-uni-theme");
      return;
    }

    root.setAttribute("data-uni-theme", uniName);
    root.style.setProperty("--uni-primary", palette.primary);
    root.style.setProperty("--uni-accent", palette.accent);
    if (activeMode === "dark") {
      root.style.setProperty("--blue-600", `color-mix(in srgb, ${palette.primary} 62%, #ffffff 38%)`);
      root.style.setProperty("--blue-700", `color-mix(in srgb, ${palette.primary} 48%, #ffffff 52%)`);
      root.style.setProperty("--blue-50", palette.tint_dark || "rgba(59, 130, 246, 0.16)");
      root.style.setProperty("--indigo-600", `color-mix(in srgb, ${palette.accent || palette.primary} 65%, #ffffff 35%)`);
    } else {
      root.style.setProperty("--blue-600", palette.primary);
      root.style.setProperty("--blue-700", palette.primary_hover || palette.primary);
      root.style.setProperty("--blue-50", palette.tint_light || "#eff6ff");
      root.style.setProperty("--indigo-600", palette.accent || palette.primary);
    }
  }

  // Apply synchronously right away using cached catalog options if available
  let currentMode = getSavedMode();
  let currentUniChoice = getSavedUniChoice();
  let themeMap = window.UniForgeCatalog?.readCachedOptions()?.university_themes || {};
  applyTheme(currentMode, currentUniChoice, themeMap);

  function buildControls(universities = []) {
    const wrapper = document.createElement("div");
    wrapper.className = "theme-controls";

    const modeBtn = document.createElement("button");
    modeBtn.type = "button";
    modeBtn.className = "theme-mode-btn";
    modeBtn.setAttribute("aria-label", "Toggle Light or Dark mode");

    const select = document.createElement("select");
    select.className = "theme-uni-select";
    select.setAttribute("aria-label", "University logo theme");

    const addOption = (value, label) => {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = label;
      select.appendChild(opt);
    };

    addOption("auto", "Theme: Auto (My Uni)");
    addOption("default", "Theme: UniForge Default");
    universities.forEach(uni => addOption(uni, `Uni: ${uni}`));
    select.value = Array.from(select.options).some(o => o.value === currentUniChoice)
      ? currentUniChoice
      : "auto";

    wrapper.append(modeBtn, select);
    return { wrapper, modeBtn, select };
  }

  document.addEventListener("DOMContentLoaded", async () => {
    let options = window.UniForgeCatalog?.readCachedOptions() || null;
    if (window.UniForgeCatalog) {
      options = await window.UniForgeCatalog.loadOptions();
      themeMap = options?.university_themes || themeMap;
      applyTheme(currentMode, currentUniChoice, themeMap);
    }

    const universities = options?.universities || Object.keys(themeMap || {});
    const instances = [];

    const navActions = document.querySelector(".nav-actions") || document.querySelector(".nav-container");
    if (navActions) {
      const ctrl = buildControls(universities);
      navActions.prepend(ctrl.wrapper);
      instances.push(ctrl);
    }

    const mobileMenu = document.getElementById("mobile-menu");
    if (mobileMenu) {
      const ctrl = buildControls(universities);
      mobileMenu.appendChild(ctrl.wrapper);
      instances.push(ctrl);
    }

    const syncAll = () => {
      instances.forEach(({ modeBtn, select }) => {
        modeBtn.textContent = currentMode === "dark" ? "☀️ Light" : "🌙 Dark";
        if (Array.from(select.options).some(o => o.value === currentUniChoice)) {
          select.value = currentUniChoice;
        }
      });
    };

    instances.forEach(({ modeBtn, select }) => {
      modeBtn.addEventListener("click", () => {
        currentMode = currentMode === "dark" ? "light" : "dark";
        setSavedMode(currentMode);
        applyTheme(currentMode, currentUniChoice, themeMap);
        syncAll();
      });

      select.addEventListener("change", () => {
        currentUniChoice = select.value;
        setSavedUniChoice(currentUniChoice);
        applyTheme(currentMode, currentUniChoice, themeMap);
        syncAll();
      });
    });

    syncAll();
  });

  window.UniForgeTheme = {
    applyTheme: (mode, uniChoice) => applyTheme(mode, uniChoice, themeMap),
    getMode: () => currentMode,
    getUniversityTheme: () => currentUniChoice,
  };
})();
