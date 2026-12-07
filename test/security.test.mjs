import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = new URL("..", import.meta.url);

function read(rel) {
    return fs.readFileSync(new URL(rel, root), "utf8");
}

test("public config has placeholders and no secret key", () => {
    const config = read("js/config.js");
    assert.match(config, /YOUR_PROJECT_REF/);
    assert.match(config, /YOUR_SUPABASE_ANON_KEY/);
    assert.match(config, /YOUR_OWNER_EMAIL/);
    assert.doesNotMatch(config, /service_role\s*[:=]\s*["'][A-Za-z0-9._-]{20,}/);
    assert.doesNotMatch(config, /sb_secret_/);
});

test("the migration locks writes to the owner email with row level security", () => {
    const sql = read("supabase/migrations/20261207120000_create_posts.sql");
    assert.match(sql, /YOUR_OWNER_EMAIL/);
    assert.match(sql, /enable row level security/i);
    assert.match(sql, /for select/i);
    assert.match(sql, /for insert/i);
    assert.match(sql, /for update/i);
    assert.match(sql, /for delete/i);
    assert.match(sql, /auth\.jwt\(\) ->> 'email'/);
    assert.match(sql, /private\.owner_email\(\)/);
    assert.match(sql, /grant select \(id, title, content, created_at\)/);
    assert.match(sql, /grant insert \(title, content, created_at, author_email\)[\s\S]*to authenticated/);
    assert.doesNotMatch(sql, /grant insert[\s\S]*to anon/);
    assert.doesNotMatch(sql, /sb_secret_/);
});

test("the browser asks Supabase to send and verify the email code", () => {
    const client = read("js/blog-store.js");
    assert.match(client, /shouldCreateUser:\s*false/);
    assert.match(client, /type:\s*"email"/);
    assert.match(client, /signInWithOtp/);
    assert.match(client, /verifyOtp/);
    assert.doesNotMatch(client, /Math\.random/);
    assert.doesNotMatch(client, /localStorage\.setItem\(STORAGE_KEY/);
});

test("the compose form is hidden until script shows it", () => {
    const page = read("blog-create.html");
    assert.match(page, /id="create-form"[^>]*hidden/);
    assert.match(page, /noindex, nofollow/);
    assert.doesNotMatch(page, /localStorage/);
});

test("tracked files do not contain a real service key", () => {
    const files = [
        "js/config.js",
        "js/blog-store.js",
        "js/owner-auth.js",
        "blog.html",
        "blog-create.html",
        "blog-post.html",
        "index.html",
        "supabase/migrations/20261207120000_create_posts.sql",
        "supabase/README.md",
    ];
    for (const file of files) {
        const text = read(file);
        assert.doesNotMatch(text, /sb_secret_/, file);
        assert.doesNotMatch(text, /SUPABASE_SERVICE_ROLE/, file);
    }
});

test("pages still point at the shared stylesheet", () => {
    for (const file of ["index.html", "blog.html", "blog-create.html", "blog-post.html"]) {
        assert.match(read(file), /css\/site\.css/, file);
    }
    assert.equal(fs.existsSync(path.join(fileURLToPath(root), "css/site.css")), true);
});

function fileURLToPath(url) {
    return decodeURIComponent(url.pathname);
}
