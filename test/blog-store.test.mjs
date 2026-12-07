import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../js/blog-store.js", import.meta.url), "utf8");

function memoryStorage(initial = {}) {
    const store = new Map(Object.entries(initial));
    return {
        getItem: (key) => (store.has(key) ? store.get(key) : null),
        setItem: (key, value) => store.set(key, String(value)),
        removeItem: (key) => store.delete(key),
    };
}

function jwt(payload) {
    const part = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
    return `${part({ alg: "none", typ: "JWT" })}.${part(payload)}.sig`;
}

function load(setup) {
    const context = {
        console,
        atob,
        btoa,
        localStorage: memoryStorage(),
    };
    context.window = context;
    setup(context);
    vm.createContext(context);
    vm.runInContext(source, context);
    return context;
}

function configured(overrides = {}) {
    return {
        supabaseUrl: "https://exampleproject.supabase.co",
        supabaseAnonKey: "sb_publishable_example_key_123456",
        ownerEmail: "owner@example.com",
        ...overrides,
    };
}

function fakeSupabase(api) {
    function builder() {
        const chain = {
            select(columns) {
                api.selects.push(columns);
                return chain;
            },
            order() {
                return chain;
            },
            eq() {
                return chain;
            },
            insert(payload) {
                api.inserts.push(payload);
                if (api.insertError) return chain;
                return chain;
            },
            delete() {
                api.deletes += 1;
                return chain;
            },
            maybeSingle() {
                return Promise.resolve(api.one);
            },
            single() {
                if (api.insertError) return Promise.resolve({ data: null, error: api.insertError });
                return Promise.resolve(api.one);
            },
            then(resolve, reject) {
                const result = api.listError
                    ? { data: null, error: api.listError }
                    : { data: api.rows, error: null };
                return Promise.resolve(result).then(resolve, reject);
            },
        };
        return chain;
    }

    return {
        createClient(url, key) {
            api.urls.push(url);
            api.keys.push(key);
            return {
                auth: {
                    signInWithOtp: async (args) => {
                        api.otp.push(args);
                        return { data: { user: null, session: null }, error: api.otpError || null };
                    },
                    verifyOtp: async (args) => {
                        api.verify.push(args);
                        if (api.verifyError) return { data: {}, error: api.verifyError };
                        api.session = api.nextSession;
                        return { data: { session: api.session }, error: null };
                    },
                    getSession: async () => ({ data: { session: api.session }, error: null }),
                    signOut: async () => {
                        api.signOuts += 1;
                        api.session = null;
                        return { error: null };
                    },
                },
                from(table) {
                    api.tables.push(table);
                    return builder();
                },
            };
        },
    };
}

function apiState() {
    return {
        urls: [],
        keys: [],
        otp: [],
        verify: [],
        inserts: [],
        selects: [],
        tables: [],
        deletes: 0,
        signOuts: 0,
        rows: [],
        one: { data: null, error: null },
        session: null,
        nextSession: null,
    };
}

test("placeholders are not treated as a configured project", () => {
    const blog = load((ctx) => {
        ctx.SITE_CONFIG = {
            supabaseUrl: "https://YOUR_PROJECT_REF.supabase.co",
            supabaseAnonKey: "YOUR_SUPABASE_ANON_KEY",
            ownerEmail: "YOUR_OWNER_EMAIL",
        };
    }).BlogStore;
    assert.equal(blog.isConfigured(), false);
});

test("a trailing slash still counts as configured", () => {
    const blog = load((ctx) => {
        ctx.SITE_CONFIG = configured({ supabaseUrl: "https://exampleproject.supabase.co/" });
    }).BlogStore;
    assert.equal(blog.isConfigured(), true);
});

test("the service role key is refused before a client is created", async () => {
    const api = apiState();
    const blog = load((ctx) => {
        ctx.SITE_CONFIG = configured({ supabaseAnonKey: jwt({ role: "service_role" }) });
        ctx.supabase = fakeSupabase(api);
    }).BlogStore;
    await assert.rejects(blog.getSession(), /service role key/i);
    assert.equal(api.urls.length, 0);
});

test("requesting a code does not create a user and does not return a code", async () => {
    const api = apiState();
    const blog = load((ctx) => {
        ctx.SITE_CONFIG = configured();
        ctx.supabase = fakeSupabase(api);
    }).BlogStore;
    const result = await blog.requestEmailCode(" owner@example.com ");
    assert.equal(result.email, "owner@example.com");
    assert.equal(api.otp.length, 1);
    assert.equal(api.otp[0].options.shouldCreateUser, false);
    assert.equal(JSON.stringify(result).includes("token"), false);
});

test("a missing account is explained without sending a code onward", async () => {
    const api = apiState();
    api.otpError = { message: "Signups not allowed for otp" };
    const blog = load((ctx) => {
        ctx.SITE_CONFIG = configured();
        ctx.supabase = fakeSupabase(api);
    }).BlogStore;
    await assert.rejects(blog.requestEmailCode("owner@example.com"), /Create the owner user/);
});

