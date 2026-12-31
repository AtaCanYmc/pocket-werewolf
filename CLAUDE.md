# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Pocket Werewolf is a serverless, real-time Werewolf/Mafia PWA. The frontend is React 19, Vite 8, Tailwind 3 and TypeScript. Supabase (Postgres + Realtime) is the whole backend: there is no custom server.

## Commands

Node `^20.19.0 || >=22.12.0` (CI uses Node 22). Most npm scripts, except `media:*`, have a `make` equivalent; run `make help` to list them.

- `npm run dev:local`: the whole game at http://localhost:5174 with a database inside Node (`scripts/localSupabase.ts`). Needs no Docker, account or `.env`
- `npm run player -- ABCD`: a player without a browser (`scripts/player/`), who joins that room of the local game and plays with typed moves
- `npm run ai -- ABCD --model ollama/<model>`: seats a language model in that room (`scripts/player/ai.ts`). Other companies than `ollama` cost the owner of the key money, so test with a fake model as in `tests/player/ai.test.ts`
- `node scripts/mcp.mjs`: the same player as an MCP server for an AI, started by an MCP client. Never print to standard output there
- `npm run dev`: Vite dev server at http://localhost:5173, for the Supabase project in `.env`
- `npm run setup:server`: creates a Supabase project of one's own with the Management API (`scripts/setupServer.mjs`)
- `npm run doctor`: names what is wrong with the server in `.env` (`src/lib/serverCheck.ts`, also behind "Test connection" in the settings)
- `npm test`: Vitest single run (jsdom; Web Audio is mocked in `tests/setup.ts`)
- `npm run test:coverage`: the same, and fails below 85% coverage of `src/` (`vitest.config.ts`). Close a gap with a test, not with an exclusion
- `npx vitest run tests/supabase/gameRules.test.ts -t "test name"`: one file, or one test with `-t`
- `npm run lint`: ESLint (typescript-eslint recommended + react-hooks)
- `npm run typecheck:tests`: typechecks `tests/` via `tsconfig.test.json`
- `npm run build`: `tsc && vite build`. Its `tsc` covers `src` only.
- `npm run build:site`: the website in `site/`, built to `dist-site/`
- `make lighthouse`: measures the start pages of the game and the website in Chrome against `lighthouse/*.json`. Not part of `make verify`; its CI job blocks nothing
- `make test-packages`: typechecks `packages/` and installs the packed SDK, MCP server and CLI in a clean folder
- `make verify`: lint, typecheck-tests, test-packages, test-coverage, build and build-site

CI (`.github/workflows/ci-cd.yml`) tests against a real Supabase in one job. In the other it runs `npm ci`, then lint, typecheck:tests, test:coverage, build and build:site. From `main` it deploys the game (`dist/`) to Cloudflare and the website (`site/`, built to `dist-site/`) to GitHub Pages.

## Architecture

- `src/main.tsx` nests the providers Language → Toast → Game. `src/App.tsx` picks the screen only from `room.status` (`lobby`, `role_reveal`, `night`, `hunter_shot`, `dawn`, `day`, `voting`, `ended`).
- `src/context/GameContext.tsx` is the state facade. It composes four hooks:
  - `useRealtimeRoom`: fetches the player's view with `get_player_view()`. It does so on each `rooms` update from Supabase Realtime (private channel `room_realtime:<room-id>`), every 3 seconds (every 10 once Realtime has reported a change, and less often in a hidden tab or while requests fail), and when the tab becomes visible. It also sends the heartbeats and takes over from a host who is away. Only `rooms` is published, so every function that changes a game must update its room row; the `private.lock_room_as_*` helpers do this.
  - `useResumeRoom`: returns to the room this browser was in before a reload.
  - `useRoomActions`: room creation, joining and the lobby.
  - `usePhaseActions`: phase transitions and in-game actions.
- Game rules run in Postgres functions in `supabase/schema.sql` (sections 7 and 8). Each one identifies the caller with `auth.uid()`, locks the room row and checks host, phase, role and alive status. The `isHost` checks in the client only decide what to show. Don't add a separate game server or a second realtime transport.
- `src/services/*` are thin wrappers that call those functions through `callRpc()` from `src/lib/supabase.ts`; `gameEngine.ts` is a barrel that re-exports them. Clients never write to tables directly. Only `src/lib/supabase.ts` talks to Supabase; the rest of the app uses its functions, and lint enforces it.
- `tests/supabase/` runs the real schema in PGlite, an in-process Postgres, so rule changes need tests there. `tests/stack/` tests sign-in, access, Realtime and concurrent calls on a real local Supabase (`make test-stack`), and `tests/e2e/` plays whole games there in browsers, with every role (`make test-e2e`, after `npx playwright install chromium webkit`). CI runs both.
- `packages/` holds the npm packages `@pocket-werewolf/sdk`, `mcp` and `cli`, with versions of their own. The SDK shares `src/services/playerActions.ts` with the app, so a changed RPC must work in both. Only `packages-publish.yml` publishes them; never run `npm publish`.
- Imports use the `@/` alias for `src/`, set in `vite.config.js`, `vitest.config.ts` and `tsconfig.json`.

