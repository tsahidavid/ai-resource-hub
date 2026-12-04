@AGENTS.md

# CLAUDE.md — working in this repo

Personal AI/marketing/web resource library for Tsahi (iLinku). Hebrew RTL UI, English code and docs. Read ARCHITECTURE.md and DESIGN.md before larger changes.

## Commands

- `npm run dev`: local mode, no env needed.
- `npm run check`: typecheck, lint, unit tests and build. Must pass before any commit.
- `npm run build && npm run e2e`: Playwright on desktop and mobile, including axe.
- `npm run test:sql` and `npm run test:db`: need a throwaway Postgres (`PGHOST`/`PGPORT`/`PGUSER`). Run them after touching `supabase/` or `lib/storage/supabase-adapter.ts`.

## Rules

- **Data honesty.** Never present unverified tool data as verified. New resources start `verification: "unverified"`. A seed entry is `verified` only when its URL and purpose were checked against the official site, with the date in `verificationNote`. Never invent pricing, stars or features.
- **No dead UI.** A button either works or isn't rendered. Planned features are labelled as planned where they would appear, and listed in docs/ROADMAP.md.
- **Schema changes touch three places together:** the SQL migration, `lib/domain/types.ts` and `lib/domain/schema.ts` (zod). `tests/unit/schema-sync.test.ts` fails if an enum or length limit drifts. Add a new migration file; never edit one that has been applied to a real project.
- **Secrets.** Only `NEXT_PUBLIC_SUPABASE_*` may be read in client code (`lib/config.ts`). Service-role keys never enter `src/`. Never commit `.env*` (except `.env.example`).
- **Outbound HTTP from the server goes through `safeFetch`** (`lib/server/net.ts`), never bare `fetch`. Treat everything fetched as untrusted text.
- **Don't bypass platform logins.** Public pages and official oEmbed only.
- **Styling.** Use semantic tokens only (`bg-surface`, `text-text-2`…) and logical properties only (`ps-`, `me-`, `start-`). Wrap Latin names and URLs in `.ltr`. Icon-only buttons need `aria-label`. Hit targets must be at least 24px.
- **Hebrew copy is gender-neutral.** Never write אתה/את in prose, placeholders or toasts. Use a noun or an infinitive instead: `חיפוש בספרייה`, `מה לחפש?`. Short button labels (`הוסף`, `שמור`) follow the usual UI convention.
- **React 19 / eslint react-hooks v6.**
  - No setState directly in effects: adjust state during render, or defer.
  - No components defined inside components.
  - Bookmarklet hrefs are set via a DOM ref, because React blocks `javascript:` URLs.
- **Next 16.** Hidden routes stay mounted (Activity), so clean up listeners on hide, and use `.filter({ visible: true })` or role queries in e2e. `useSearchParams`/`useParams` need a Suspense boundary.

## Where things live

- `src/lib/domain/`: pure logic, fully unit-tested. Keep it free of React and IO.
- `src/lib/store/library-store.ts`: optimistic store and write queue.
- `src/lib/storage/`: adapters (`LocalAdapter`, `SupabaseAdapter`, `PendingAdapter`).
- `src/lib/server/`: server-only code (SSRF guard, metadata, auth guard).
- `src/lib/seed/`: starter library. Every entry carries `verification` and a dated note.
- `supabase/migrations/`: schema, RLS and the capture function. `supabase/tests/` holds the SQL checks.
