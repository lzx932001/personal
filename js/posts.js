import { isSlug, parsePost } from "./front-matter.js";
import { escapeHtml, renderMarkdown } from "./markdown.js";

const INDEX_URL = "posts/index.json";

export function formatPostDate(isoDate) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || ""));
    if (!match) return "";
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
    });
}

export function sortPosts(posts) {
    return [...posts].sort((a, b) => {
        const byDate = String(b.date || "").localeCompare(String(a.date || ""));
        if (byDate !== 0) return byDate;
        return String(a.slug || "").localeCompare(String(b.slug || ""));
    });
}

export async function loadIndex() {
    const response = await fetch(INDEX_URL, { cache: "no-cache" });
    if (!response.ok) throw new Error("Could not load posts.");
    const data = await response.json();
    const posts = Array.isArray(data.posts) ? data.posts : [];
    return sortPosts(posts.filter((post) => post && isSlug(post.slug) && post.title));
}

export async function loadPost(slug) {
    if (!isSlug(slug)) return null;
    const response = await fetch(`posts/${slug}.md`, { cache: "no-cache" });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error("Could not load this post.");
    const post = parsePost(await response.text(), slug);
    if (!post.title) post.title = slug;
    return post;
}

export function renderPostBody(markdown) {
    return renderMarkdown(markdown);
}

export { escapeHtml };
