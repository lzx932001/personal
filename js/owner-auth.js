/**
 * Owner sign-in UI. Supabase emails the 6-digit code and checks it.
 * The compose form stays hidden until that session belongs to the owner.
 */
(function () {
    let pendingEmail = "";

    function el(id) {
        return document.getElementById(id);
    }

    function showError(message) {
        const errorEl = el("auth-error");
        if (!errorEl) return;
        errorEl.textContent = message || "";
        errorEl.classList.toggle("hidden", !message);
    }

    function showStatus(message) {
        const statusEl = el("auth-status");
        if (statusEl) statusEl.textContent = message || "";
    }

    function setBusy(button, busy, busyLabel) {
        if (!button) return;
        if (busy) {
            button.dataset.label = button.textContent;
            button.textContent = busyLabel;
            button.disabled = true;
        } else {
            button.textContent = button.dataset.label || button.textContent;
            button.disabled = false;
        }
    }

    function render(root) {
        root.innerHTML = `
            <div class="surface rounded-2xl p-6 shadow-card sm:p-8">
                <h2 class="font-display text-xl font-semibold">Owner sign in</h2>
                <p class="mt-2 text-sm text-slate-600 dark:text-slate-400">
                    Publishing emails a 6-digit code to the owner. Supabase checks the code. This page never creates it.
                </p>
                <form id="otp-request-form" class="mt-5 space-y-4">
                    <div>
                        <label for="owner-email" class="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Email</label>
                        <input id="owner-email" name="email" type="email" autocomplete="email" required
                            class="w-full rounded-xl border border-slate-300 bg-white/60 px-4 py-3 text-sm outline-none transition focus:border-accent-500 focus:ring-2 focus:ring-accent-500/30 dark:border-white/10 dark:bg-ink-900/50 dark:focus:border-accent-400">
                    </div>
                    <button id="send-code" type="submit"
                        class="rounded-xl bg-accent-500 px-5 py-3 text-sm font-semibold text-white shadow-glow transition hover:bg-accent-600">
                        Email me a code
                    </button>
                </form>
                <form id="otp-verify-form" class="mt-5 hidden space-y-4">
                    <div>
                        <label for="otp-code" class="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">6-digit code</label>
                        <input id="otp-code" name="otp" type="text" inputmode="numeric" autocomplete="one-time-code"
                            pattern="[0-9]{6}" minlength="6" maxlength="6" required
                            class="w-full rounded-xl border border-slate-300 bg-white/60 px-4 py-3 text-base tracking-[0.3em] outline-none transition focus:border-accent-500 focus:ring-2 focus:ring-accent-500/30 dark:border-white/10 dark:bg-ink-900/50 dark:focus:border-accent-400">
                    </div>
                    <p id="otp-help" class="text-sm text-slate-600 dark:text-slate-400">Enter the code from the email. It expires on the schedule set in Supabase.</p>
                    <div class="flex flex-wrap gap-3">
                        <button id="verify-code" type="submit"
                            class="rounded-xl bg-accent-500 px-5 py-3 text-sm font-semibold text-white shadow-glow transition hover:bg-accent-600">
                            Verify code
                        </button>
                        <button id="resend-code" type="button"
                            class="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold dark:border-white/15">
                            Email a new code
                        </button>
                        <button id="change-email" type="button"
                            class="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold dark:border-white/15">
                            Use a different email
                        </button>
                    </div>
                </form>
                <p id="auth-status" class="mt-4 text-sm text-slate-600 dark:text-slate-300" role="status"></p>
                <p id="auth-error" class="mt-2 hidden text-sm font-medium text-rose-500" role="alert"></p>
            </div>
        `;
    }

    function showRequestStep() {
        el("otp-request-form")?.classList.remove("hidden");
        el("otp-verify-form")?.classList.add("hidden");
    }

    function showVerifyStep() {
        el("otp-request-form")?.classList.add("hidden");
        el("otp-verify-form")?.classList.remove("hidden");
        el("otp-code")?.focus();
    }

    async function sendCode(email, button) {
        showError("");
        showStatus("");
        setBusy(button, true, "Sending…");
        try {
            const result = await window.BlogStore.requestEmailCode(email);
            pendingEmail = result.email;
            showVerifyStep();
            showStatus("Code sent. Check that inbox and enter the 6-digit code.");
        } catch (err) {
            showError(err.message || "Could not send the code.");
        } finally {
            setBusy(button, false);
        }
    }

    function bind(root) {
        root.querySelector("#otp-request-form")?.addEventListener("submit", (event) => {
            event.preventDefault();
            const email = el("owner-email")?.value || "";
            void sendCode(email, el("send-code"));
        });

        root.querySelector("#otp-verify-form")?.addEventListener("submit", async (event) => {
            event.preventDefault();
            showError("");
            const button = el("verify-code");
            setBusy(button, true, "Checking…");
            try {
                await window.BlogStore.verifyEmailCode(pendingEmail, el("otp-code")?.value || "");
                showStatus("Signed in.");
                showRequestStep();
                await refresh();
            } catch (err) {
                showError(err.message || "Could not verify the code.");
            } finally {
                setBusy(button, false);
            }
        });

        el("resend-code")?.addEventListener("click", () => {
            void sendCode(pendingEmail || el("owner-email")?.value || "", el("resend-code"));
        });

        el("change-email")?.addEventListener("click", () => {
            pendingEmail = "";
            showError("");
            showStatus("");
            showRequestStep();
            el("owner-email")?.focus();
        });
    }

    async function refresh() {
        let detail = { configured: false, owner: false, email: "" };
        try {
            if (!window.BlogStore.isConfigured()) {
                detail = { configured: false, owner: false, email: "" };
            } else {
                const session = await window.BlogStore.getSession();
                const owner = window.BlogStore.isOwnerSession(session);
                detail = {
                    configured: true,
                    owner,
                    email: owner && session.user ? session.user.email : "",
                };
            }
        } catch (err) {
            detail = { configured: true, owner: false, email: "", error: err.message || "Could not check the session." };
            showError(detail.error);
        }
        window.dispatchEvent(new CustomEvent("owner-session", { detail }));
        return detail;
    }

    const root = document.getElementById("auth-root");
    if (root) {
        render(root);
        bind(root);
    }

    document.getElementById("sign-out")?.addEventListener("click", async () => {
        showError("");
        try {
            await window.BlogStore.signOut();
            showStatus("Signed out.");
            showRequestStep();
            await refresh();
        } catch (err) {
            showError(err.message || "Could not sign out.");
        }
    });

    document.getElementById("owner-signin-toggle")?.addEventListener("click", () => {
        root?.classList.remove("hidden");
        el("owner-email")?.focus();
    });

    window.OwnerAuth = { refresh };
})();
