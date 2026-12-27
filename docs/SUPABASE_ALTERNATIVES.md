# Alternatives to Supabase

Where the game could run if it has to leave Supabase, what each way costs in work, and what we have tried. Written on 27 December 2026. Prices and features change, so check the linked pages before you decide.

In an emergency, follow [If Supabase fails](EMERGENCY.md) instead. It has the steps.

## In short

- **Stay on Supabase.** A full quota is a reason to [change the plan](SUPABASE_PRICING.md), not the provider.
- **The way out is your own Supabase server.** The app needs no change, and whole games ran on it in a test.
- **Neon is the second choice.** Whole games ran on it too, but it sometimes lost track of who was asking. It is not ready for real players.
- **Anything without Postgres means writing the rules of the game again.** That is a new project, not a way out.

## What ties the game to Supabase

| Part | Where it is | How hard to move |
| :--- | :--- | :--- |
| Rules of the game | About 3,300 lines of SQL in `supabase/schema.sql` | Easy to another Postgres, a rewrite anywhere else |
| Calls from the app | `callRpc()` and `callWithoutUser()` in `src/lib/supabase.ts` | One file. The new server has to offer the same functions over HTTP |
| Sign-in without an account | The same file, and `auth.uid()` in the SQL | Each player needs a lasting ID of their own that the database can trust |
| Live updates | `watchRoom()` in the same file, and access rules in the SQL | Can be left out at first. The game then asks every 3 seconds, which uses more traffic |
| Nightly cleanup | `pg_cron` in the SQL | Any scheduled job can do it |
| Setup | The server settings, `npm run setup:server`, `npm run doctor` and the deployment in CI | Written for Supabase. Needs changes for any other provider |

Two things make a move easier. Rooms are deleted after a day and players' records stay in their browsers, so there is **almost no data to move**. And only `src/lib/supabase.ts` talks to Supabase while people play, which a lint rule protects.

## The ways compared

| Way | Change to the app | Change to the database | Live updates | Tried |
| :--- | :--- | :--- | :--- | :--- |
| New Supabase project | Only the address | None | Yes | `npm run setup:server` creates one |
| Your own Supabase server | Only the address | None | Yes | Yes, on a Mac |
| Neon | None, with a small gateway in front | Small additions | Not in our test | Yes, on a temporary project |
| Another Postgres host | None or one file | Small additions | You build them | No |
| Nhost | At least one file | Access through GraphQL | Not checked | No |
| Cloudflare Durable Objects | At least one file | Rewrite | A good fit | No |
| Firebase | At least one file | Rewrite | Yes | No |

### Your own Supabase server

Supabase is open source, so this is the same software on a machine you rent.

- **For it:** the 12 server tests and 22 browser tests passed on it, with every role. No quota for traffic or connections from Supabase.
- **Against it:** you look after security, updates and outages yourself.
- **Cost:** a server with 4 GB of memory at least, better 8 GB ([Supabase's numbers](https://supabase.com/docs/guides/self-hosting/docker)). Expect roughly 15 to 35 euros a month. That is an estimate from reports on the web, not an offer we compared.
- **Not tried:** a rented server and many players at once.

### Neon

[Neon](https://neon.com) hosts Postgres, with sign-in and an API over HTTP as additions.

- **For it:** the rules of the game run there unchanged, and 22 of 22 browser tests passed. A request for the state of a game took 65 ms (median).
- **Against it:** when many requests came at the same moment, 58 of 256 reached the database **without the player's ID**. Nobody was taken for another player, but the game refuses such a move for no visible reason.
- **Also missing:** a limit on sign-ins was not tested. Neon's [live updates](https://neon.com/docs/realtime/overview) are in beta and were not tried.
- **Extra part:** by its documentation, Neon's anonymous access gives players no ID of their own. Our test needed a small gateway that signs each one in. It would have to run somewhere, such as in a Cloudflare Worker.
- **Cost:** the [free plan](https://neon.com/docs/introduction/plans) has 5 GB of traffic a month, as much as Supabase's. The Launch plan has no monthly fee, includes 500 GB per project and charges for computing time and storage.

### Another Postgres host

The rules move as they are. Around them you need a service that offers the functions over HTTP, such as [PostgREST](https://postgrest.org), one that signs players in, and live updates or none. That comes close to rebuilding Supabase, so take your own Supabase server instead.

### Nhost

[Nhost](https://docs.nhost.io) also has Postgres and sign-in, but its API is GraphQL. All of the about 40 calls of the app would have to go through it. We read its overview and tried nothing.

### Cloudflare Durable Objects

Technically a good fit: one object per room, with connections that stay open, at the provider that already serves the app. There is a [free plan](https://developers.cloudflare.com/durable-objects/platform/pricing/) with daily limits. But all rules have to be written again in TypeScript and tested again, with every role. Think about it only if the game outgrows Postgres.

### Firebase

It has sign-in without an account and live updates, but no Postgres in its usual databases. All rules would become cloud functions. It costs as much work as Durable Objects and ties the game to one provider more tightly than today.

## Which way for which reason

| Reason | Way |
| :--- | :--- |
| A quota is full | [Pro plan](SUPABASE_PRICING.md) |
| Only this project is broken | New Supabase project |
| Supabase is down for some hours | Wait |
| The account is closed, or Supabase is down for days | [Your own Supabase server](EMERGENCY.md#1-set-up-your-own-server) |
| Prices or terms become unacceptable | Your own Supabase server first, then look at Neon without hurry |
| The game outgrows Postgres | Durable Objects, as a project of its own |

Further free projects or a second organization are [no way around a quota](SUPABASE_PRICING.md#why-more-free-projects-do-not-help).

## How to stay ready

- Keep the rules in plain Postgres. Before you use another feature that only Supabase has, ask what replaces it elsewhere.
- Keep `src/lib/supabase.ts` the only file that talks to the server.
- Do not build a second provider in advance. It would need care with every change and may never be used.
- Before a real move, rent a server for a few days and follow the [emergency guide](EMERGENCY.md) once. That is the largest gap in what we know.
- After any move, correct where the data is stored in `site/privacy.ts`, in all four languages.
