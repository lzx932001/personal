import { escapeHtml, formatPostDate, loadIndex } from "./posts.js";

const listEl = document.getElementById("posts-list");
const emptyEl = document.getElementById("empty-state");
const statusEl = document.getElementById("posts-status");

function card(post) {
    const date = formatPostDate(post.date);
    const tags = Array.isArray(post.tags)
        ? post.tags.map((tag) => `<span class="chip">${escapeHtml(tag)}</span>`).join("")
        : "";
    return `
        <a href="blog-post.html?slug=${encodeURIComponent(post.slug)}"
            class="post-card surface block rounded-2xl p-6 shadow-card transition duration-300 hover:-translate-y-0.5">
            <time class="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400" datetime="${escapeHtml(post.date)}">${escapeHtml(date)}</time>
            <h2 class="mt-2 font-display text-xl font-semibold text-slate-900 dark:text-white">${escapeHtml(post.title)}</h2>
            ${post.summary ? `<p class="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">${escapeHtml(post.summary)}</p>` : ""}
            ${tags ? `<div class="mt-4 flex flex-wrap gap-2">${tags}</div>` : ""}
        </a>
    `;
}

try {
    const posts = await loadIndex();
    if (!posts.length) {
        emptyEl?.classList.remove("hidden");
    } else {
        emptyEl?.classList.add("hidden");
        if (listEl) listEl.innerHTML = posts.map(card).join("");
    }
} catch (error) {
    if (statusEl) statusEl.textContent = "Posts could not be loaded. Refresh the page in a moment.";
}
