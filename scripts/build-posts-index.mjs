import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isSlug, parsePost } from "../js/front-matter.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const postsDir = path.join(root, "posts");

function firstParagraph(body) {
    const chunk = String(body || "")
        .split(/\n{2,}/)
        .map((part) => part.trim())
        .find(Boolean);
    if (!chunk) return "";
    const plain = chunk
        .replace(/^#{1,3}\s+/, "")
        .replace(/!\[[^\]]*]\([^)]*\)/g, "")
        .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
        .replace(/[*_`>#-]/g, "")
        .replace(/\s+/g, " ")
        .trim();
    return plain.length > 180 ? `${plain.slice(0, 177).trim()}…` : plain;
}

const files = fs.readdirSync(postsDir).filter((name) => name.endsWith(".md"));
const posts = [];

for (const file of files) {
    const slug = file.slice(0, -3);
    if (!isSlug(slug)) {
        throw new Error(`Post filename must be lowercase words separated by hyphens: ${file}`);
    }
    const parsed = parsePost(fs.readFileSync(path.join(postsDir, file), "utf8"), slug);
    if (!parsed.title) throw new Error(`${file} is missing a title.`);
    if (!parsed.date) throw new Error(`${file} is missing a YYYY-MM-DD date.`);
    posts.push({
        slug,
        title: parsed.title,
        date: parsed.date,
        summary: parsed.summary || firstParagraph(parsed.body),
        tags: parsed.tags,
    });
}

posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

const output = `${JSON.stringify({ posts }, null, 2)}\n`;
fs.writeFileSync(path.join(postsDir, "index.json"), output);
console.log(`Wrote ${posts.length} post${posts.length === 1 ? "" : "s"} to posts/index.json`);
