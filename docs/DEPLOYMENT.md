# Deployment Guide

Pocket Werewolf is a static PWA built with Vite (`base: './'`) and deployed to GitHub Pages.

## 1. Supabase Setup

1. Create a project at [supabase.com](https://supabase.com).
2. Open the SQL Editor and execute `supabase/schema.sql` to create tables, indexes, RLS policies, and the `supabase_realtime` publication.
3. Copy the Project URL and `anon` public key from **Project Settings -> API**.

## 2. GitHub Pages CI/CD

The workflow `.github/workflows/ci-cd.yml` runs on pushes to `main`:

1. Runs `npm ci`, `npm test`, and `npm run build`.
2. Injects repository secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` during build.
3. Publishes `dist/` to GitHub Pages.

Configure both secrets under **Settings -> Secrets and variables -> Actions** in your GitHub repository.

## 3. Manual Build

```bash
npm ci
npm test
npm run build
```

Serve `dist/` from any static host. Users can also override Supabase credentials at runtime from the in-app Settings modal (`localStorage` keys `PW_SUPABASE_URL` and `PW_SUPABASE_KEY`).
