-- Posts for https://lzx932001.github.io/personal/
--
-- Run this once in the Supabase SQL editor, after you replace YOUR_OWNER_EMAIL
-- with the site owner's real email address. The insert below is rejected on
-- purpose while the placeholder is still there.
--
-- Use the same address in js/config.js (ownerEmail).
-- Do not add the "private" schema to API Exposed schemas.
-- Never use the service_role / secret key in the website.

create schema if not exists private;

revoke all on schema private from public;
revoke all on schema private from anon, authenticated;

create table if not exists private.site_owner (
    id boolean primary key default true check (id),
    email text not null,
    constraint site_owner_email_format check (
        email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    )
);

comment on table private.site_owner is
    'One row. This email is the only account allowed to insert, update, or delete posts.';

alter table private.site_owner enable row level security;
revoke all on table private.site_owner from public, anon, authenticated;

-- First run stores the owner. Re-running does not overwrite an email you already set.
insert into private.site_owner (id, email)
values (true, 'YOUR_OWNER_EMAIL')
on conflict (id) do nothing;

create or replace function private.owner_email()
returns text
language sql
stable
security definer
set search_path = private
as $$
    select lower(email) from private.site_owner where id
$$;

revoke all on function private.owner_email() from public;
grant execute on function private.owner_email() to authenticated;

create or replace function private.set_post_author()
returns trigger
language plpgsql
security definer
set search_path = private, auth, public
as $$
declare
    jwt_email text := nullif(auth.jwt() ->> 'email', '');
begin
    if tg_op = 'INSERT' then
        -- Browser requests carry a user JWT, so the stored author is that user.
        -- The SQL editor (no JWT) can still set author_email for maintenance.
        if jwt_email is not null then
            new.author_email := jwt_email;
        end if;
        if new.created_at is null
           or new.created_at > now() + interval '5 minutes'
           or new.created_at < timestamptz '2000-01-01' then
            new.created_at := now();
        end if;
    elsif tg_op = 'UPDATE' then
        new.id := old.id;
        new.author_email := old.author_email;
        new.created_at := old.created_at;
    end if;

    new.title := trim(regexp_replace(coalesce(new.title, ''), '[\r\n]+', ' ', 'g'));
    new.content := regexp_replace(trim(coalesce(new.content, '')), '\r\n', E'\n', 'g');
    return new;
end;
$$;

revoke all on function private.set_post_author() from public;
grant usage on schema private to authenticated;
grant execute on function private.set_post_author() to authenticated;

create table if not exists public.posts (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    content text not null,
    created_at timestamptz not null default now(),
    author_email text not null,
    constraint posts_title_length check (char_length(title) between 1 and 200),
    constraint posts_content_length check (char_length(content) between 1 and 20000)
);

comment on table public.posts is
    'Public to read. Writes require the signed-in email to match private.site_owner.';

create index if not exists posts_created_at_idx on public.posts (created_at desc);

drop trigger if exists posts_set_author on public.posts;
create trigger posts_set_author
    before insert or update on public.posts
    for each row
    execute function private.set_post_author();

alter table public.posts enable row level security;

drop policy if exists "anyone can read posts" on public.posts;
create policy "anyone can read posts"
    on public.posts
    for select
    to anon, authenticated
    using (true);

drop policy if exists "owner can insert posts" on public.posts;
create policy "owner can insert posts"
    on public.posts
    for insert
    to authenticated
    with check (
        lower(auth.jwt() ->> 'email') = private.owner_email()
        and lower(author_email) = lower(auth.jwt() ->> 'email')
    );

drop policy if exists "owner can update posts" on public.posts;
create policy "owner can update posts"
    on public.posts
    for update
    to authenticated
    using (lower(auth.jwt() ->> 'email') = private.owner_email())
    with check (lower(auth.jwt() ->> 'email') = private.owner_email());

drop policy if exists "owner can delete posts" on public.posts;
create policy "owner can delete posts"
    on public.posts
    for delete
    to authenticated
    using (lower(auth.jwt() ->> 'email') = private.owner_email());

revoke all on table public.posts from anon, authenticated;

-- author_email is not selectable, so the public API does not return the owner address.
grant select (id, title, content, created_at) on table public.posts to anon, authenticated;
grant insert (title, content, created_at, author_email) on table public.posts to authenticated;
grant update (title, content) on table public.posts to authenticated;
grant delete on table public.posts to authenticated;

-- If you already ran this script with the wrong email, fix the single config row:
--   update private.site_owner set email = 'you@example.com' where id = true;
