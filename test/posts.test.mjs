import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { isSlug, parsePost } from "../js/front-matter.js";
import { renderMarkdown, safeUrl, sanitizeHtml } from "../js/markdown.js";
import { sortPosts } from "../js/posts.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const sample = `---
title: Second
date: 2026-01-02
summary: A later note
tags:
  - a
  - b
---

Hello **there**.

<script>alert(1)</script>

[bad](javascript:alert(1))

[ok](https://example.com)
`;

const parsed = parsePost(sample, "second");
assert.equal(parsed.title, "Second");
assert.equal(parsed.date, "2026-01-02");
assert.deepEqual(parsed.tags, ["a", "b"]);
assert.equal(isSlug("../etc/passwd"), false);
assert.equal(isSlug("hello-from-my-new-blog"), true);

const html = renderMarkdown(parsed.body);
assert.match(html, /<strong>there<\/strong>/);
assert.doesNotMatch(html, /<script/i);
assert.doesNotMatch(html, /javascript:/i);
assert.match(html, /href="https:\/\/example.com"/);
assert.equal(safeUrl("javascript:alert(1)"), "");

const sorted = sortPosts([
    { slug: "old", title: "Old", date: "2024-01-01" },
    { slug: "new", title: "New", date: "2026-12-07" },
    { slug: "mid", title: "Mid", date: "2025-06-01" },
]);
assert.deepEqual(sorted.map((post) => post.slug), ["new", "mid", "old"]);

execFileSync(process.execPath, ["scripts/build-posts-index.mjs"], { cwd: root });
const index = JSON.parse(fs.readFileSync(path.join(root, "posts/index.json"), "utf8"));
const hello = index.posts.find((post) => post.slug === "hello-from-my-new-blog");
assert.ok(hello, "hello post is in the index");
assert.equal(hello.title, "Hello from my new blog");
assert.equal(hello.date, "2026-12-07");
assert.ok(index.posts.every((post, i, all) => i === 0 || all[i - 1].date >= post.date));

const hostile = renderMarkdown('<img src="x" onerror="alert(1)"><a href="javascript:alert(1)">x</a>\n\n**ok**');
assert.match(hostile, /&lt;img/);
assert.doesNotMatch(hostile, /<img/i);
assert.match(hostile, /<strong>ok<\/strong>/);

const dirty = sanitizeHtml('<img src="x" onerror="alert(1)"><script>alert(1)</script><a href="javascript:alert(1)">x</a><p>ok</p>');
assert.doesNotMatch(dirty, /onerror/i);
assert.doesNotMatch(dirty, /<script/i);
assert.doesNotMatch(dirty, /javascript:/i);
assert.match(dirty, /<p>ok<\/p>/);

console.log("posts tests passed");
