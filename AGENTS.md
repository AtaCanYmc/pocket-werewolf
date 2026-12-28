# AGENTS.md

Pocket Werewolf: serverless real-time Werewolf/Mafia PWA. React 19 + Vite 8 + Tailwind 3 frontend; Supabase (Postgres + Realtime) is the entire backend. There is no custom server.

## Commands

- `npm install` — Node `^20.19.0 || >=22.12.0`; CI uses Node 22.
- `npm run dev:local` — the whole game at http://localhost:5174 with a database inside Node (`scripts/localSupabase.ts`). Needs no Docker, account or `.env`.
- `npm run player -- ABCD` — a player without a browser (`scripts/player/`), who joins that room of the local game and plays with typed moves.
- `npm run ai -- ABCD --model ollama/<model>` — seats a language model in that room. Other companies than `ollama` cost the owner of the key money, so test with a fake model as in `tests/player/ai.test.ts`.
- `node scripts/mcp.mjs` — the same player as an MCP server for an AI, started by an MCP client. Never print to standard output there.
- `npm run dev` — Vite at http://localhost:5173, for the Supabase project in `.env`.
- `npm test` — Vitest single run (jsdom).
- `npm run test:coverage` — the same, and fails below 85% coverage of `src/` (`vitest.config.ts`). Close a gap with a test, not with an exclusion.
- `npm run test:watch`
- `npx vitest run tests/supabase/gameRules.test.ts` — one file; add `-t "test name"` for one test.
- `npm run lint` — ESLint (`eslint.config.js`: typescript-eslint recommended + react-hooks). There is no Prettier/format script.
- `npm run typecheck:tests` — typechecks `tests/` via `tsconfig.test.json`.
- `npm run build` — `tsc && vite build`; its `tsc` covers `src` only.
- `npm run build:site` — the website in `site/`, built to `dist-site/`.
- `npm run doctor` — names what is wrong with the server in `.env`; `npm run setup:server` creates one.
- `make test-stack` and `make test-e2e` — tests against a running local Supabase (`make supabase-start`); the second plays whole games in Chromium and WebKit.
- `make lighthouse` — measures the start pages in Chrome against `lighthouse/*.json`; not part of `make verify`, and its CI job blocks nothing.
- Most scripts, except `media:*`, have a `make` target (`make help`); `make test-packages` checks `packages/`, and `make verify` runs lint, typecheck-tests, test-packages, test-coverage, build and build-site.

CI (`.github/workflows/ci-cd.yml`) tests against a real Supabase in one job (`make test-stack` and `make test-e2e` locally). In the other it runs `npm ci`, `npm run lint`, `npm run typecheck:tests`, `npm run test:coverage`, `npm run build` and `npm run build:site`. On `main` it waits until the production database has the schema of the app, then deploys the game (`dist`) to Cloudflare and the website (`dist-site`) to GitHub Pages. `dist/` is generated.

## Architecture

- `src/main.tsx` nests providers Language → Toast → Game. `src/App.tsx` renders solely from `room.status` (`lobby`, `role_reveal`, `night`, `hunter_shot`, `dawn`, `day`, `voting`, `ended`).
- `GameContext` composes four hooks: `useRealtimeRoom` (Supabase subscription, heartbeats, host takeover, polling fallback every 3 seconds, or 10 while Realtime works), `useResumeRoom` (return to the room after a reload), `useRoomActions` (room lifecycle/lobby), and `usePhaseActions` (phase transitions and in-game actions).
- Game rules run in Postgres functions in `supabase/schema.sql` (sections 7 and 8). Each one identifies the caller with `auth.uid()`, locks the room row and checks host, phase, role and alive status. The `isHost` checks in the client only decide what to show. Don't add a separate game server or a second realtime transport.
- `src/services/*` are thin wrappers that call those functions through `callRpc()` from `src/lib/supabase.ts`; `gameEngine.ts` is a barrel that re-exports them. Clients never write to tables directly. Only `src/lib/supabase.ts` talks to Supabase; the rest of the app uses its functions, and lint enforces it.
- `tests/supabase/` runs the real schema in PGlite, an in-process Postgres, so rule changes need tests there. `tests/stack/` tests sign-in, access, Realtime and concurrent calls on a real local Supabase, and `tests/e2e/` plays whole games there in browsers, with every role.
- `packages/` holds the npm packages `@pocket-werewolf/sdk`, `mcp` and `cli`, with versions of their own. The SDK shares `src/services/playerActions.ts` with the app, so a changed RPC must work in both. Only `packages-publish.yml` publishes them; never run `npm publish`.
- Imports use the `@/` alias to `src/`, configured in `vite.config.js`, `vitest.config.ts`, and `tsconfig.json`.

## Supabase and data

