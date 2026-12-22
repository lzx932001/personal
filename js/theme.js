/**
 * Shared dark-mode helper.
 * Dark-first: defaults to dark unless user chose light.
 */
(function () {
    const syncThemePressed = (enabled) => {
        document.querySelectorAll("#dark-mode-toggle").forEach((button) => {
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
})();
