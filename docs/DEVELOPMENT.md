# Development guide

## Requirements

- Node.js `^20.19.0` or `>=22.12.0` (CI uses Node 22)
- A Supabase project, hosted or local

## Setup

`make setup` walks through everything: it installs dependencies, creates `.env` if there is none, and can start a local Supabase. To do it by hand:

```bash
npm install
cp .env.example .env
npm run dev
```

Fill in `.env` with your project's URL and anon key, and run [`supabase/schema.sql`](../supabase/schema.sql) in the Supabase SQL Editor. The app opens at <http://localhost:5173>.

### Local Supabase

This needs Docker and the [Supabase CLI](https://supabase.com/docs/guides/cli).

| Command | What it does |
| :--- | :--- |
| `make supabase-init` | Creates the CLI configuration, once per checkout |
| `make supabase-start` | Starts Supabase and applies the schema |
| `make supabase-status` | Shows the local URL and anon key for `.env` |
| `make supabase-db-reset` | Erases the local database, then applies the schema and sample data |
| `make supabase-stop` | Stops Supabase |

### Sample room

[`supabase/seed.sql`](../supabase/seed.sql) creates room `TEST`, with six players in the day phase, for checking the interface without gathering real players.

## Commands

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Starts the dev server |
| `npm test` | Runs the unit tests once |
| `npm run test:watch` | Reruns tests as files change |
| `npm run lint` | Runs ESLint |
| `npm run typecheck:tests` | Typechecks `tests/` |
| `npm run build` | Typechecks `src/` and builds `dist/` |
| `make verify` | Runs lint, tests, test typechecking and the build |

To run one file or one test:

```bash
npx vitest run tests/services/winCondition.test.ts -t "test name"
```

## Images

Role art lives in `public/assets/roles/` as 1024 px WebP. The service worker downloads all of it on the first visit, so keep new files near 150 KB:

```bash
cwebp -q 80 -m 6 NewRole.png -o public/assets/roles/NewRole.webp
```
