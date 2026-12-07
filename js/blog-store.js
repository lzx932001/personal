/**
 * Shared posts for every visitor, stored in Supabase.
 * Writes are allowed only after the owner verifies the email code Supabase sends.
 * This file does not generate or check that code. Row Level Security does.
 * Browser-only posts from the old localStorage key can be published by the owner.
 */
(function (global) {
    const LEGACY_KEY = "lzx-blog-posts";
    let client;

    function siteConfig() {
        return global.SITE_CONFIG || {};
    }

    function decodeJwtPayload(key) {
        const parts = String(key).split(".");
        if (parts.length !== 3 || typeof global.atob !== "function") return null;
        try {
            const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
            const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
            return JSON.parse(global.atob(padded));
        } catch {
            return null;
        }
    }

    function isConfigured() {
        const cfg = siteConfig();
        const url = String(cfg.supabaseUrl || "").trim().replace(/\/$/, "");
        const key = String(cfg.supabaseAnonKey || "").trim();
        const email = String(cfg.ownerEmail || "").trim();
        if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) return false;
        if (url.includes("YOUR_PROJECT_REF")) return false;
        if (!key || key.includes("YOUR_SUPABASE_ANON_KEY") || key.length < 20) return false;
        if (!email || email.includes("YOUR_OWNER_EMAIL") || !email.includes("@")) return false;
        return true;
    }

    function ownerEmail() {
        return String(siteConfig().ownerEmail || "").trim().toLowerCase();
    }

    function isOwnerSession(session) {
        const email = session && session.user && session.user.email ? session.user.email : "";
        return Boolean(email) && email.toLowerCase() === ownerEmail();
    }

    function configError() {
        const err = new Error("Posts are not available until Supabase is configured in js/config.js.");
        err.code = "config";
        return err;
    }

    function getClient() {
        if (!isConfigured()) throw configError();
        const key = String(siteConfig().supabaseAnonKey || "").trim();
        const payload = decodeJwtPayload(key);
        if (payload && payload.role === "service_role") {
            const err = new Error("The service role key cannot be used in the website. Put the anon key in js/config.js.");
            err.code = "service_role";
            throw err;
        }
        if (!global.supabase || typeof global.supabase.createClient !== "function") {
            const err = new Error("The Supabase library failed to load.");
            err.code = "library";
            throw err;
        }
        if (!client) {
            client = global.supabase.createClient(String(siteConfig().supabaseUrl).trim().replace(/\/$/, ""), key, {
                auth: {
                    persistSession: true,
                    autoRefreshToken: true,
                    detectSessionInUrl: true,
                },
            });
        }
        return client;
    }

    function friendlyAuthError(error) {
        const msg = String((error && error.message) || "").toLowerCase();
        if (
            msg.includes("signups not allowed") ||
            msg.includes("user not found") ||
            msg.includes("signups are disabled")
        ) {
            return "No code was sent. Create the owner user in Supabase, then use that email.";
        }
        if (
            msg.includes("rate") ||
            msg.includes("only request") ||
            msg.includes("security purposes") ||
            msg.includes("once every") ||
            (error && error.status === 429)
        ) {
            return "Please wait a minute before requesting another code.";
        }
        if (msg.includes("expired") || msg.includes("invalid") || msg.includes("otp")) {
            return "That code is incorrect or has expired.";
        }
        return "Sign-in failed. Check the email and code, then try again.";
    }

    function friendlyPostError(error) {
        const msg = String((error && error.message) || "").toLowerCase();
        if (msg.includes("row-level security") || msg.includes("permission denied") || (error && error.code === "42501")) {
            return "You don't have permission to change posts.";
        }
        if (msg.includes("check constraint") || msg.includes("posts_title_length") || msg.includes("posts_content_length")) {
            return "The title or content is empty or too long.";
        }
        return "The posts service could not complete that request.";
    }

    function validatePost(title, content) {
        const cleanedTitle = String(title || "").replace(/\u0000/g, "").replace(/[\r\n]+/g, " ").trim();
        const cleanedContent = String(content || "").replace(/\u0000/g, "").replace(/\r\n/g, "\n").trim();
        if (!cleanedTitle) {
            throw new Error("Title is required.");
        }
        if (cleanedTitle.length > 200) {
            throw new Error("Title must be 200 characters or fewer.");
        }
        if (!cleanedContent) {
            throw new Error("Content is required.");
        }
        if (cleanedContent.length > 20000) {
            throw new Error("Content must be 20,000 characters or fewer.");
        }
        return { title: cleanedTitle, content: cleanedContent };
    }

    function mapPost(row) {
        return {
            id: row.id,
            title: row.title,
            content: row.content,
            publishedAt: row.created_at,
        };
    }

    function isUuid(value) {
        return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value || ""));
    }

    async function getSession() {
        const supabase = getClient();
        const { data, error } = await supabase.auth.getSession();
        if (error) throw new Error(friendlyAuthError(error));
        return data.session || null;
    }

    async function requireOwner() {
        const session = await getSession();
        if (!isOwnerSession(session)) {
            throw new Error("Sign in as the site owner before changing posts.");
        }
        return session;
    }

    async function requestEmailCode(email) {
        const cleaned = String(email || "").trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
            throw new Error("Enter a valid email address.");
        }
        const supabase = getClient();
        const { error } = await supabase.auth.signInWithOtp({
            email: cleaned,
            options: { shouldCreateUser: false },
        });
        if (error) throw new Error(friendlyAuthError(error));
        return { email: cleaned };
    }

    async function verifyEmailCode(email, token) {
        const code = String(token || "").replace(/\s+/g, "");
        if (!/^\d{6}$/.test(code)) {
            throw new Error("Enter the 6-digit code from the email.");
        }
        const supabase = getClient();
        const { data, error } = await supabase.auth.verifyOtp({
            email: String(email || "").trim(),
            token: code,
            type: "email",
        });
        if (error) throw new Error(friendlyAuthError(error));
        const session = data && (data.session || null);
        if (!isOwnerSession(session)) {
            await supabase.auth.signOut();
            throw new Error("That account is not allowed to publish on this site.");
        }
        return session;
    }

    async function signOut() {
        const supabase = getClient();
        const { error } = await supabase.auth.signOut();
        if (error) throw new Error(friendlyAuthError(error));
    }

    async function getPosts() {
        const supabase = getClient();
        const { data, error } = await supabase
            .from("posts")
            .select("id, title, content, created_at")
            .order("created_at", { ascending: false });
        if (error) throw new Error(friendlyPostError(error));
        return (data || []).map(mapPost);
    }

    async function getPostById(id) {
        if (!isUuid(id)) return null;
        const supabase = getClient();
        const { data, error } = await supabase
            .from("posts")
            .select("id, title, content, created_at")
            .eq("id", id)
            .maybeSingle();
        if (error) throw new Error(friendlyPostError(error));
        return data ? mapPost(data) : null;
    }

    async function addPost({ title, content, publishedAt }) {
        const session = await requireOwner();
        const cleaned = validatePost(title, content);
        const payload = {
            title: cleaned.title,
            content: cleaned.content,
            author_email: session.user.email,
        };
        if (publishedAt) {
            const date = new Date(publishedAt);
            if (!Number.isNaN(date.getTime())) payload.created_at = date.toISOString();
        }
        const supabase = getClient();
        const { data, error } = await supabase
            .from("posts")
            .insert(payload)
            .select("id, title, content, created_at")
            .single();
        if (error) throw new Error(friendlyPostError(error));
        return mapPost(data);
    }

    async function deletePost(id) {
        await requireOwner();
        if (!isUuid(id)) throw new Error("Post not found.");
        const supabase = getClient();
        const { error } = await supabase.from("posts").delete().eq("id", id);
        if (error) throw new Error(friendlyPostError(error));
    }

    function readLegacyPosts() {
        try {
            const raw = global.localStorage.getItem(LEGACY_KEY);
            const posts = raw ? JSON.parse(raw) : [];
            if (!Array.isArray(posts)) return [];
            return posts.filter((post) => post && typeof post.title === "string" && typeof post.content === "string");
        } catch {
            return [];
        }
    }

    async function publishLegacyPosts() {
        const remaining = readLegacyPosts();
        const published = [];
        const failed = [];
        for (const post of remaining) {
            try {
                published.push(await addPost({
                    title: post.title,
                    content: post.content,
                    publishedAt: post.publishedAt,
                }));
            } catch {
                failed.push(post);
            }
        }
        if (failed.length) {
            global.localStorage.setItem(LEGACY_KEY, JSON.stringify(failed));
        } else {
            global.localStorage.removeItem(LEGACY_KEY);
        }
        return { publishedCount: published.length, failedCount: failed.length };
    }

    function formatPublishDate(isoString, options) {
        if (!isoString) return "";
        const date = new Date(isoString);
        if (Number.isNaN(date.getTime())) return "";
        return date.toLocaleDateString(undefined, options || {
            year: "numeric",
            month: "long",
            day: "numeric",
        });
    }

    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function contentToHtml(content) {
        const escaped = escapeHtml(content || "");
        return escaped
            .split(/\n{2,}/)
            .map((block) => `<p class="mb-4 last:mb-0 leading-relaxed">${block.replace(/\n/g, "<br>")}</p>`)
            .join("");
    }

    global.BlogStore = {
        isConfigured,
        isOwnerSession,
        ownerEmail,
        getSession,
        requestEmailCode,
        verifyEmailCode,
        signOut,
        getPosts,
        getPostById,
        addPost,
        deletePost,
        readLegacyPosts,
        publishLegacyPosts,
        validatePost,
        formatPublishDate,
        escapeHtml,
        contentToHtml,
    };
})(window);
