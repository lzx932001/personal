/**
 * Client-side blog storage for the static portfolio site.
 * Posts are saved in this browser via localStorage.
 */
(function (global) {
    const STORAGE_KEY = "lzx-blog-posts";

    function getPosts() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            const posts = raw ? JSON.parse(raw) : [];
            return Array.isArray(posts) ? posts : [];
        } catch {
            return [];
        }
    }

    function savePosts(posts) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
    }

    function createId() {
        if (global.crypto && typeof global.crypto.randomUUID === "function") {
            return global.crypto.randomUUID();
        }
        return "post-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
    }

    function addPost({ title, content }) {
        const cleanedTitle = (title || "").trim();
        const cleanedContent = (content || "").trim();

        if (!cleanedTitle) {
            throw new Error("Title is required.");
        }
        if (!cleanedContent) {
            throw new Error("Blog content is required.");
        }

        const post = {
            id: createId(),
            title: cleanedTitle,
            content: cleanedContent,
            publishedAt: new Date().toISOString(),
        };

        const posts = getPosts();
        posts.unshift(post);
        savePosts(posts);
        return post;
    }

    function getPostById(id) {
        if (!id) return null;
        return getPosts().find((post) => post.id === id) || null;
    }

    function deletePost(id) {
        const next = getPosts().filter((post) => post.id !== id);
        savePosts(next);
        return next;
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

    /** Plain text → safe HTML with paragraphs and line breaks */
    function contentToHtml(content) {
        const escaped = escapeHtml(content || "");
        return escaped
            .split(/\n{2,}/)
            .map((block) => `<p class="mb-4 last:mb-0 leading-relaxed">${block.replace(/\n/g, "<br>")}</p>`)
            .join("");
    }

    global.BlogStore = {
        getPosts,
        addPost,
        getPostById,
        deletePost,
        formatPublishDate,
        escapeHtml,
        contentToHtml,
    };
})(window);
