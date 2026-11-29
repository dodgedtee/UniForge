/**
 * UniForge - Landing Page JavaScript
 * Handles navigation, modal forms, and UI interactions.
 */

// ==========================================================================
// 1. Mobile Menu Toggle
// ==========================================================================
function setupMobileMenu() {
  const toggleBtn = document.getElementById("mobile-menu-toggle");
  const mobileMenu = document.getElementById("mobile-menu");
  const hamburgerIcon = toggleBtn?.querySelector(".hamburger-icon");
  const closeIcon = toggleBtn?.querySelector(".close-icon");

  if (!toggleBtn || !mobileMenu) return;

  function toggle(open) {
    const isOpen = open !== undefined ? open : !mobileMenu.classList.contains("open");
    if (isOpen) {
      mobileMenu.classList.add("open");
      hamburgerIcon?.classList.add("hidden");
      closeIcon?.classList.remove("hidden");
    } else {
      mobileMenu.classList.remove("open");
      hamburgerIcon?.classList.remove("hidden");
      closeIcon?.classList.add("hidden");
    }
  }

  toggleBtn.addEventListener("click", () => toggle());

  // Close when clicking mobile links
  mobileMenu.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => toggle(false));
  });

  // Close when clicking outside
  document.addEventListener("click", e => {
    if (!toggleBtn.contains(e.target) && !mobileMenu.contains(e.target)) {
      toggle(false);
    }
  });
}

// ==========================================================================
// 2. Smooth Scrolling
// ==========================================================================
function setupSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener("click", function(e) {
      const targetId = this.getAttribute("href");
      if (targetId === "#") return;

      const target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth" });
      }
    });
  });
}

// ==========================================================================
// 3. Dynamic Footer Year
// ==========================================================================
function setupFooterYear() {
  const yearElement = document.getElementById("current-year");
  if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
  }
}

// ==========================================================================
// 4. Initialization
// ==========================================================================
document.addEventListener("DOMContentLoaded", () => {
  setupMobileMenu();
  setupSmoothScroll();
  setupFooterYear();
});
