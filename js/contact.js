(function () {
    const form = document.getElementById("contact-form");
    const status = document.getElementById("contact-status");
    if (!form || !status) return;

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const honeypot = form.querySelector('[name="_gotcha"]');
        if (honeypot && honeypot.value) {
            status.textContent = "Thanks. Your message is on its way.";
            form.reset();
            return;
        }

        status.textContent = "Sending…";
        const button = form.querySelector('button[type="submit"]');
        if (button) button.disabled = true;

        try {
            const response = await fetch(form.action, {
                method: "POST",
                body: new FormData(form),
                headers: { Accept: "application/json" },
            });
            if (!response.ok) throw new Error("Formspree rejected the message.");
            form.reset();
            status.textContent = "Thanks. Your message is on its way.";
        } catch (error) {
            status.textContent = "The message could not be sent. You can try again, or email directly.";
        } finally {
            if (button) button.disabled = false;
        }
    });
})();
