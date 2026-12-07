/**
 * Public Supabase settings for the posts pages.
 *
 * The anon (publishable) key is meant to ship in the browser.
 * Never put the service_role key, or the new secret key, in this file.
 *
 * Replace all three placeholders. Use the same owner email in
 * supabase/migrations/20261207120000_create_posts.sql.
 * Setup steps: supabase/README.md
 */
window.SITE_CONFIG = {
    supabaseUrl: "https://YOUR_PROJECT_REF.supabase.co",
    supabaseAnonKey: "YOUR_SUPABASE_ANON_KEY",
    ownerEmail: "YOUR_OWNER_EMAIL",
};
