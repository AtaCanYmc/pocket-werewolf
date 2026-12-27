# If Supabase fails

What to do when the game's server is gone, and how to move the game to a server of your own. For smaller problems, see the [runbook](launch/PRE_LAUNCH_AUDIT.md#runbook). For other providers, see [Alternatives to Supabase](SUPABASE_ALTERNATIVES.md).

## First decide

Run `npm run doctor` and look at [status.supabase.com](https://status.supabase.com).

| What happened | What to do |
| :--- | :--- |
| Supabase is down for some hours | Wait. Moving is the bigger risk |
| A quota is used up (status 402) | [Upgrade to Pro](DEPLOYMENT.md#when-the-server-is-full) |
| Only this project is broken | Create a new one with `npm run setup:server`, then [change the address](#2-change-the-address) |
| The account is closed, or Supabase is down for days | [Set up your own server](#1-set-up-your-own-server), then change the address |

Moving loses the running games and the users, nothing else. Rooms are deleted after a day anyway, and players' records are kept in their browsers.

## 1. Set up your own server

Supabase is open source and runs with Docker. The game needs no change for it.

You need:

- A Linux server with at least 4 GB of memory and 2 processor cores, better 8 GB and 4. Those are [Supabase's numbers](https://supabase.com/docs/guides/self-hosting/docker). Choose one in the EU.
- Docker with Docker Compose, Git, OpenSSL and Node on it. Only ports 22, 80 and 443 open.
- A name such as `db.example.com` that points to it. In Cloudflare, set the record to **DNS only**. Behind the proxy, all players would share a few addresses and reach the sign-in limit together.

**Get Supabase and create the secrets.** Take the newest `self-hosted/` tag if there is one.

```bash
git clone --depth 1 --branch self-hosted/v0.8.7 https://github.com/supabase/supabase
cp -r supabase/docker werewolf-server
cd werewolf-server
cp .env.example .env
sh utils/generate-keys.sh --update-env
sh utils/add-new-auth-keys.sh --update-env
```

`.env` now holds every secret of the server. Keep a copy in a password manager, and never commit it.

**Change these lines in `.env`:**

```ini
SUPABASE_PUBLIC_URL=https://db.example.com
API_EXTERNAL_URL=https://db.example.com/auth/v1
SITE_URL=https://pocketwerewolf.com.tr
PROXY_DOMAIN=db.example.com
ENABLE_ANONYMOUS_USERS=true
ENABLE_EMAIL_SIGNUP=false
```

Without `ENABLE_ANONYMOUS_USERS`, nobody can play.

**Limit the sign-ins.** Your own Supabase does not limit them until you name the header with the player's address. Create `docker-compose.game.yml`:

```yaml
services:
  auth:
    environment:
      GOTRUE_RATE_LIMIT_HEADER: X-Forwarded-For
      GOTRUE_RATE_LIMIT_ANONYMOUS_USERS: 150
```

**Start it.** Caddy gets the certificate for HTTPS by itself. The list leaves out the parts that the game does not use.

```bash
sh run.sh config add caddy
sh run.sh config add game
docker compose up -d --wait db auth rest realtime api-gw caddy
```

**Load the database.** Copy [`supabase/schema.sql`](../supabase/schema.sql) of the version that is live to the server:

```bash
docker compose exec -T db psql -U postgres -v ON_ERROR_STOP=1 -q < schema.sql
```

If rooms needed an [admin password](DEPLOYMENT.md#by-hand) before, set it again.

**Check it** from your computer. The key is `SUPABASE_PUBLISHABLE_KEY` in the server's `.env`. Never use the secret key here.

```bash
npm run doctor -- https://db.example.com <publishable key>
```

Then enter both values in the settings of the game on two phones, and play one round before everyone else gets the new address.

## 2. Change the address

Note the old address and key first. You need them to go back.

```bash
gh secret set VITE_SUPABASE_URL
gh secret set VITE_SUPABASE_ANON_KEY
gh workflow run ci-cd.yml --ref main
```

The first two commands ask for the value. The third tests, builds and deploys the game again, and stops before the deployment if the new server does not answer correctly.

Then:

- Open the game in a private window and create a room.
- Pages that were open keep the old address until they are loaded again. Say so where you announce it.
- Point the uptime check at the new address.
- Correct where the data is stored in `site/privacy.ts`, in all four languages.

## 3. While it runs

- **Updates of the database:** nothing applies them by itself any more. Run the new `schema.sql` on the server before you merge a change with a migration. CI does not deploy a version whose database is missing.
- **Updates of the server:** you are now responsible for its security. See [Supabase's guide](https://supabase.com/docs/guides/self-hosting/updating).
- **Backups:** the game has no data worth restoring. A copy of `.env` is enough to build the server again.

## Going back

Bring the database of the old project up to date, set the two old values and run the workflow again, as in step 2. Keep your own server for a day, so that running games can end.

## What was tested

On 27 December 2026, on a Mac with Docker and version `self-hosted/v0.8.7`:

- The database loaded without errors, and the nightly cleanup was set up.
- All 12 tests of `tests/stack/` passed, including live updates and access.
- 22 browser tests passed in Chromium and WebKit. They play whole games, with every role.
- Over HTTPS, live updates worked, and the dashboard asked for its password.
- Of 160 sign-ins from one address, the last 16 were refused. A made-up address in the header did not get around the limit.
- The seven running parts used about 1.2 GB of memory with hardly any players.

Not tested: a rented server, a certificate for a real name, changing the live address, and many players at once.
