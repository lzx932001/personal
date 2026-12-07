/**
 * Shared dark-mode + mobile menu helpers.
 * Dark-first: defaults to dark unless user chose light.
 */
(function () {
    const syncThemePressed = (enabled) => {
        document.querySelectorAll("#dark-mode-toggle, #dark-mode-toggle-mobile").forEach((button) => {
            button.setAttribute("aria-pressed", String(enabled));
        });
    };

    const applyDarkMode = (enabled) => {
        document.documentElement.classList.toggle("dark", enabled);
        localStorage.setItem("darkMode", enabled ? "enabled" : "disabled");
        document.querySelector('meta[name="theme-color"]')?.setAttribute(
            "content",
            enabled ? "#07090f" : "#f8fafc"
        );
        syncThemePressed(enabled);
    };

    const stored = localStorage.getItem("darkMode");
    const initialDark = stored === null ? true : stored === "enabled";
    applyDarkMode(initialDark);

    const toggleTheme = () => {
        applyDarkMode(!document.documentElement.classList.contains("dark"));
    };

    document.getElementById("dark-mode-toggle")?.addEventListener("click", toggleTheme);
    document.getElementById("dark-mode-toggle-mobile")?.addEventListener("click", toggleTheme);

    const menuToggle = document.getElementById("menu-toggle");
    const mobileMenu = document.getElementById("mobile-menu");

    menuToggle?.addEventListener("click", () => {
        if (!mobileMenu) return;
        const isHidden = mobileMenu.classList.toggle("hidden");
        menuToggle.setAttribute("aria-expanded", String(!isHidden));
    });

    document.querySelectorAll("#mobile-menu a").forEach((link) => {
        link.addEventListener("click", () => {
            mobileMenu?.classList.add("hidden");
            menuToggle?.setAttribute("aria-expanded", "false");
        });
    });
})();
