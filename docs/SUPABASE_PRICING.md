# What Supabase costs

What the free plan and the Pro plan include, how many games fit in each, and when to change. The prices are from Supabase's documentation on 27 December 2026, in US dollars and without tax. Check the [current prices](https://supabase.com/pricing) before you pay.

## In short

- Start with the free plan. It costs nothing and holds about 200 to 500 games a month.
- Change to Pro at 80% of a quota. It costs $25 a month for one project.
- Leave the Spend Cap on. Extra traffic then costs nothing, but the game can stop at the new limit.

## The two plans

| | Free | Pro | Above the Pro quota, with the Spend Cap off |
| :--- | :--- | :--- | :--- |
| Price | $0 | $25 a month | |
| Traffic (egress) a month | 5 GB | 250 GB | $0.09 per GB |
| Realtime connections at the same time | 200 | 500 | $10 per 1,000 |
| Realtime messages a month | 2 million | 5 million | $2.50 per million |
| Monthly active users | 50,000 | 100,000 | $0.00325 each |
| Database | 500 MB per project | 8 GB of disk per project | $0.125 per GB |
| Backups | Not included | Daily, the last 7 days | |
| Paused when hardly used for 7 days | Possible | No | |

Sources: [plans and quotas](https://supabase.com/docs/guides/platform/billing-on-supabase), [backups](https://supabase.com/docs/guides/platform/backups), [pausing](https://supabase.com/docs/guides/deployment/going-into-prod).

The quotas for traffic, connections, messages and users belong to the **organization**. All its projects share them.

## What that means for the game

| | Free | Pro |
| :--- | ---: | ---: |
| Games of 8 players a month, by traffic | 200 to 500 | 10,000 to 25,000 |
| Rooms of 8 with live updates at the same time | 25 | 62 |

These are estimates. They use 10 to 25 MB for a game of 30 minutes and one connection per phone, from [How many rooms fit](DEPLOYMENT.md#how-many-rooms-fit).

- **Traffic** is probably the first quota to run out. When it does, the game can stop for everyone.
- **Connections:** above the limit, the game goes on without live updates. Phones then ask every 3 seconds, which uses more traffic.
- **Messages:** each change of a room counts once for every phone that listens. For example, 100 changes with 8 phones are 800 messages. Nobody has measured a whole game yet, so watch this number too.
- **Users:** everyone who plays in a new browser counts as a new user.

## What a month of Pro costs

| Case | Calculation | Total |
| :--- | :--- | ---: |
| One project, within the quotas | $25 | $25 |
| One project, 350 GB of traffic, Spend Cap off | $25 + 100 GB × $0.09 | $34 |
| Three running projects | $25 + 2 × about $10 | about $45 |

Each project runs on its own server, for about $10 a month in the smallest size. The plan includes $10 of credit, which pays for one. Paused projects in the organization cost extra once you start them again.

The [Spend Cap](https://supabase.com/docs/guides/platform/cost-control#spend-cap) covers the quotas in the first table. It does not cover servers of further projects, larger servers or add-ons such as a custom domain.

## When a quota is used up

Supabase sends an email and gives a grace period. After that it can answer every request with status 402, normally for all projects of the organization. This ends when the next billing period starts, or at once with an upgrade. After one grace period you may not get another. See the [Fair Use Policy](https://supabase.com/docs/guides/platform/billing-faq#fair-use-policy).

### Why more free projects do not help

- Projects in one organization share the quota and the restriction.
- You can have two active free projects, counted across all organizations that you own or administer.
- A second organization only to get around the quota could count as abuse, which Supabase may restrict without notice.
- Two servers would also split the players: people on different servers cannot join the same room.

## When to change the plan

1. Look at the [usage page](https://supabase.com/dashboard/org/_/usage) once a week, and every day after you publish a video.
2. At 50% of a quota, publish nothing new until you know how fast it grows.
3. At 80%, [upgrade to Pro](https://supabase.com/dashboard/org/_/billing). It works at once, and the address, database and app stay the same.
4. Check that the Spend Cap is on.
5. When it is quiet again, go back to the free plan. You get the unused days as credit for later invoices, not as money. Check first that the database is below 500 MB and that you have no more than two active projects.

Decide before you publish something big who pays, and for how many months at most.
