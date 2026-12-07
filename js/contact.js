/**
 * Keep the contact form on this page when JavaScript is available.
 * Without JavaScript the form still posts to Formspree.
 */
(function () {
    const form = document.querySelector('form[action*="formspree.io"]');
    if (!form) return;

    const status = document.getElementById("contact-status");
    const button = form.querySelector('button[type="submit"]');

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (button) button.disabled = true;
        if (status) status.textContent = "Sending…";

        try {
            const response = await fetch(form.action, {
                method: "POST",
                body: new FormData(form),
                headers: { Accept: "application/json" },
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                const detail = data.error || (Array.isArray(data.errors) ? data.errors.map((item) => item.message).filter(Boolean).join(" ") : "");
                throw new Error(detail || "Could not send the message. Please try again.");
            }
            form.reset();
            if (status) status.textContent = "Thanks — your message is on its way.";
        } catch (err) {
            if (status) status.textContent = err.message || "Could not send the message. Please try again.";
        } finally {
            if (button) button.disabled = false;
        }
    });
})();
