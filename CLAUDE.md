# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Pocket Werewolf is a serverless, real-time Werewolf/Mafia PWA. The frontend is React 19, Vite 8, Tailwind 3 and TypeScript. Supabase (Postgres + Realtime) is the whole backend: there is no custom server.

## Commands

Node `^20.19.0 || >=22.12.0` (CI uses Node 22). Each npm script has a `make` equivalent; run `make help` to list them.

- `npm run dev`: Vite dev server at http://localhost:5173
- `npm test`: Vitest single run (jsdom; Web Audio is mocked in `tests/setup.ts`)
- `npx vitest run tests/services/winCondition.test.ts -t "test name"`: one file, or one test with `-t`
- `npm run lint`: ESLint (typescript-eslint recommended + react-hooks)
- `npm run typecheck:tests`: typechecks `tests/` via `tsconfig.test.json`
- `npm run build`: `tsc && vite build`. Its `tsc` covers `src` only.
- `make verify`: lint, test, typecheck-tests and build, in the same order as CI

CI (`.github/workflows/ci-cd.yml`) runs `npm ci`, then lint, typecheck:tests, test and build, and deploys `dist/` to GitHub Pages from `main`.

## Architecture

- `src/main.tsx` nests the providers Theme → Language → Toast → Game. `src/App.tsx` picks the screen only from `room.status` (`lobby`, `role_reveal`, `night`, `hunter_shot`, `dawn`, `day`, `voting`, `ended`).
- `src/context/GameContext.tsx` is the state facade. It composes three hooks:
  - `useRealtimeRoom`: Supabase `postgres_changes` subscriptions on `rooms`, `players`, `night_actions`, `votes` and `game_logs` (channel `room_realtime:<room-id>`), presence, and a 3-second polling and visibility fallback.
  - `useRoomActions`: room creation, joining and the lobby.
  - `usePhaseActions`: phase transitions and in-game actions.
- The room host's client is the authority: phase handlers in `usePhaseActions` return early unless `isHost`. Game logic is moving into Postgres functions in `supabase/schema.sql`, one roadmap item at a time (see `ROADMAP.md`). Don't add a separate game server or a second realtime transport.
- Game rules live in `src/services/*`; `gameEngine.ts` is a barrel that re-exports them. Services call Supabase directly and return early or throw when `getSupabase()` is `null`.
- Keep the pure helpers free of side effects (`checkWinCondition`, `calculateNightCasualties`, `checkNightActionsStatus`, `calculateVoteTally`, `shuffleDeck`). The tests in `tests/services/` cover them without Supabase.
- Imports use the `@/` alias for `src/`, set in `vite.config.js`, `vitest.config.ts` and `tsconfig.json`.

## Supabase and data

- Schema changes go in `supabase/schema.sql`; there is no migration framework. Apply it in the Supabase SQL editor, or locally with `make supabase-start` / `make supabase-apply-schema` (needs Docker and the Supabase CLI). It is written to be re-run: policies are dropped and recreated.
- `supabase/seed.sql` adds room code `TEST` (6 players, day phase) for manual UI testing.
- Credentials come from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (copy `.env.example` to `.env`). The Settings modal can override them through localStorage keys `PW_SUPABASE_URL` and `PW_SUPABASE_KEY`, then reloads the page.
- Players sign in with Supabase Anonymous Auth, but RLS still allows anonymous reads and most writes, so client-side checks are not a security boundary. The exception is inserting `rooms` and `players`, which only the `create_room` and `join_room` RPCs can do. `tests/supabase/` runs the schema in PGlite to check this.
- A player's identity is their `auth.uid()`, stored in `players.session_id`. The database sets it, and `join_room` matches returning players by it.

## Conventions

- Adding a role:
  1. Add the ID to `RoleId` in `src/types/game.ts`.
  2. Add the role to `ROLES` in `src/config/roles.ts`. Role names and descriptions there are hardcoded Turkish, not i18n.
  3. Put its art under `public/assets/roles/` as WebP (see `docs/DEVELOPMENT.md`); the service worker precaches all of it.
  4. Write its logic in `src/services/` and add tests.
- UI strings go through `t()` from `LanguageContext`. Add every key to all four locales (`en`, `tr`, `fr`, `de`) in `src/i18n/translations.ts`. Turkish is the default language; a missing key falls back to English.
- `vite.config.js` sets `base: './'` so the app works under a GitHub Pages subpath. Reference `public/` assets with `getAssetPath()` from `src/config/roles.ts`, never a hardcoded `/assets/...`.
- Styling uses Tailwind custom tokens (`blood`, `mystic`, `village`, `wolf`, `surface.*`) and CSS variables in `src/index.css`. Dark mode is class-based (`dark` on `<html>`) and on by default. Keep the safe-area classes and the `.touch-target` class (44px) on mobile controls.
- Conventional Commits drive release-please. Don't edit the `package.json` version, `CHANGELOG.md` or `.release-please-manifest.json` by hand.
- When prose docs disagree with the code, trust `package.json`, `src/types/game.ts` and `src/config/roles.ts`.