## Supabase and data

- Every schema change goes in two places: a new file in `supabase/migrations/` (create it with `supabase migration new <name>`) and `supabase/schema.sql`, the complete current schema that people paste into the SQL Editor. `tests/supabase/migrations.test.ts` fails when the two differ. Every migration also replaces `public.schema_version()` with its own number, here and in `src/config/schemaVersion.ts`. Never edit a migration that is on `main`, and write each one so that it can run on a database that already has the change. Apply them locally with `make supabase-start` / `make supabase-migrate` (needs Docker and the Supabase CLI).
- `supabase/seed.sql` adds room code `TEST` (6 players, day phase) for manual UI testing.
- Credentials come from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (copy `.env.example` to `.env`). The Settings modal can override them through localStorage keys `PW_SUPABASE_URL` and `PW_SUPABASE_KEY`, then reloads the page.
- Players sign in with Supabase Anonymous Auth. All changes go through the RPCs. Clients read the game only through `get_player_view()`, which leaves out what that player may not know. RLS denies everything else, except a member's room and own player row, which Realtime needs. Filter any new secret in `get_player_view()` and test it in `tests/supabase/playerView.test.ts`.
- A player's identity is their `auth.uid()`, stored in `players.session_id`. The database sets it, and `join_room` matches returning players by it.

## Conventions

- Adding a role:
  1. Add the ID to `RoleId` in `src/types/game.ts`.
  2. Add the role to `ROLES` in `src/config/roles.ts`. Role names and descriptions there are hardcoded Turkish, not i18n.
  3. Draw its picture in `src/woodcut/RoleCut.tsx` (see `docs/DEVELOPMENT.md`).
  4. Add it to `private.roles` in `supabase/schema.sql` and a new migration, write its logic in the functions there, and add tests in `tests/supabase/`.
  5. Add `roles.<Id>` to all four locales, describe the role in `docs/ROLES.md`, and write its page of the website in `site/roles/`.
  6. Play it on its pages in `tests/e2e/everyRole.spec.ts`, which fails for a role that is in none of its decks.
- UI strings go through `t()` from `LanguageContext`. Add every key to all four locales (`en`, `tr`, `fr`, `de`) in `src/i18n/locales/`. The app loads only the language in use, so a missing key shows as the key itself; `tests/i18n/` fails on one. Turkish is the default language. Database functions log events with a key from `events`, and the English texts in `src/i18n/errorTexts.ts` must match their `RAISE EXCEPTION` messages; `tests/i18n/` checks both.
- `vite.config.js` sets `base: './'` so the app works under a GitHub Pages subpath. Reference `public/` assets with `getAssetPath()` from `src/config/roles.ts`, never a hardcoded `/assets/...`.
- Screens and dialogs are woodcut pages: use the parts in `src/woodcut/` and read `docs/design/DESIGN_SYSTEM.md` first. Colors are the CSS variables `--ink`, `--paper` and `--red`, which follow the phase of the game. There is no theme setting. Parts with older Tailwind colors sit inside `.woodcut-recut`, which overrides them. Keep touch targets at 44px.
- Sounds are CC0 recordings in `public/sounds/`, written by `npm run media:export-game-audio` from the picks in `docs/audio/approved-audio.json`; don't edit them by hand. `src/utils/sounds.ts` draws the fallback. See "Sounds" in `docs/DEVELOPMENT.md`.
- The narrator's recordings in `public/narrator/` are written by `scripts/narrator/export.py`, with `src/config/narratorRecordings.json`; don't edit either by hand. A changed line in `docs/NARRATOR_SCRIPT.md` needs a new recording. See "The narrator" in `docs/DEVELOPMENT.md`.
- Conventional Commits drive release-please. Don't edit the `package.json` version, `CHANGELOG.md` or `.release-please-manifest.json` by hand.
- When prose docs disagree with the code, trust `package.json`, `src/types/game.ts` and `src/config/roles.ts`.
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
