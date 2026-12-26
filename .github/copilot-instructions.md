# Pocket Werewolf Repository Instructions

## Project shape

Pocket Werewolf is a React 19 / Vite 8 / TypeScript PWA for real-time Werewolf/Mafia games. Supabase PostgreSQL and Realtime are the backend; there is no custom application server.

The provider stack is `LanguageProvider -> ToastProvider -> GameProvider -> App`, declared in `src/main.tsx`. `src/App.tsx` chooses the active phase component directly from `room.status`: `lobby`, `role_reveal`, `night`, `hunter_shot`, `dawn`, `day`, `voting`, or `ended`.

`src/context/GameContext.tsx` is the application state facade. It composes:

- `src/hooks/useRealtimeRoom.ts` for the Supabase subscription, polling every 3 seconds (10 while Realtime works), heartbeats, host takeover, and refreshing when the tab becomes visible or the network returns.
- `src/hooks/useResumeRoom.ts` for returning to the room after a reload.
- `src/hooks/useRoomActions.ts` for room and lobby lifecycle operations.
- `src/hooks/usePhaseActions.ts` for phase progression and game actions.
- `src/services/*.ts` as thin wrappers around the Postgres functions that hold the game rules.
- `src/services/gameEngine.ts` as a compatibility barrel that re-exports those services.

Game rules belong in the Postgres functions in `supabase/schema.sql`, tested in `tests/supabase/` against PGlite.

## Setup and commands

Use Node `^20.19.0 || >=22.12.0`; CI uses Node 22.

```bash
npm install
npm run dev:local   # the whole game, no Supabase project needed
cp .env.example .env
npm run dev         # uses the Supabase project in .env
npm test
npm run test:watch
npm run build
npm run build:site  # the website in site/
```

- Development server: `http://localhost:5173`, or `http://localhost:5174` for `dev:local`
- `npm test` runs Vitest once with jsdom. `npm run test:coverage` does the same and fails below 85% coverage of `src/`.
- Run one test file: `npx vitest run tests/supabase/gameRules.test.ts`
- Run one named test: `npx vitest run tests/supabase/gameRules.test.ts -t "test name"`
- `npm run lint` runs ESLint (typescript-eslint recommended + react-hooks).
- `npm run typecheck:tests` typechecks `tests/` via `tsconfig.test.json`.
- `npm run build` runs `tsc && vite build`; its `tsc` covers `src` only.
- Most scripts, except `media:*`, have a `make` target (`make help`); `make verify` runs lint, typecheck-tests, test-coverage, build and build-site.
- CI runs `npm ci` and the same five steps with Node 22. Another job runs `make test-stack` and `make test-e2e` against a real Supabase.

Tests live under `tests/`. Vitest configuration is in `vitest.config.ts`; global setup mocks Web Audio at `tests/setup.ts`. The build's TypeScript check includes `src` only, so test files are typechecked by `npm run typecheck:tests`, not by `npm run build`.

## Supabase and local configuration

The app reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from environment variables. The Settings modal can override both in `localStorage` as `PW_SUPABASE_URL` and `PW_SUPABASE_KEY`; saving credentials reloads the page.

Players sign in with Supabase Anonymous Auth. Player identity is `auth.uid()`, stored in `players.session_id` by the RPCs. `join_room` matches returning players by it.

The realtime channel is the private `room_realtime:<room-id>` and listens to `postgres_changes` for `rooms` only. Each event makes clients fetch their view again, so every function that changes a game must update its room row; the `private.lock_room_as_*` helpers do this. Preserve the existing Supabase transport rather than introducing another websocket mechanism.

Every schema change goes in two places: a new file in `supabase/migrations/` (create it with `supabase migration new <name>`) and `supabase/schema.sql`, the complete current schema that people paste into the SQL Editor. `tests/supabase/migrations.test.ts` fails when the two differ. Every migration also replaces `public.schema_version()` with its own number, here and in `src/config/schemaVersion.ts`. Never edit a migration that is on `main`, and write each one so that it can run on a database that already has the change. Apply them locally with `make supabase-start` / `make supabase-migrate` (needs Docker and the Supabase CLI). `supabase/seed.sql` seeds the room code `TEST` for manual UI testing.