test("verify uses the email code type and signs out anyone who is not the owner", async () => {
    const api = apiState();
    api.nextSession = { user: { email: "other@example.com" } };
    const blog = load((ctx) => {
        ctx.SITE_CONFIG = configured();
        ctx.supabase = fakeSupabase(api);
    }).BlogStore;
    await assert.rejects(blog.verifyEmailCode("other@example.com", "123456"), /not allowed to publish/);
    assert.equal(api.verify[0].email, "other@example.com");
    assert.equal(api.verify[0].token, "123456");
    assert.equal(api.verify[0].type, "email");
    assert.equal(api.signOuts, 1);
});

test("an expired code is rejected", async () => {
    const api = apiState();
    api.verifyError = { message: "Token has expired or is invalid" };
    const blog = load((ctx) => {
        ctx.SITE_CONFIG = configured();
        ctx.supabase = fakeSupabase(api);
    }).BlogStore;
    await assert.rejects(blog.verifyEmailCode("owner@example.com", "000000"), /incorrect or has expired/);
});

test("public reads ask only for the public columns", async () => {
    const api = apiState();
    api.rows = [{
        id: "11111111-1111-4111-8111-111111111111",
        title: "Hello",
        content: "Body",
        created_at: "2026-12-07T00:00:00.000Z",
        author_email: "should-not-be-used",
    }];
    const blog = load((ctx) => {
        ctx.SITE_CONFIG = configured();
        ctx.supabase = fakeSupabase(api);
    }).BlogStore;
    const posts = await blog.getPosts();
    assert.equal(api.selects[0], "id, title, content, created_at");
    assert.equal(posts[0].title, "Hello");
    assert.equal(posts[0].publishedAt, "2026-12-07T00:00:00.000Z");
    assert.equal("author_email" in posts[0], false);
});

test("publishing requires the owner session and does not use localStorage", async () => {
    const api = apiState();
    api.session = { user: { email: "owner@example.com" } };
    api.one = {
        data: {
            id: "22222222-2222-4222-8222-222222222222",
            title: "Title",
            content: "Hello",
            created_at: "2026-12-07T03:00:00.000Z",
        },
        error: null,
    };
    const ctx = load((context) => {
        context.SITE_CONFIG = configured();
        context.supabase = fakeSupabase(api);
    });
    const post = await ctx.BlogStore.addPost({ title: " Title ", content: "Hello" });
    assert.equal(post.id, "22222222-2222-4222-8222-222222222222");
    assert.equal(api.inserts[0].title, "Title");
    assert.equal(api.inserts[0].content, "Hello");
    assert.equal(api.inserts[0].author_email, "owner@example.com");
    assert.doesNotMatch(ctx.BlogStore.addPost.toString(), /localStorage/);
    assert.equal(ctx.localStorage.getItem("lzx-blog-posts"), null);
});

test("row level security failures stay generic", async () => {
    const api = apiState();
    api.session = { user: { email: "owner@example.com" } };
    api.insertError = { message: "new row violates row-level security policy", code: "42501" };
    const blog = load((ctx) => {
        ctx.SITE_CONFIG = configured();
        ctx.supabase = fakeSupabase(api);
    }).BlogStore;
    await assert.rejects(
        blog.addPost({ title: "Title", content: "Hello" }),
        /don't have permission/i,
    );
});

test("legacy browser posts can be published and are then removed", async () => {
    const api = apiState();
    api.session = { user: { email: "owner@example.com" } };
    api.one = {
        data: {
            id: "33333333-3333-4333-8333-333333333333",
            title: "Old",
            content: "Note",
            created_at: "2024-01-02T00:00:00.000Z",
        },
        error: null,
    };
    const ctx = load((context) => {
        context.SITE_CONFIG = configured();
        context.supabase = fakeSupabase(api);
        context.localStorage = memoryStorage({
            "lzx-blog-posts": JSON.stringify([
                { title: "Old", content: "Note", publishedAt: "2024-01-02T00:00:00.000Z" },
            ]),
        });
    });
    const result = await ctx.BlogStore.publishLegacyPosts();
    assert.equal(result.publishedCount, 1);
    assert.equal(result.failedCount, 0);
    assert.equal(api.inserts[0].created_at, "2024-01-02T00:00:00.000Z");
    assert.equal(ctx.localStorage.getItem("lzx-blog-posts"), null);
});

test("post text is escaped before it becomes HTML", () => {
    const blog = load((ctx) => {
        ctx.SITE_CONFIG = configured();
    }).BlogStore;
    const html = blog.contentToHtml("<script>alert(1)</script>\n\nline");
    assert.equal(html.includes("<script>"), false);
    assert.match(html, /&lt;script&gt;/);
    assert.match(html, /<p /);
});
