-- ════════════════════════════════════════════════════════════════════════════
-- i link u – AI Resource Hub · initial schema
--
-- Every table is owned per user (user_id → auth.users) and protected by Row
-- Level Security: a signed-in user can read and write only their own rows.
-- The browser talks to Supabase with the public anon key + the user's session;
-- no service-role key is needed by the app.
--
-- Enum-like columns use CHECK constraints that mirror src/lib/domain/types.ts
-- (tests/unit/schema-sql.test.ts fails if the two drift apart).
-- ════════════════════════════════════════════════════════════════════════════

-- ─────────────────────────────── categories ───────────────────────────────
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slug        text not null check (char_length(slug) between 1 and 80),
  name        text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  icon        text not null default 'folder' check (char_length(icon) <= 40),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  unique (user_id, slug)
);

-- ─────────────────────────────── resources ────────────────────────────────
create table public.resources (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name                 text not null check (char_length(name) between 1 and 200),
  url                  text not null check (url ~* '^https?://' and char_length(url) <= 2048),
  -- normalized form (lowercase host, no www/trailing slash/tracking params), computed by the client;
  -- the unique index below is the database-level duplicate guard
  url_normalized       text not null check (char_length(url_normalized) <= 2048),
  github_url           text check (github_url is null or github_url ~* '^https?://'),
  favicon_url          text check (favicon_url is null or favicon_url ~* '^https?://'),
  image_url            text check (image_url is null or image_url ~* '^https?://'),
  description_he       text not null default '' check (char_length(description_he) <= 2000),
  description_original text not null default '' check (char_length(description_original) <= 2000),
  type                 text not null default 'other' check (type in (
                         'inspiration-gallery','component-library','design-resource','font-tool','ai-tool',
                         'claude-skill','github-repo','mcp-server','template-library','saas','course','other')),
  pricing              text not null default 'unknown' check (pricing in ('free','freemium','paid','unknown')),
  pricing_note         text check (char_length(pricing_note) <= 500),
  open_source          boolean,
  license              text check (char_length(license) <= 100),
  compat               text[] not null default '{}' check (compat <@ array['claude_code','react','wordpress','webflow','mcp','api']::text[]),
  tags                 text[] not null default '{}' check (cardinality(tags) <= 40),
  status               text not null default 'untested' check (status in (
                         'untested','want_to_try','testing','in_use','recommended','not_relevant')),
  rating               smallint check (rating between 1 and 5),
  favorite             boolean not null default false,
  notes                text not null default '' check (char_length(notes) <= 20000),
  pros                 text[] not null default '{}' check (cardinality(pros) <= 50),
  cons                 text[] not null default '{}' check (cardinality(cons) <= 50),
  use_cases            text[] not null default '{}' check (cardinality(use_cases) <= 50),
  -- alternatives are a soft list of resource ids (the app removes dangling ids on delete)
  alternative_ids      uuid[] not null default '{}',
  links                jsonb not null default '[]' check (jsonb_typeof(links) = 'array'),
  verification         text not null default 'unverified' check (verification in ('verified','partial','unverified')),
  verification_note    text check (char_length(verification_note) <= 2000),
  link_status          text not null default 'unknown' check (link_status in ('unknown','ok','redirect','broken','blocked')),
  last_verified_at     timestamptz,
  last_used_at         timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create unique index resources_user_url_uidx on public.resources (user_id, url_normalized);
create index resources_user_created_idx on public.resources (user_id, created_at desc);
create index resources_user_used_idx on public.resources (user_id, last_used_at desc nulls last);
create index resources_user_favorite_idx on public.resources (user_id) where favorite;
create index resources_tags_gin on public.resources using gin (tags);
create index resources_compat_gin on public.resources using gin (compat);

-- many-to-many: a resource can sit in several categories
create table public.resource_categories (
  resource_id uuid not null references public.resources (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (resource_id, category_id)
);
create index resource_categories_category_idx on public.resource_categories (category_id);

-- ─────────────────────────────── collections ──────────────────────────────
create table public.collections (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  icon        text not null default 'bookmark' check (char_length(icon) <= 40),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index collections_user_idx on public.collections (user_id, updated_at desc);

create table public.collection_items (
  collection_id uuid not null references public.collections (id) on delete cascade,
  resource_id   uuid not null references public.resources (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position      integer not null default 0,
  primary key (collection_id, resource_id)
);
create index collection_items_resource_idx on public.collection_items (resource_id);

-- ─────────────────────────────── workflows ────────────────────────────────
create table public.workflows (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 160),
  description text not null default '' check (char_length(description) <= 4000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index workflows_user_idx on public.workflows (user_id, updated_at desc);

create table public.workflow_steps (
  id                 uuid primary key default gen_random_uuid(),
  workflow_id        uuid not null references public.workflows (id) on delete cascade,
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position           integer not null default 0,
  title              text not null default '' check (char_length(title) <= 200),
  description        text not null default '' check (char_length(description) <= 4000),
  -- tools named in the step that are not in the library yet
  pending_tool_names text[] not null default '{}' check (cardinality(pending_tool_names) <= 50)
);
create index workflow_steps_workflow_idx on public.workflow_steps (workflow_id, position);

create table public.workflow_step_resources (
  step_id     uuid not null references public.workflow_steps (id) on delete cascade,
  resource_id uuid not null references public.resources (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position    integer not null default 0,
  primary key (step_id, resource_id)
);
create index workflow_step_resources_resource_idx on public.workflow_step_resources (resource_id);

-- ─────────────────────────────── content inbox ────────────────────────────
create table public.content_sources (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind           text not null default 'other' check (kind in (
                   'instagram_reel','instagram_post','youtube','x_post','article','github','text','screenshot','other')),
  url            text check (url is null or (url ~* '^https?://' and char_length(url) <= 2048)),
  title          text not null default '' check (char_length(title) <= 300),
  author         text check (char_length(author) <= 200),
  -- caption / transcript: untrusted external content, rendered as plain text only
  text           text not null default '' check (char_length(text) <= 50000),
  notes          text not null default '' check (char_length(notes) <= 20000),
  -- Storage object paths inside the private "screenshots" bucket
  screenshot_ids text[] not null default '{}' check (cardinality(screenshot_ids) <= 30),
  thumbnail_url  text check (thumbnail_url is null or thumbnail_url ~* '^https?://'),
  status         text not null default 'new' check (status in ('new','processed','archived')),
  captured_via   text not null default 'web' check (captured_via in ('web','share','bookmarklet','api','import','seed')),
  published_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index content_sources_user_status_idx on public.content_sources (user_id, status, created_at desc);

-- which tools a source mentions; `verified` = confirmed against the source content
create table public.source_resources (
  source_id   uuid not null references public.content_sources (id) on delete cascade,
  resource_id uuid not null references public.resources (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  verified    boolean not null default false,
  note        text check (char_length(note) <= 500),
  position    integer not null default 0,
  primary key (source_id, resource_id)
);
create index source_resources_resource_idx on public.source_resources (resource_id);

-- ─────────────────────────────── activity ─────────────────────────────────
create table public.activity (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type      text not null check (type in (
              'resource.created','resource.updated','resource.opened','resource.deleted',
              'source.created','collection.created','workflow.created','library.imported')),
  entity_id uuid,
  label     text not null default '' check (char_length(label) <= 300),
  at        timestamptz not null default now()
);
create index activity_user_at_idx on public.activity (user_id, at desc);

-- ─────────────────────────────── capture tokens ───────────────────────────
-- Personal tokens for the capture API (iOS Shortcut, Make, n8n…).
-- Only the sha256 hash is stored; the plain token is shown once in the app.
create table public.api_tokens (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name         text not null default 'Shortcut' check (char_length(name) between 1 and 80),
  token_hash   text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  token_prefix text not null check (char_length(token_prefix) <= 12),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz
);
create index api_tokens_user_idx on public.api_tokens (user_id);

-- ════════════════════════════ Row Level Security ═══════════════════════════
-- RLS is enabled (not forced): app roles (anon/authenticated) are always bound by
-- it, while the table owner — used only by migrations and by capture_with_token
-- below — is not, so that SECURITY DEFINER function can write to the token owner's inbox.
do $$
declare t text;
begin
  foreach t in array array[
    'categories','resources','resource_categories','collections','collection_items',
    'workflows','workflow_steps','workflow_step_resources','content_sources','source_resources',
    'activity','api_tokens'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy "own rows: select" on public.%I for select to authenticated using (user_id = (select auth.uid()))$p$, t);
    execute format($p$create policy "own rows: insert" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))$p$, t);
    execute format($p$create policy "own rows: update" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))$p$, t);
    execute format($p$create policy "own rows: delete" on public.%I for delete to authenticated using (user_id = (select auth.uid()))$p$, t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Join rows must point at parents owned by the same user (RLS alone checks only user_id).
create or replace function public.assert_same_owner() returns trigger
language plpgsql security invoker set search_path = public as $$
declare a uuid; b uuid;
begin
  if tg_table_name = 'resource_categories' then
    select user_id into a from resources where id = new.resource_id;
    select user_id into b from categories where id = new.category_id;
  elsif tg_table_name = 'collection_items' then
    select user_id into a from collections where id = new.collection_id;
    select user_id into b from resources where id = new.resource_id;
  elsif tg_table_name = 'workflow_steps' then
    select user_id into a from workflows where id = new.workflow_id;
    b := new.user_id;
  elsif tg_table_name = 'workflow_step_resources' then
    select user_id into a from workflow_steps where id = new.step_id;
    select user_id into b from resources where id = new.resource_id;
  elsif tg_table_name = 'source_resources' then
    select user_id into a from content_sources where id = new.source_id;
    select user_id into b from resources where id = new.resource_id;
  end if;
  if a is null or b is null or a <> new.user_id or b <> new.user_id then
    raise exception 'cross-user reference rejected' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger resource_categories_owner before insert or update on public.resource_categories for each row execute function public.assert_same_owner();
create trigger collection_items_owner before insert or update on public.collection_items for each row execute function public.assert_same_owner();
create trigger workflow_steps_owner before insert or update on public.workflow_steps for each row execute function public.assert_same_owner();
create trigger workflow_step_resources_owner before insert or update on public.workflow_step_resources for each row execute function public.assert_same_owner();
create trigger source_resources_owner before insert or update on public.source_resources for each row execute function public.assert_same_owner();

-- ════════════════════════════ Capture API function ═════════════════════════
-- Called by POST /api/capture with the anon key. SECURITY DEFINER lets it insert
-- into the token owner's inbox without exposing any table to anon. It validates
-- everything itself and is rate limited per user.
create or replace function public.capture_with_token(
  p_token text, p_url text, p_text text, p_title text, p_kind text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid;
  v_token uuid;
  v_id uuid;
  v_kind text := coalesce(p_kind, 'other');
  v_url text := nullif(btrim(coalesce(p_url, '')), '');
  v_text text := left(coalesce(p_text, ''), 50000);
begin
  if p_token is null or char_length(p_token) not between 20 and 200 then
    raise exception 'invalid token' using errcode = '28000';
  end if;
  select id, user_id into v_token, v_user
    from api_tokens
   where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
     and revoked_at is null;
  if v_user is null then
    raise exception 'invalid token' using errcode = '28000';
  end if;
  if v_url is not null and (v_url !~* '^https?://' or char_length(v_url) > 2048) then
    raise exception 'invalid url' using errcode = '22023';
  end if;
  if v_url is null and btrim(v_text) = '' then
    raise exception 'empty capture' using errcode = '22023';
  end if;
  if v_kind not in ('instagram_reel','instagram_post','youtube','x_post','article','github','text','screenshot','other') then
    v_kind := 'other';
  end if;
  if (select count(*) from content_sources where user_id = v_user and captured_via = 'api' and created_at > now() - interval '1 hour') >= 120 then
    raise exception 'rate limited' using errcode = '54000';
  end if;

  update api_tokens set last_used_at = now() where id = v_token;
  insert into content_sources (user_id, kind, url, title, text, status, captured_via)
  values (
    v_user,
    case when v_url is null then 'text' else v_kind end,
    v_url,
    left(coalesce(nullif(btrim(coalesce(p_title, '')), ''), v_url, nullif(left(btrim(v_text), 60), ''), 'פריט ללא כותרת'), 300),
    v_text,
    'new',
    'api'
  )
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.capture_with_token(text, text, text, text, text) from public;
grant execute on function public.capture_with_token(text, text, text, text, text) to anon, authenticated;
revoke all on function public.assert_same_owner() from public, anon, authenticated;