All changes go through RPCs. Clients read the game only through `get_player_view()`, which leaves out what that player may not know. RLS denies everything else, except a member's room and own player row, which Realtime needs. Filter any new secret in `get_player_view()` and test it in `tests/supabase/playerView.test.ts`. Never treat client-side role or host checks as security boundaries.

The database checks that only the host changes phases. Keep the `isHost` guards in the client for display. Realtime state and database updates should remain the source of synchronization.

## Type and import conventions

- Use the `@/` alias for `src` imports. It is configured in Vite, Vitest, and TypeScript.
- Core shared models are in `src/types/game.ts`.
- Room, player, action, vote, log, settings, role, and language types come from that file.
- `tsconfig.json` has `strict: true`; `noUnusedLocals` and `noUnusedParameters` are off.
- React components and hooks use semicolon-terminated code and existing named hook/context patterns.
- Services call the database functions through `callRpc()` from `src/lib/supabase.ts`, which throws when a call is refused or fails.
- Use `logger` for service/hook diagnostics and `formatErrorMessage` when surfacing user-facing hook errors.
- Preserve optimistic updates in `usePhaseActions` for votes, night actions and chat: local state changes first, then the RPC, while the next player view remains authoritative.

## Roles and localization

When adding a role:

1. Add the identifier to `RoleId` in `src/types/game.ts`.
2. Add the role definition, Turkish name/description, team, assets, and night behavior to `src/config/roles.ts`.
3. Draw its picture in `src/woodcut/RoleCut.tsx`.
4. Add it to `private.roles` in `supabase/schema.sql` and a new migration, and write its night or win behavior in the functions there.
5. Add its name and description to all four locales in `src/i18n/locales/`.
6. Add tests in `tests/supabase/`, and play the role in `tests/e2e/everyRole.spec.ts`.
7. Describe it in `docs/ROLES.md` and write its page of the website in `site/roles/`.

Use `getAssetPath()` for public role assets in TSX and TypeScript. Do not hardcode a root `/assets/...` path because `vite.config.js` uses `base: './'` for GitHub Pages subpaths.

UI text uses `t('section.key', replacements)` from `LanguageContext`. Add new keys to all locales in `src/i18n/locales/`: `en`, `tr`, `fr`, and `de`. English error texts are in `src/i18n/errorTexts.ts`. Tests fail on a missing key. Turkish is the default when no stored or browser locale matches.

Role names and descriptions in `ROLES` are Turkish fallbacks. The interface shows the `roles.<Id>` texts from the i18n dictionary.

## Styling and PWA behavior

Screens and dialogs are woodcut pages: use the parts in `src/woodcut/` and read `docs/design/DESIGN_SYSTEM.md` first. Colors are the CSS variables `--ink`, `--paper` and `--red`, which follow the phase of the game. Parts with older Tailwind colors sit inside `.woodcut-recut`, which overrides them.

There is no theme setting. Preserve safe-area handling and the `.touch-target` 44px convention for mobile controls.

Vite PWA behavior is configured in `vite.config.js` with `vite-plugin-pwa` and Workbox asset caching. `dist/` is generated by the build and should not be treated as source.

Manual chunk setup is vendor-based (`vendor-react`, `vendor-supabase`, `vendor-ui`). When changing package matching, normalize Windows-style module IDs with `id.replaceAll('\\', '/')`, matching the existing `manualChunks` implementation.

## Repository conventions

- Use Conventional Commit subjects: `feat:`, `fix:`, `docs:`, `style:`, `refactor:`, `perf:`, `test:`, `chore:`, or `ci:`.
- Release Please owns version and changelog automation. Do not manually edit `package.json` version, `CHANGELOG.md`, or `.release-please-manifest.json`.
- Pull requests should include the repository verification commands and pass `npm run test:coverage` and `npm run build`.
- For focused changes, run the relevant Vitest file before the full suite.
- Do not rely on older prose that conflicts with source: `package.json`, `src/types/game.ts`, and `src/config/roles.ts` are the authority for versions and supported roles.
