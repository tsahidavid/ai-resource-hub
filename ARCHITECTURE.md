# ARCHITECTURE.md

## Shape of the system

```
Browser (Next.js client)                          Server (Next.js route handlers)
┌───────────────────────────────────────────┐     ┌───────────────────────────────────┐
│ views ─ useLibrary() ─ LibraryStore        │     │ /api/metadata   SSRF-safe preview │
│                         │ optimistic       │     │ /api/check-links                  │
│                         ▼                  │     │ /api/capture    token → RPC       │
│                 StorageAdapter             │     │ /auth/callback  magic link        │
│        ┌────────────┴────────────┐         │     │ proxy.ts        session refresh   │
│  LocalAdapter            SupabaseAdapter ──┼─────┼──► Supabase: Postgres + RLS,      │
│  localStorage+IndexedDB  diff → upserts    │     │    Auth, Storage, Realtime        │
└───────────────────────────────────────────┘     └───────────────────────────────────┘
```

- **Local-first.** Every edit applies instantly to an in-memory `Library` through a pure reducer (`lib/domain/mutations.ts`). It is then persisted in order by the active adapter. A failed write keeps the local state, raises a sync error and offers a reload.
- **Two storage modes, one UI.**
  - With no Supabase env, the `LocalAdapter` stores the library in localStorage and screenshots in IndexedDB.
  - With Supabase, `CloudGate` runs without a login: it asks `public.owner_id()` for the owner's id and swaps in `SupabaseAdapter` keyed by it, as the anon role. An existing session still works. The magic-link form only shows if the owner lookup fails (before migration `20261209000001_open_owner_access.sql` is applied).
- **The server is thin.** It only does what a browser can't do safely: fetch third-party pages (CORS and SSRF), check links, and accept captures from devices without a session.

## Data model

| Table | Holds |
|---|---|
| `resources` | The tool itself. `url_normalized` is unique per user (the database-level duplicate guard). Holds `verification` + note and `link_status` + `last_verified_at`. |
| `categories`, `resource_categories` | Many-to-many. |
| `collections`, `collection_items` | Ordered by `position`. |
| `workflows`, `workflow_steps`, `workflow_step_resources` | Steps can name tools that aren't in the library yet (`pending_tool_names`). |
| `content_sources`, `source_resources` | The Inbox, plus which tools a source mentions and whether that link was verified against the source. |
| `activity` | Feeds "recent". |
| `api_tokens` | Capture tokens. Only the sha256 hash and a 12-character prefix are stored. |

Every row has `user_id` and is protected by four RLS policies: `user_id = (select auth.uid())`, authenticated role only, anon revoked. A trigger on all five join tables rejects links between rows of different owners, because RLS alone only checks the join row's own `user_id`. Screenshots live in a private Storage bucket under `<uid>/…` and are served through signed URLs.

### Deviations from the original prompt, and why

| Prompt | Built | Why |
|---|---|---|
| `tags` table | `text[]` with a GIN index | Tags are free labels. A join table adds writes and RLS surface for nothing. |
| Favorites as a separate list | A `favorite` boolean | One toggle, no extra table, filters in one pass. |
| Server-side full-text search | Client-side search over the whole library | Postgres has no Hebrew stemming dictionary. A personal library (hundreds to low thousands of items) searches in under 5ms in memory, with niqqud, final letters, typos and English. Revisit at around 20k items. |
| "Compatible with" as tags | A `compat` facet with a fixed enum | Needed as a reliable filter (Claude Code, React, WordPress, Webflow, MCP, API). |
| Conflict resolution | Last write wins per entity, plus realtime refresh | A single user on two devices rarely edits the same field at the same second. Realtime and focus refresh keep both screens current. |

## Persistence: `SupabaseAdapter`

The reducer preserves object identity for untouched entities. `persist(mutation, next, prev)` therefore diffs `prev` against `next` by reference, so it writes exactly what changed, including cascades (deleting a resource also edits collections, workflows and sources). The write order is:

