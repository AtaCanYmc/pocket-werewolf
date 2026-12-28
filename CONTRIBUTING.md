# Contributing to Pocket Werewolf

Thank you for contributing to Pocket Werewolf. This document outlines development workflows, code standards, and verification requirements for pull requests.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Development Setup](#development-setup)
- [Architecture Overview](#architecture-overview)
- [Branching and Workflow](#branching-and-workflow)
- [Commit Message Conventions](#commit-message-conventions)
- [Verification Requirements](#verification-requirements)
- [Adding Roles or Translations](#adding-roles-or-translations)
- [License Terms](#license-terms)

## Code of Conduct

All contributors are expected to adhere to our [Code of Conduct](./CODE_OF_CONDUCT.md). Please maintain professional and constructive communication across issues, discussions, and pull requests.

## Development Setup

### Prerequisites

- Node.js `^20.19.0 || >=22.12.0`
- npm `10.x` or higher

### 1. Clone and Install

```bash
git clone https://github.com/AtaCanYmc/pocket-werewolf.git
cd pocket-werewolf
npm install
```

### 2. Run the Game

```bash
npm run dev:local
```

The game starts at `http://localhost:5174` with its real rules and a database of its own. It needs no Supabase account, Docker or keys, and is enough for most changes.

### 3. Optional: Use a Supabase Project

`npm run setup:server` creates a project and writes `.env`. To do it by hand, copy the example configuration:

```bash
cp .env.example .env
```

Populate `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Credentials can also be configured dynamically at runtime inside the in-app Settings dialog.

Then prepare the database:

1. Open your Supabase Dashboard and navigate to the **SQL Editor**.
2. Run the SQL statements provided in [`supabase/schema.sql`](./supabase/schema.sql).
3. Turn on anonymous sign-ins in the project's **Authentication** settings.

Start the app with `npm run dev`. It opens at `http://localhost:5173`.

## Architecture Overview

Pocket Werewolf is a serverless Progressive Web Application (PWA).

- **Frontend:** React 19 and Vite 8
- **Language:** TypeScript 6 with strict type checking
- **Styling:** Tailwind CSS 3 and the woodcut styles in `src/woodcut/` (see [Design system](./docs/design/DESIGN_SYSTEM.md))
- **Backend and Realtime:** Supabase (PostgreSQL and Realtime)
- **Audio:** Web Audio API with CC0 recordings in `public/sounds/`, and sounds generated in code as the fallback (see [Sounds](./docs/DEVELOPMENT.md#sounds))

Refer to [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the phase diagram and database tables.

## Branching and Workflow

1. Fork the repository on GitHub.
2. Create a focused branch from `main`:
   ```bash
   git checkout -b feat/role-cupid
   # or
   git checkout -b fix/vote-tally-stalemate
   ```
3. Implement changes with corresponding test updates.
4. Execute verification commands locally before opening a pull request.
5. Push the branch to your fork and open a pull request against `main`.

## Commit Message Conventions

This project enforces [Conventional Commits](https://www.conventionalcommits.org/) to automate semantic versioning and changelog generation via Release Please.

Format: `<type>(<scope>): <subject>`

### Accepted Types

- `feat`: A new role, capability, or user-facing mechanic
- `fix`: A defect fix or state desynchronization resolution
- `docs`: Documentation, governance, or README updates
- `style`: Formatting or visual polish with no logic changes
- `refactor`: Structural reorganization without behavioral modification
- `perf`: Performance improvement or bundle size reduction
- `test`: Addition or refactoring of test suites
- `chore`: Tooling, dependency, or configuration updates
- `ci`: GitHub Actions workflow maintenance

## Verification Requirements

CI runs these checks on every pull request. Run them locally first, or use `make verify` to run them all:

```bash
npm run lint
npm run typecheck:tests
make test-packages
npm run test:coverage
npm run build
npm run build:site
```

`npm run test:coverage` runs the unit tests and fails if they cover less than 85% of `src/`. `npm test` is the same without measuring.

CI also starts a real Supabase, runs `make test-stack` against it and plays whole games in browsers with `make test-e2e`, among them three in which seven phones play every role. Run them yourself after `make supabase-start` if you change access rules, Realtime or the screens of the game. The browser test needs `npx playwright install chromium webkit` once.

## Adding Roles or Translations

### Adding a New Translation (i18n)

1. Add the language code to `LanguageCode` in [`src/types/game.ts`](./src/types/game.ts).
2. Register the language entry in `SUPPORTED_LANGUAGES` inside [`src/i18n/translations.ts`](./src/i18n/translations.ts).
3. Add its texts in [`src/i18n/locales/`](./src/i18n/locales) with the same keys as `en.ts`, including `errors`, and list the file under `locales` in `translations.ts`.

### Adding a New Game Role

1. Add the role identifier to `RoleId` in [`src/types/game.ts`](./src/types/game.ts).
2. Register role configuration and team alignment in [`src/config/roles.ts`](./src/config/roles.ts).
3. Draw its picture in `src/woodcut/RoleCut.tsx` (see [Images](./docs/DEVELOPMENT.md#images)).
4. Add the role's name and description to all four languages in [`src/i18n/locales/`](./src/i18n/locales).
5. Add the role to `private.roles` in [`supabase/schema.sql`](./supabase/schema.sql), implement its night action and win condition in the functions there, and cover them in [`tests/supabase/`](./tests/supabase/). If the role knows other players' roles, add that to `get_player_view()` and `private.bot_knows()`. Put the same change in a [new migration](./docs/DEVELOPMENT.md#schema-changes).
6. If the role acts at night, add its screen to [`NightPhase.tsx`](./src/components/game/NightPhase.tsx).
7. Describe the role in [`docs/ROLES.md`](./docs/ROLES.md), and write its page of the website in [`site/roles/`](./site/roles/).
8. Play the role on its pages in [`everyRole.spec.ts`](./tests/e2e/everyRole.spec.ts), which fails for a role that is in none of its decks.

## License Terms

By submitting contributions to Pocket Werewolf, you agree that your work will be licensed under the terms of the project's [GNU General Public License v3.0](./LICENSE).
