# Development Guide

## Prerequisites

- **Node.js**: `^20.19.0` or `>=22.12.0` (CI runs Node 22)
- **npm**: `>=10.0.0`
- **Supabase project**: Free tier PostgreSQL + Realtime

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Configure environment variables in `.env` (or use the in-app Settings modal):

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

3. Apply `supabase/schema.sql` in the Supabase SQL Editor. Optionally run `supabase/seed.sql` to create test room `TEST`.

## Commands

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Vite dev server at `http://localhost:5173` |
| `npm test` | Run Vitest unit tests once (jsdom) |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run lint` | Run ESLint across the repository |
| `npm run typecheck:tests` | Typecheck `tests/` with `tsconfig.test.json` |
| `npm run build` | Run `tsc` on `src/` and build production bundle to `dist/` |
