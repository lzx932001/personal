/**
 * Mini-game nav dropdown.
 * Add a game by appending { name, href } to MINI_GAMES.
 */
(function () {
    const MINI_GAMES = [
        {
            name: "Little Customs",
            href: "https://lzx932001.github.io/little-customs-play/",
        },
        {
            name: "One Life, Your Call",
            href: "https://lzx932001.github.io/one-life-your-call-play/",
        },
    ];

    const dropdown = document.querySelector("[data-minigame-dropdown]");
    if (!dropdown) return;

    const button = dropdown.querySelector("[data-minigame-toggle]");
    const menu = dropdown.querySelector("[data-minigame-menu]");
    if (!button || !menu) return;

    const hoverQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    let pinned = false;
    let closeTimer = 0;

    const items = () => Array.from(menu.querySelectorAll('[role="menuitem"]'));

    const isOpen = () => button.getAttribute("aria-expanded") === "true";

    const setOpen = (open) => {
        button.setAttribute("aria-expanded", String(open));
        menu.hidden = !open;
        dropdown.classList.toggle("is-open", open);
        if (!open) pinned = false;
    };

    const openMenu = ({ pin = false, focusIndex = -1 } = {}) => {
        window.clearTimeout(closeTimer);
        if (pin) pinned = true;
        setOpen(true);
        if (focusIndex >= 0) {
            items()[focusIndex]?.focus();
        }
    };

    const closeMenu = ({ restoreFocus = false } = {}) => {
        window.clearTimeout(closeTimer);
        setOpen(false);
        if (restoreFocus) button.focus();
    };

    const renderGames = () => {
        menu.replaceChildren();
        MINI_GAMES.forEach((game) => {
            const item = document.createElement("li");
            item.setAttribute("role", "none");

            const link = document.createElement("a");
            link.href = game.href;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.className = "nav-dropdown-item";
            link.setAttribute("role", "menuitem");
            link.textContent = game.name;

            item.appendChild(link);
            menu.appendChild(item);
        });
    };

    renderGames();
    setOpen(false);

    button.addEventListener("click", () => {
        if (isOpen() && pinned) {
            closeMenu();
            return;
        }
        openMenu({ pin: true });
    });

    button.addEventListener("keydown", (event) => {
        if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openMenu({ pin: true, focusIndex: 0 });
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            openMenu({ pin: true, focusIndex: items().length - 1 });
        }
    });

    dropdown.addEventListener("pointerenter", (event) => {
        if (event.pointerType !== "mouse" || !hoverQuery.matches) return;
        openMenu();
    });

    dropdown.addEventListener("pointerleave", (event) => {
        if (event.pointerType !== "mouse" || !hoverQuery.matches || pinned) return;
        closeTimer = window.setTimeout(() => {
            if (!dropdown.matches(":hover") && !dropdown.contains(document.activeElement)) {
                closeMenu();
            }
        }, 160);
    });

    menu.addEventListener("keydown", (event) => {
        const links = items();
        const currentIndex = links.indexOf(document.activeElement);

        if (event.key === "ArrowDown") {
            event.preventDefault();
            links[(currentIndex + 1) % links.length]?.focus();
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            links[(currentIndex - 1 + links.length) % links.length]?.focus();
        } else if (event.key === "Home") {
            event.preventDefault();
            links[0]?.focus();
        } else if (event.key === "End") {
            event.preventDefault();
            links[links.length - 1]?.focus();
        } else if (event.key === "Escape") {
            event.preventDefault();
            closeMenu({ restoreFocus: true });
        } else if (event.key === "Tab") {
            closeMenu();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && isOpen()) {
            event.preventDefault();
            closeMenu({ restoreFocus: true });
        }
    });

    document.addEventListener("pointerdown", (event) => {
        if (!isOpen()) return;
        if (!dropdown.contains(event.target)) {
            closeMenu();
        }
    });

    document.addEventListener("focusin", (event) => {
        if (!isOpen()) return;
        if (!dropdown.contains(event.target)) {
            closeMenu();
        }
    });
})();
