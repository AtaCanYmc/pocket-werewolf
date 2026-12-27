# Deployment guide

You do not need any of this to play: the game is at <https://pocketwerewolf.com.tr>. This guide is for running it yourself, for example to keep the rooms in your own database, to protect the creation of rooms with a password, or to have limits that you share with nobody.

Pocket Werewolf builds to static files, so any static host works. You also need a Supabase project for the rooms.

## 1. Set up Supabase

The website has [this guide with pictures](https://about.pocketwerewolf.com.tr/en/setup/), in four languages.

Without installing anything, with a free GitHub account:

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/AtaCanYmc/pocket-werewolf?devcontainer_path=.devcontainer%2Fsetup%2Fdevcontainer.json)

1. Click the button, then **Create codespace**. It takes a few minutes to get ready.
2. Answer the questions in the terminal at the bottom. If none appear, type `npm run setup:server` there and press Enter.
3. Keep the link that it prints. Afterwards you can delete the codespace at [github.com/codespaces](https://github.com/codespaces). To repair or update the server later, click the button again.

Or on your own computer, with Node:

```bash
npm install
npm run setup:server
```

The command asks for an [access token](https://supabase.com/dashboard/account/tokens) of your Supabase account and does the rest: it creates a project, installs the database, turns on anonymous sign-ins, tests the server as a player and writes `.env`. At the end it prints a link. Everyone who opens it once and agrees to use your server plays on it, in the hosted game. If you deploy the app yourself, continue with step 2.

- Create the token with **Generate new token**, then **Create legacy token**. The tokens that Supabase suggests first have limited access and cannot create a project.
- The token opens your whole account, so let it expire in 1 hour. The command sends it only to Supabase and does not store it.
- A new project is free on the free plan, which allows two active projects. On a paid plan it can cost money, so the command asks first.
- Run it again and choose the same project to repair a setup or update the database. It does not touch a project that belongs to another app.

### By hand

1. Create a project at [supabase.com](https://supabase.com/dashboard).
2. Open the SQL Editor and run [`supabase/schema.sql`](../supabase/schema.sql). It creates the tables, policies, cleanup functions and Realtime publication, and is written to be run again after an update.
3. In the project's Authentication settings, turn on **anonymous sign-ins**. Players get an identity this way without creating an account.
4. Optional: in the project's Realtime settings, turn off **Allow public access**. The app only uses private channels.
5. Copy the project URL and the publishable key from the project's API settings. The older `anon` key works too, but Supabase is retiring it.

To require a password for creating rooms, set it in the SQL Editor:

```sql
UPDATE public.app_settings SET value = 'your-password' WHERE key = 'admin_password';
```

The database checks this password whenever a room is created. Other [known limits](../SECURITY.md#known-limits) still apply.

### Update the database

Update the database before you deploy a new version of the app. The app reads and changes games through database functions, and an older schema does not have them. There are three ways:

- **`npm run setup:server`**: choose your project and confirm the update.
- **SQL Editor**: run the new `supabase/schema.sql` again.
- **Supabase CLI**: apply the new files in [`supabase/migrations/`](../supabase/migrations). Link the project once, then push. `--dry-run` lists the migrations without applying them.

  ```bash
  supabase link --project-ref <project-ref>
  supabase db push --remote --dry-run
  supabase db push --remote
  ```

  These flags are from version 3 of the CLI. You can also start with the CLI on a project that was set up in the SQL Editor. The first push then runs every migration, which is safe to do.

Supabase can also apply new migrations by itself when you push to `main`: connect your repository in the project's integration settings and turn on **Deploy to production**. [`ci-cd.yml`](../.github/workflows/ci-cd.yml) waits up to 5 minutes for the database before it deploys, and otherwise leaves the old version online. Other hosts do not wait, so there the app may go live shortly before the database is ready.

Update while no game is running, because browsers that still have the old app open stop working until they reload. Players in a running game lose their place when you update from a version without anonymous sign-ins.

Supabase limits anonymous sign-ins per IP address and hour. A browser signs in once and is remembered, but a large group on one network can reach the limit. You can raise it in the project's Authentication settings.

### Keep it running

- **When something is wrong**: `npm run doctor` checks the server in `.env`, and "Test connection" in the app's settings does the same. Both name the problem, such as a paused project, an old database or a wrong key, and link to the page of the dashboard that fixes it. The start page of the app shows the same notice by itself, so a database that you forgot to update is noticed before a game.
- **Cleanup**: Every night at 02:00 UTC the database deletes old rooms, logs and error reports, and anonymous users who have not been seen for 90 days. This uses the `pg_cron` extension, which the schema turns on. To see whether it ran:

  ```sql
  SELECT status, return_message, start_time FROM cron.job_run_details ORDER BY start_time DESC LIMIT 5;
  ```

- **A paused project**: Supabase [pauses a project on the free plan](https://supabase.com/docs/guides/platform/free-project-pausing) after about a week with little activity. It sends a warning by email first. While the project is paused, nobody can create or join a room. Choose **Resume project** in the dashboard, which works for up to a year. Projects on a paid plan are not paused.
- **Backups**: The free plan has no backups to download, and the game hardly needs any. Rooms live for a day at most, and players keep their record and settings in their own browser. If a project is lost, create a new one with the steps above, set your admin password again, and deploy the app with the new URL and key. Players get a new anonymous user without noticing. Only the error reports are gone.

### How many rooms fit

Measured on 25 December 2026 with a night of 8 players. Every phone fetched the game every 3 seconds, and once more after each change.

| Limit of the free plan | One room of 8 uses | Room for |
| :--- | :--- | ---: |
| 200 Realtime connections at the same time | 8 | 25 rooms at once |
| 5 GB of traffic a month | 10 to 25 MB in a game of 30 minutes | 200 to 500 games a month |
| Database time | 1.4 to 1.9 ms per fetch, or 0.5% of one processor core | More than the other two |

One fetch is 5 KB, and 25 KB after 60 chat messages. Compressed it is 1 to 4 KB. The traffic is calculated from these sizes plus about 1 KB of headers, not read from a bill.

Since then, a phone that hears of changes over Realtime fetches only every 10 seconds. With 8 browsers in a lobby for 45 seconds, that made 58% fewer fetches with a change every 15 seconds, and 43% fewer with one every 5 seconds. The table still has the numbers from before, so it is on the safe side.

### When the server is full

Above 200 connections, new phones get no live updates, but the game goes on: they ask every 3 seconds instead. `tests/e2e/twoPhones.spec.ts` plays a whole game this way. Nobody has tried it with hundreds of phones yet.

Too much traffic stops the game for everyone. Supabase first sends an email and gives [a grace period](https://supabase.com/docs/guides/platform/billing-faq#fair-use-policy), and later answers every request with status 402. The app then says that the server is full. This applies to all projects of the organization, so a second free project there is no backup.

1. Watch the traffic on the [usage page](https://supabase.com/dashboard/org/_/usage) of your organization, above all after you publish something about the game.
2. From half of the quota on, publish nothing new until you know how fast it grows.
3. From 80% on, change to the Pro plan. The address, the database and the app stay the same, and an upgrade lifts a restriction at once. The plan includes 250 GB of traffic instead of 5 GB. Leave the Spend Cap on if extra traffic must not cost anything. The game then stops again at the new limit. [What Supabase costs](SUPABASE_PRICING.md) compares the plans.

## 2. Choose a host

### GitHub Pages

1. Fork the repository.
2. In **Settings > Pages**, set the source to **GitHub Actions**.
3. In **Settings > Secrets and variables > Actions**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Push to `main`. [`ci-cd.yml`](../.github/workflows/ci-cd.yml) lints, typechecks, tests and builds the app, checks that the database is ready for it, then publishes `dist/`.

### Cloudflare

Serving files from Cloudflare Workers is [free and without a limit on requests](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/). [`wrangler.jsonc`](../wrangler.jsonc) describes the deployment and [`public/_headers`](../public/_headers) the cache.

1. In `wrangler.jsonc`, replace the address with one of a domain whose DNS is at Cloudflare. In a copy without a domain, remove `routes` and set `workers_dev` to `true`.
2. In the Cloudflare dashboard, create an account API token with the preset **Edit Cloudflare Workers**. Limit it to your account and your domain.
3. In the GitHub repository's **Settings > Secrets and variables > Actions**, add the token as the secret `CLOUDFLARE_API_TOKEN` and the account ID as the variable `CLOUDFLARE_ACCOUNT_ID`. The job **Deploy to Cloudflare** is skipped until the variable exists. From then on, GitHub Pages gets the website in `site/` instead of the game; its two addresses are at the top of `scripts/build-site.mjs`.
4. Push to `main`.

After each deployment the job **Open the Live Game** opens the game in a browser (`scripts/checkLive.mjs`) and fails if it does not work. In a copy, replace the address in that job too.

A browser keeps records, settings and the player's identity for each address, so they do not follow the app to a new one. Players can take their record along with a code from **My record**.

### Vercel and Netlify

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAtaCanYmc%2Fpocket-werewolf&project-name=pocket-werewolf&repository-name=pocket-werewolf&env=VITE_SUPABASE_URL,VITE_SUPABASE_ANON_KEY&envDescription=The%20address%20and%20the%20publishable%20key%20of%20your%20Supabase%20project.%20%22npm%20run%20setup%3Aserver%22%20writes%20both%20to%20.env.&envLink=https%3A%2F%2Fgithub.com%2FAtaCanYmc%2Fpocket-werewolf%2Fblob%2Fmain%2Fdocs%2FDEPLOYMENT.md%231-set-up-supabase) [![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/AtaCanYmc/pocket-werewolf)

1. Click a button and sign in. It copies the repository to your GitHub account.
2. Enter the address and the publishable key of your Supabase project. `npm run setup:server` writes both to `.env`.
3. Deploy. [`vercel.json`](../vercel.json) and [`netlify.toml`](../netlify.toml) already set the build.

- The copy does not follow this repository by itself. To update it, merge the new version into it, and [update the database](#update-the-database) first.
- The GitHub workflows come along with the copy. If you do not need them, turn them off in the copy under **Settings > Actions**. Otherwise the job for GitHub Pages fails until you turn Pages on.

There is no button for Cloudflare: [`wrangler.jsonc`](../wrangler.jsonc) names a domain that only this project owns.

### Any other static host

```bash
npm ci
npm run build
```

Upload `dist/`. Asset paths are relative, so the app also works from a subfolder.

## 3. Measure visits and games

Optional. The app can tell [PostHog](https://posthog.com) how many visits turn into finished games. Without a key it sends nothing.

1. Create a PostHog organization in the **EU** region and copy the project token, which starts with `phc_`. It ends up in the public JavaScript bundle, as PostHog intends. Never use a personal API key (`phx_`) here.
2. In the project's settings, check that **Discard client IP data** is on. EU organizations start with it on.
3. Set `VITE_POSTHOG_KEY` for the build. On GitHub it is a variable under **Settings > Secrets and variables > Actions**. The development servers and the end-to-end tests send nothing, even with a key in `.env`.
4. Put `?utm_source=instagram`, `youtube`, `tiktok`, `x` or `linkedin` behind the game's address in the profile of that account. `/ig`, `/yt`, `/tt`, `/x` and `/ln` are short links for them; `public/_redirects` sets them, for Cloudflare and Netlify. A profile can also link to the website, which hands such a source on to the game. For everyone else the website uses `site`, and invitations count as `invite`.

| Event | Sent by | With |
| :--- | :--- | :--- |
| `visit` | Every phone that opens the page | `source`, `language` |
| `room created` | The host's phone, but not for practice with bots | `source` |
| `game started` | The host's phone, with 3 or more people | `source`, `people`, `game` (2 or more is a rematch in the same room) |
| `game finished` | The host's phone, with 3 or more people | `source`, `people` |
| `$exception` | A phone on which the app fails, once for each mistake and 5 at most | `source`, the kind of error, its place in the code, `version`, `phase`, `browser` |

To keep your own visits out of the numbers, open the game once with `/?internal` in each browser you test with, also in the ones inside Instagram and TikTok and in the installed app, which each store their own. Every event from there then has `internal: true`; `/?internal=off` ends it. In the project's settings, add the event property `internal` **is not set** under **Filter out internal and test users**, and turn that filter on in your insights. A game you host counts as internal whoever plays in it. PostHog's own way, a cohort of people, finds nobody here, because the game does not send who someone is.

PostHog lists the errors under **Error tracking**. The text of an error stays in `private.error_reports` of the database, because it can quote a name or a room.

A funnel of the first four events, broken down by `source`, shows where people drop out. Each opened page has a random ID that is not stored, so a host who reloads the page, or moves from the browser inside Instagram to the one of the phone, counts as two visits and starts a new row in the funnel; compare the plain totals too. Players on a server of their own, and browsers with Do Not Track or Global Privacy Control, send nothing. `src/utils/measure.ts` sends the events without PostHog's library, so nothing else is collected. The privacy page in `site/privacy.ts` describes all this; change both together, and take the paragraph out of your copy if you do not measure.

## 4. Point link previews at your copy

Social previews need absolute addresses. In a fork, replace `https://pocketwerewolf.com.tr/` with your own address in `index.html`, `public/robots.txt`, `public/sitemap.xml` and both copies of `security.txt` under `public/`.

## Changing credentials without a rebuild

The values above end up in the public JavaScript bundle, which is normal for an anon key. Anyone can also override them in the app's Settings. The override is kept in that browser's `localStorage` as `PW_SUPABASE_URL` and `PW_SUPABASE_KEY`, and **Copy Setup Link** in Settings creates a link that sets up a friend's browser the same way.
