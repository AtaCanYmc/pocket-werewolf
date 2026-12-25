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
- A free Supabase account for backend database and Realtime channel verification

### 1. Clone and Install

```bash
git clone https://github.com/AtaCanYmc/pocket-werewolf.git
cd pocket-werewolf
npm install
```

### 2. Configure Environment

Copy the example configuration:

```bash
cp .env.example .env
```

Populate `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Credentials can also be configured dynamically at runtime inside the in-app Settings dialog.

### 3. Initialize Database Schema

1. Open your Supabase Dashboard and navigate to the **SQL Editor**.
2. Run the SQL statements provided in [`supabase/schema.sql`](./supabase/schema.sql).
3. Turn on anonymous sign-ins in the project's **Authentication** settings.

### 4. Run Development Server

```bash
npm run dev
```

The application starts locally at `http://localhost:5173`.

To skip steps 2 and 3, run `npm run dev:local`. It starts the game at `http://localhost:5174` with a database of its own and needs no Supabase project.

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
npm test
npm run build
```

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

## License Terms

By submitting contributions to Pocket Werewolf, you agree that your work will be licensed under the terms of the project's [GNU General Public License v3.0](./LICENSE).
