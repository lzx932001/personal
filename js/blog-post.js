import { escapeHtml, formatPostDate, loadPost, renderPostBody } from "./posts.js";

const article = document.getElementById("post-article");
const statusEl = document.getElementById("post-status");
const params = new URLSearchParams(window.location.search);
const slug = params.get("slug") || "";

try {
    const post = await loadPost(slug);
    if (!post) {
        if (statusEl) statusEl.textContent = "This post is not on the site.";
        document.title = "Post not found | Lim Zong Xin";
    } else {
        const date = formatPostDate(post.date);
        const tags = post.tags.map((tag) => `<span class="chip">${escapeHtml(tag)}</span>`).join("");
        document.title = `${post.title} | Lim Zong Xin`;
        const description = document.querySelector('meta[name="description"]');
        if (description) description.setAttribute("content", post.summary || post.title);

        if (article) {
            article.innerHTML = `
                <p class="text-xs font-semibold uppercase tracking-[0.16em] text-accent-600 dark:text-accent-400">Post</p>
                <h1 class="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">${escapeHtml(post.title)}</h1>
                <time class="mt-3 block text-sm text-slate-500 dark:text-slate-400" datetime="${escapeHtml(post.date)}">${escapeHtml(date)}</time>
                ${tags ? `<div class="mt-4 flex flex-wrap gap-2">${tags}</div>` : ""}
                <div class="prose-post mt-8 text-slate-700 dark:text-slate-200">${renderPostBody(post.body)}</div>
            `;
            article.classList.remove("hidden");
        }
    }
} catch (error) {
    if (statusEl) statusEl.textContent = "This post could not be loaded. Refresh the page in a moment.";
}