- Every schema change goes in two places: a new file in `supabase/migrations/` (create it with `supabase migration new <name>`) and `supabase/schema.sql`, the complete current schema that people paste into the SQL Editor. `tests/supabase/migrations.test.ts` fails when the two differ. Every migration also replaces `public.schema_version()` with its own number, here and in `src/config/schemaVersion.ts`. Never edit a migration that is on `main`, and write each one so that it can run on a database that already has the change. Apply them locally with `make supabase-start` / `make supabase-migrate` (needs Docker and the Supabase CLI).
- `supabase/seed.sql` inserts room code `TEST` (6 players, day phase) for manual UI testing.
- Credentials come from `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (`.env` or CI secrets). Users can override them in the Settings modal; overrides go to localStorage `PW_SUPABASE_URL` / `PW_SUPABASE_KEY` and reload the page.
- Players sign in with Supabase Anonymous Auth. All changes go through the RPCs. Clients read the game only through `get_player_view()`, which leaves out what that player may not know. RLS denies everything else, except a member's room and own player row, which Realtime needs. Filter any new secret in `get_player_view()` and test it in `tests/supabase/playerView.test.ts`.
- Player identity is `auth.uid()`, stored in `players.session_id` by the RPCs; `join_room` matches returning players by it.
- Realtime uses `postgres_changes` on `rooms` only, over the private channel `room_realtime:<room-id>`. Each event makes clients fetch their view again, so every function that changes a game must update its room row; the `private.lock_room_as_*` helpers do this. Do not add a second realtime transport.

## Conventions and gotchas

- `tsconfig.json` has `strict: true` with `noUnused*` off. It only includes `src`; tests are typechecked separately by `npm run typecheck:tests`.
- Roles: add the ID to `RoleId` in `src/types/game.ts`, then to `ROLES` in `src/config/roles.ts`, draw its picture in `src/woodcut/RoleCut.tsx`, add it to `private.roles` and write its logic in the functions of `supabase/schema.sql` and a new migration, and add tests in `tests/supabase/`. Add its name and description to all four locales, describe it in `docs/ROLES.md`, write its page in `site/roles/`, and play it in `tests/e2e/everyRole.spec.ts`. Role names/descriptions in `ROLES` are hardcoded Turkish, not i18n.
- UI strings use `t()` from `LanguageContext`. Add keys to all four locales (`en`, `tr`, `fr`, `de`) in `src/i18n/locales/`, and English error texts in `src/i18n/errorTexts.ts`. Default language is Turkish; tests fail on a missing key.
- `vite.config.js` sets `base: './'` for GitHub Pages subpaths. Use `getAssetPath()` from `src/config/roles.ts` for `public/` assets in TSX; don't hardcode `/assets/...`.
- Screens and dialogs are woodcut pages: use the parts in `src/woodcut/` and read `docs/design/DESIGN_SYSTEM.md` first. Colors are the CSS variables `--ink`, `--paper` and `--red`, which follow the phase of the game. There is no theme setting. Parts with older Tailwind colors sit inside `.woodcut-recut`, which overrides them. Keep touch targets at 44px.
- Conventional Commits drive release-please. Don't manually edit `package.json` version, `CHANGELOG.md`, or `.release-please-manifest.json`.
- When prose docs disagree with the code, trust `package.json`, `src/types/game.ts`, and `src/config/roles.ts` over prose.
- PostHog gets only the facts in the table of `docs/DEPLOYMENT.md`, sent by `src/utils/measure.ts` without PostHog's library. Never add the library, autocapture, recordings, or a name, room, role, chat or error text. A new fact also needs `site/privacy.ts` in four languages and a test. This goes before the skills named below.

<!-- posthog:setup:start -->
## PostHog

This folder sends data to PostHog project 418072 on https://eu.posthog.com, set in `posthog.json`. Start PostHog tasks with these commands:

- Adding tracking for a new feature: `hog skills read instrument-product-analytics`
- Feature flags and experiments: `hog skills read instrument-feature-flags`, `hog skills read instrument-experiments`
- Debugging errors (error tracking): `hog skills read instrument-error-tracking`
- Logs, metrics, and tracing (APM): `hog skills read instrument-logs`, `hog skills read instrument-metrics`, `hog skills read instrument-tracing`
- Querying data from other tools (data warehouse): `hog skills read instrument-data-warehouse`
- Tracking how agents use an MCP server (MCP analytics): `hog skills read instrument-mcp-analytics`
- Checking metrics or answering product questions: pass the HogQL on stdin, as in `hog query run - < query.sql` (see `hog skills search query data` for how to write HogQL)
- Sending PostHog's browser requests through the app's own domain (reverse proxy): `hog skills read instrument-reverse-proxy`
- Anything else: `hog skills search <keywords>`
<!-- posthog:setup:end -->
