tailwind.config = {
    darkMode: "class",
    theme: {
        extend: {
            fontFamily: {
                display: ["Space Grotesk", "system-ui", "sans-serif"],
                body: ["Inter", "system-ui", "sans-serif"],
            },
            colors: {
                ink: {
                    950: "#07090f",
                    900: "#0b0f1a",
                    800: "#121826",
                    700: "#1a2234",
                    600: "#243047",
                },
                accent: {
                    300: "#7dd3fc",
                    400: "#38bdf8",
                    500: "#0ea5e9",
                    600: "#0284c7",
                },
            },
            boxShadow: {
                glow: "0 0 40px -10px rgba(14, 165, 233, 0.35)",
                card: "0 20px 50px -24px rgba(0, 0, 0, 0.55)",
            },
            backgroundImage: {
                "grid-fade":
                    "linear-gradient(to right, rgba(148,163,184,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.06) 1px, transparent 1px)",
            },
        },
    },
};
