# Deployment guide

Pocket Werewolf builds to static files, so any static host works. You also need a Supabase project for the rooms.

## 1. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com/dashboard).
2. Open the SQL Editor and run [`supabase/schema.sql`](../supabase/schema.sql). It creates the tables, policies, cleanup functions and Realtime publication, and is written to be run again after an update.
3. In the project's Authentication settings, turn on **anonymous sign-ins**. Players get an identity this way without creating an account.
4. Optional: in the project's Realtime settings, turn off **Allow public access**. The app only uses private channels.
5. Copy the project URL and the `anon` public key from the project's API settings.

To require a password for creating rooms, set it in the SQL Editor:

```sql
UPDATE public.app_settings SET value = 'your-password' WHERE key = 'admin_password';
```

The database checks this password whenever a room is created. Other [known limits](../SECURITY.md#known-limits) still apply.

When you update the app, run `supabase/schema.sql` again before you deploy. The app reads and changes games through functions in that file, and an older schema does not have them. Update while no game is running, because browsers that still have the old app open stop working until they reload. Players in a running game lose their place when you update from a version without anonymous sign-ins.

Supabase limits anonymous sign-ins per IP address and hour. A browser signs in once and is remembered, but a large group on one network can reach the limit. You can raise it in the project's Authentication settings.

## 2. Choose a host

### GitHub Pages

1. Fork the repository.
2. In **Settings > Pages**, set the source to **GitHub Actions**.
3. In **Settings > Secrets and variables > Actions**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Push to `main`. [`ci-cd.yml`](../.github/workflows/ci-cd.yml) lints, typechecks, tests and builds the app, then publishes `dist/`.

### Vercel

1. Import the repository. [`vercel.json`](../vercel.json) already sets the build command, output folder and cache headers.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables.
3. Deploy.

### Any other static host

```bash
npm ci
npm run build
```

Upload `dist/`. Asset paths are relative, so the app also works from a subfolder.

## 3. Point link previews at your copy

Social previews need absolute addresses. In a fork, replace `https://atacanymc.com.tr/pocket-werewolf/` with your own address in `index.html`, `public/robots.txt`, `public/sitemap.xml` and both copies of `security.txt` under `public/`.

## Changing credentials without a rebuild

The values above end up in the public JavaScript bundle, which is normal for an anon key. Anyone can also override them in the app's Settings. The override is kept in that browser's `localStorage` as `PW_SUPABASE_URL` and `PW_SUPABASE_KEY`, and **Copy Setup Link** in Settings creates a link that sets up a friend's browser the same way.