1. deletions, which also free unique slugs and URLs for replacements;
2. categories and resources (upsert);
3. `resource_categories`, only where the list changed;
4. collections, then their items;
5. workflows, then steps (stale ones deleted), then step tools;
6. sources, then their links;
7. activity.

`load()` pages through each table 1000 rows at a time and normalises timestamps to the app's `…Z` ISO form. A realtime channel filtered by `user_id`, plus a refresh on window focus, picks up changes from other devices. Echoes of its own writes within 4 seconds are ignored.

`tests/integration/supabase-adapter.test.ts` runs the real adapter against the real migrations with RLS on, using a small PostgREST-shaped shim over `pg`. It covers the round trip of the whole starter library, incremental edits, cascades, a full replace, and cross-user isolation.

## Security model

- **Secrets.** Only `NEXT_PUBLIC_SUPABASE_URL` and the anon key reach the browser. `SUPABASE_SERVICE_ROLE_KEY` is used only by `scripts/seed.ts` on your machine. No secret is committed (`.env*` is ignored; `.env.example` holds names only).
- **Server routes.** `/api/metadata` and `/api/check-links` are open in both modes but rate limited per IP; a signed-in user outside `ALLOWED_EMAILS` is refused. In both modes, browsers calling from another site are refused (`Sec-Fetch-Site`). Request bodies are size-capped and inputs are validated with zod.
- **SSRF** (`lib/server/net.ts`):
  - http(s) only, default ports only, no credentials in the URL;
  - IP literals and resolved addresses are both checked inside the socket's DNS lookup, so a rebinding hostname can't slip a private IP in between check and connect;
  - every redirect hop is re-validated (at most 4);
  - total timeout and byte cap, with the body streamed and cut off at `</head>` for previews.
  - In development behind a forced egress proxy, DNS checks fall back to URL checks. Production never uses a proxy unless `HUB_OUTBOUND_PROXY` is set.
- **Untrusted content.** Titles, descriptions, captions and favicons from other sites are stored as plain strings and rendered as text. Never `dangerouslySetInnerHTML`, never executed. Only http(s) URLs are kept from fetched pages.
- **Capture API.** `POST /api/capture` with `Authorization: Bearer aih_…` calls the `capture_with_token` SECURITY DEFINER function with the anon key. The function hashes the token, finds the owner, validates the kind and URL, rate-limits to 120 captures an hour, and inserts only into that user's Inbox. No table is exposed to anon. Tokens can be revoked from Settings.
- **Auth.** None by the owner's choice (2026-12-08): anyone with the URL can read and change the owner's library. RLS still confines anon to the owner's rows and storage folder, and keeps any other account closed. Keep open sign-ups off in Supabase, since the owner is the earliest account. The magic link remains as a fallback. The callback accepts relative `next` paths only, so it can't be used as an open redirect.
- **Platform rules.** Instagram, X and YouTube are read only through public, logged-out pages or official oEmbed. A login wall stops extraction and asks for manual input.
- **Headers.** nosniff, a strict referrer policy, `X-Frame-Options: DENY`, a restrictive Permissions-Policy, and no `x-powered-by`.

## Next.js 16 notes

- `cacheComponents` and `partialPrefetching` are on. Hidden routes stay mounted (Activity), so effects clean up on hide, and e2e selectors must use visible-only queries.
- `proxy.ts` replaces middleware. It only refreshes the Supabase cookie when cloud env is present.
- In cloud mode, `CloudGate` renders the app with a `PendingAdapter` (skeletons) until the session is known, so the route tree is always complete for instant-navigation validation.

## AI seam

`src/lib/ai/provider.ts` defines `AiProvider` (`classify`, `digestSource`). The only implementation is rule-based and free. A paid provider belongs in a server-only module behind auth and rate limits, with the key in a server env var. Model output is a suggestion the user confirms, never an automatic write. See docs/ROADMAP.md.
