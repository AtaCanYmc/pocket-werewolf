# Pre-launch audit

State of 25 December 2026, commit `a682161`. It says what stands between the game and its first public video. What to build is in [ROADMAP.md](../../ROADMAP.md), how to run a server in [DEPLOYMENT.md](../DEPLOYMENT.md), and what to post in [LAUNCH_KIT.md](../marketing/LAUNCH_KIT.md); this page links to them instead of repeating them.

## Update of 27 December 2026

Checked again on `bde7567`, after the release of v2.23.0.

| Finding | Now |
| :--- | :--- |
| F1 | The home router that did not find the game finds it now. Still open: three mobile networks |
| F4 | Still open, and still the most important one. Production has seen three finished games, each a practice game of one person with five bots |
| F7 | Still open. No game with three or more people has been played, so PostHog has not counted a start or an end. Practice games are left out on purpose |
| F8 | Done. The owner raised the limit from 30 to 150 anonymous sign-ins per hour and IP address. The test evening will show whether 10 new browsers on one network get in |
| F9 | A whole game ends normally without live updates, in Chromium and WebKit (`tests/e2e/twoPhones.spec.ts`). Still open: the decision about Pro |
| F10 | Done. The nightly cleanup ran on 26 and 27 December. UptimeRobot asks for the start page, the website and `schema_version()` every 5 minutes, and a test with a wrong address reached the owner by email |
| F12 | Done. The owner has tested the contact addresses. The DMARC record is `v=DMARC1; p=none;`, which does not stop forged mail yet. `p=reject` is the next step |
| F19 | Done. Pull requests of Dependabot merge by themselves when the tests pass, except for major versions |
| New | On 26 December the start page failed four times in a browser older than Chrome 92, and offered only to load it again. Such browsers now get a page that says to update them. These visits may have been robots |

**About the numbers:** of 108 visits in three days, 65 were in English without a known source, and many of them came within seconds of each other. They are probably robots and tests, so do not compare the first video with this week.

The verdict stays no-go until the test evening (F4) has passed.

## Update of 26 December 2026

Checked again on `ecd3f4c`. The findings below keep their text from the day before.

| Finding | Now |
| :--- | :--- |
| F1 | 1.1.1.1, 8.8.8.8 and 9.9.9.9 find both addresses ten times out of ten. Still open: one home router did not find them, and nobody has tried three mobile networks |
| F2 | Done. The website and the privacy pages answer over HTTPS, and `http://` redirects. The certificate is valid until 25 March 2027 |
| F3 | Done. A run on `main` waited for both test jobs and the schema before it deployed |
| F6 | Done, and live since v2.22.0 |
| F10 | The nightly cleanup is scheduled and has not run in production yet. There are no error reports |
| F12 | Still open. There is no DMARC record |
| F15 | HSTS for 30 days, `nosniff` and a ban on frames are in `public/_headers`. TLS 1.2 as the minimum is still a setting in Cloudflare |
| F18 | Explained: `rls_auto_enable()` belongs to a Supabase option that turns on RLS for new tables. It runs only as an event trigger, so nobody can call it over the API |
| F19 | Cause found: GitHub blocks `pull_request_target` in public repositories. The workflow uses `pull_request` now. The next pull request of Dependabot will show whether it works |

Everything else is open as described. The verdict stays no-go until the test evening (F4) has passed.

## Verdict: no-go today

The rules, the isolation of secrets and the automatic tests are in good shape. What is missing is outside the code: an address that opens for everyone, a website with HTTPS, videos that show the right address, and one evening with real people. The gap in the pipeline that let a broken version reach players (F3) is closed on this branch.

Where this audit disagrees with the plan it was asked for:

1. **There is no release candidate to build.** `main` is deployed on every merge. Everything in v2.22.0 is live already as `2.21.0+a682161`, and the release only adds a number and a changelog. What needs a gate is the merge, not the tag.
2. **More analytics would not help.** Screen engagement, active time and feature adoption would need more data, a new privacy text and more consent questions, and no launch decision waits for them. The four events are enough.
3. **More automatic tests will not find the next problem.** The largest unknown is people at a table. No evening on real phones has been written down.
4. **The free plan is the real limit.** 25 rooms at once and 200 to 500 games a month is less than one successful video. The launch has to be slow on purpose.

## Checked and fine

| Area | Evidence |
| :--- | :--- |
| Schema matches the app | Production answers `schema_version()` with `20261226050000`, the number in the live bundle. All migrations in the repository are applied |
| Secret roles | Without signing in, `players`, `votes`, `night_actions` and `game_logs` answer "permission denied" in production, `rooms` and `app_settings` an empty list. `tests/supabase/playerView.test.ts` and `tests/stack/` cover members, spectators and outsiders |
| Supabase security advisor | No errors. Its warnings about `SECURITY DEFINER` functions describe the design: each function checks the caller itself |
| Analytics payload | The last 20 events in PostHog hold only `source`, `language` and two privacy flags. IP addresses are discarded, and no person profiles are made. `tests/utils/measure.test.ts` checks this with all 21 roles, and with names, codes and tokens in the address and the storage |
| Analytics failures | Blocked or offline requests are ignored (tested). There is no retry, so nothing is counted twice by one |
| Old addresses | The first game address hands over to the new one with the query, so `code` and `utm_source` survive. `www` and `http` redirect to the main address, and `canonical` is right |
| App updates | A new version waits for the end of a game (`tests/e2e/appUpdate.spec.ts`) |
| Scripts in text | React escapes names and chat. The only raw HTML is one fixed script on the page with the cards |
| Dependencies | `npm audit --omit=dev`: 0. One moderate problem in `semver`, a build tool only |
| Sound licenses | Every sound in the game is CC0, with source and hash in `docs/audio/AUDIO_MANIFEST.json` |

## Findings

Effort: S is a small change, M a day or less of a person's work, L more.

### P0: Launch blockers

#### F1. The new address does not open for everyone yet

- **Evidence:** 8.8.8.8 and 9.9.9.9 find `pocketwerewolf.com.tr`. 1.1.1.1 fails for part of the requests, because it still asks the old name servers of the registrar (`EDE 22`, `31.145.153.106 REFUSED`). All eight `.tr` servers already name Cloudflare. The zone became active on 25 December at 18:22 UTC, and the delegation is kept for up to 12 hours.
- **Impact:** For these players the game does not exist. The old address sends them to the new one, so it does not help either.
- **Risk:** High now, and it should end by itself.
- **Solution:** Wait. Change no DNS record. If it still fails after 24 hours, purge the name at <https://one.one.one.one/purge-cache/>.
- **Accepted when:** 1.1.1.1, 8.8.8.8, 9.9.9.9 and three Turkish mobile networks find the game and `about.` ten times in a row.
- **Verify:** `dig @1.1.1.1 pocketwerewolf.com.tr`, and phones without Wi-Fi.
- **Depends on:** Nothing. **Effort:** S.

#### F2. The website and the privacy page have no HTTPS

- **Evidence:** `https://about.pocketwerewolf.com.tr` answers with a certificate for another name. GitHub reports `https_certificate: null` and `https_enforced: false`. The old GitHub address redirects to `http://`.
- **Impact:** The privacy link in the game, which the law needs, ends in a browser warning. So do the role pages and the TV guide.
- **Risk:** High. GitHub can only issue the certificate once DNS works everywhere, so F1 comes first.
- **Solution:** After F1, check **Settings > Pages**. If no certificate appears within a day, remove the custom domain and add it again. Then turn on **Enforce HTTPS**.
- **Accepted when:** `/`, `/privacy/` and `/en/privacy/` answer 200 over HTTPS, and `http://` redirects.
- **Verify:** `curl -sI https://about.pocketwerewolf.com.tr/privacy/`
- **Depends on:** F1. **Effort:** S.

#### F3. The app could go live before its database, and before the tests on Supabase ended

**Fixed on the branch of this audit, open until the first deploy from `main` shows it.**

- **Evidence:** Both deploy jobs had `needs: ci` only. For `a682161`, Cloudflare was deployed at 20:09:15 and "Test on Supabase" passed at 20:13:39. Nothing compared the schema with production.
- **Impact:** "Your Supabase schema is out of date" in the middle of games. `ServerNotice` tells players on the start page, but does not stop them.
- **Risk:** Low per merge, and it would hit every room at once.
- **Solution:** The job "Wait for the Database" in `.github/workflows/ci-cd.yml` runs after both test jobs, and both deploys need it. It repeats `npm run doctor` for up to 5 minutes, so a paused project or a full quota also stops a deploy.
- **Accepted when:** A build that expects a newer schema than production is not deployed, and the old version stays online.
- **Verify:** Done by hand: the step passes against production, and fails for a build that expects a schema one number higher. Still to see: the job in a run on `main`.
- **Depends on:** Supabase applying migrations after a push to `main`. If it does not, apply them and run the failed jobs again. **Effort:** S.

#### F4. No evening with real people

- **Evidence:** All three items under "Real evenings" in [ROADMAP.md](../../ROADMAP.md) are open. PostHog has only `visit` events: no room, start or end of a game has ever arrived from production.
- **Impact:** The first impression of strangers would be the first test.
- **Risk:** High. Locked phones, the browser inside Instagram and sound on iPhones cannot be proven by CI.
- **Solution:** The [test evening](#test-evening) below.
- **Accepted when:** Its pass marks are met.
- **Verify:** The filled-in record, by a person.
- **Depends on:** F1 to F3. **Effort:** M, one evening and 6 to 8 people.

#### F5. The videos show the old address, and the Turkish ones do not exist

- **Evidence:** The end cards in `media/out/` read `pocketwerewolf.atacanymc.com.tr`, and so does the TV page inside the trailer. The first wave needs `night-math`, `role-spotlight` (Jester) and `vertical-trailer-15` in Turkish; only the English ones are there. The pictures of the game are older than the current design (capture hash `8bf5daef00ec14aa`, now `d0923b0d83f4dab4`). The sources already have the new address.
- **Impact:** The brand would start with a wrong address in every video.
- **Risk:** Certain, if they were posted as they are.
- **Solution:** Render again after the last change to the screens: `npm run media:capture`, `media:validate`, then `media:render` for each of the three with `--lang tr`.
- **Accepted when:** The three Turkish files have the new address and the current capture hash, and somebody has watched each on a phone, with and without sound.
- **Verify:** The `.manifest.json` next to each file, and eyes.
- **Depends on:** The freeze. **Effort:** S, plus the watching.

### P1: Launch quality

#### F6. Players who came by invitation lost their source

**Fixed on the branch of this audit.**

- **Evidence:** `src/utils/measure.ts` read the address for each event, and `saveActiveRoom()` takes `code` out of it on joining. The same page sent `invite` for the visit and `other` for a room created later.
- **Impact:** "Someone was invited and then hosted a game" is the best sign that the game spreads, and it was counted as `other`. `instagram` and `youtube` were not affected, because `utm_source` stays in the address.
- **Risk:** Wrong decisions, no harm to players.
- **Solution:** The source is read once, when the page opens. After a reload in a room it is still `other`, because nothing is stored.
- **Accepted when:** A visit by invitation and a room created afterwards both say `invite`.
- **Verify:** "remembers an invitation" in `tests/utils/measure.test.ts`.
- **Depends on:** Nothing. **Effort:** S.

#### F7. The way from room to finished game is unproven in PostHog

- **Evidence:** Tests cover it, production has never sent it (F4). The host's phone counts; when the host changes in mid-game, start and end come from two phones, so a funnel shows too few and the totals are right.
- **Impact:** After the first video it would be unclear whether zero means no games or no counting.
- **Risk:** Medium.
- **Solution:** Use the test evening. Open the host's link with `?utm_source=instagram`.
- **Accepted when:** PostHog shows one room, three starts with `game` 1, 2 and 3, and three ends, all from `instagram`.
- **Verify:** Compare with the record on paper.
- **Depends on:** F4. **Effort:** S.

#### F8. Many players behind one address can be refused

- **Evidence:** Supabase limits anonymous sign-ins per IP address and hour, 30 unless changed. Turkish mobile networks put many customers behind one address. The value set in production could not be read in this audit.
- **Impact:** New players cannot join, above all on mobile data after a video.
- **Risk:** Medium, and it looks like a broken game.
- **Solution:** Look it up under **Authentication > Rate Limits** and raise it, for example to 150. A CAPTCHA would stop abuse better, but costs every new player a step, so keep it for a real attack.
- **Accepted when:** The value is written into the go/no-go list, and 10 new browsers on one network join in a row.
- **Verify:** The test evening.
- **Depends on:** Access to the dashboard. **Effort:** S.

#### F9. Nobody has seen the game above 200 connections

- **Evidence:** [DEPLOYMENT.md](../DEPLOYMENT.md#when-the-server-is-full) says so. The code falls back to asking every 3 seconds.
- **Impact:** Slower games if it works, stuck rooms if not. Traffic is the harder limit: 5 GB a month, then every request answers 402 for all projects of the organization.
- **Risk:** Medium, only after a success.
- **Solution:** Do not test it on production, where it costs quota. Block Realtime in two browsers and finish a game on polling alone. Keep the rules at 50% and 80% of the quota, and decide now who pays for Pro.
- **Accepted when:** A game ends normally without Realtime, and the owner has written down the decision about Pro.
- **Verify:** `tests/e2e/weakConnection.spec.ts` is the place for it.
- **Depends on:** Nothing. **Effort:** M.

#### F10. Nobody is told when something breaks

- **Evidence:** Errors reach `private.error_reports`, which has to be opened by hand. Nothing watches whether the game opens. The nightly cleanup is scheduled and has not run in production yet.
- **Impact:** Players report an outage first.
- **Risk:** Medium in launch week.
- **Solution:** Look once a day during the launch (see the [runbook](#runbook)). One free uptime check on the start page and on `schema_version()` is enough. No Sentry.
- **Accepted when:** A wrong address in the check causes a message on the owner's phone, and `cron.job_run_details` has a run with `succeeded`.
- **Verify:** Both by hand.
- **Depends on:** The owner's choice of a service. **Effort:** S.

#### F11. Going back to an older version was never tried

- **Evidence:** No document describes it. Migrations only go forward.
- **Impact:** The first try would be during an outage.
- **Risk:** Medium.
- **Solution:** `wrangler rollback` for the app, never for the database. A migration must therefore keep working with the version before it, and removals wait for the next release. Try it once in a quiet hour.
- **Accepted when:** The version before is online and forward again, and an installed app follows both times.
- **Verify:** The version in the bundle.
- **Depends on:** F3. **Effort:** S.

#### F12. Contact addresses are set up, but not proven

- **Evidence:** Cloudflare forwards `help@`, `social@` and `security@`, with MX and SPF records. There is no DMARC record, so others can send mail in the name of the domain. This audit sent no mail.
- **Impact:** Lost reports, among them requests under KVKK, which have deadlines.
- **Risk:** Low.
- **Solution:** Send one mail to each address from an account that is not the target. Add the TXT record `_dmarc` with `v=DMARC1; p=reject;`, as the domain sends no mail.
- **Accepted when:** Three mails arrive, not in the spam folder.
- **Verify:** By hand.
- **Depends on:** F1. **Effort:** S.

#### F13. The privacy page has not been read by a lawyer

- **Evidence:** The item is open in [LAUNCH_KIT.md](../marketing/LAUNCH_KIT.md#before-the-first-video). The text matches what the code does.
- **Impact:** Legal, with data outside Turkey and possibly young players.
- **Risk:** Cannot be judged here.
- **Solution:** Ask a lawyer about the transfer abroad, legitimate interest for counting, and children.
- **Accepted when:** The answer is there and the text follows it.
- **Verify:** By the owner.
- **Depends on:** F2. **Effort:** M.

#### F14. The audio preview and the finished video are mixed differently

- **Evidence:** The Audio Studio cuts below 32 Hz, adds 3 dB at 80 Hz and compresses 3:1. `media/scripts/audio.mjs` does none of it. Running that chain over five finished videos changes loudness by 0.6 to 0.9 LU and the bass by 0.4 to 0.8 dB, so on a phone the difference is hardly audible. More important: the videos aim at -14 LUFS and measure -15.9 to -17.2, because `loudnorm` runs once. The manifest records only the aim. A missing recording is silently replaced by a generated sound.
- **Impact:** Quieter than the videos around them.
- **Risk:** Low.
- **Solution:** Run `loudnorm` twice with measured values, write the measured loudness to the manifest, and stop when an approved recording is missing. Take the bass boost out of the preview instead of adding it to the videos. Ducking is not needed: the first wave has no voice.
- **Accepted when:** The videos measure -14 LUFS ±1 with a true peak of -1 dBTP or lower.
- **Verify:** `measureLevels()` in `media/scripts/measure.mjs`.
- **Depends on:** Before F5, so that the videos are rendered once. **Effort:** S.

### P2: After the launch

| | Finding | Evidence and impact | Solution and check | Effort |
| :--- | :--- | :--- | :--- | :--- |
| F15 | No security headers | No HSTS, `X-Content-Type-Options` or `frame-ancestors`; TLS 1.0 is allowed. Low risk, as there are no accounts | Add them in `public/_headers`, and TLS 1.2 in Cloudflare. A full CSP must allow servers of one's own. Check with `curl -I`. HSTS only after F2 | S |
| F16 | Room codes can be guessed | 4 of 32 characters, about 1 million codes. Wrong codes are not counted. With 25 rooms, one try in 42,000 hits, and shows only what the village knows. [Known limit](../../SECURITY.md#known-limits), and a room password helps | Leave it. Longer codes when hundreds of rooms are open | S |
| F17 | Anyone can call the cleanup | `cleanup_daily_game_logs()` and `cleanup_stale_rooms()` are open to `anon`. They delete only what is due, so it costs database time | Revoke them with the next migration. Check with the stack test | S |
| F18 | A function that the repository does not know | `rls_auto_enable()` exists in production and not in `schema.sql` | Find out where it comes from before touching it | S |
| F19 | A failing workflow on every pull request | "Dependabot Auto-Merge" ends in `startup_failure`, so updates do not merge by themselves | Open one run in GitHub and read its message | S |
| F20 | The wipe in the vertical trailer covers only a part of the picture | `KnifeWipe` lies inside the safe area, so a dark box appears instead of a cut | Move it to the stage. Look at second 10 | S |

### Deferred

New roles and modes, native apps, payments, large refactoring, a staging project, Sentry, session recordings, a CAPTCHA, voiceover, all 21 role videos, and the remaining items of Stages 3 and 4. The [roadmap](../../ROADMAP.md) says what each one waits for.

## Release plan for v2.22.0

1. **Freeze:** From now on, `main` takes only `fix:`, `docs:` and `ci:` changes that belong to a finding above.
2. **Candidate:** Merge this branch with F3 and F6. The commit that is then live is the candidate. The version in its bundle, such as `2.21.0+abc1234`, names it.
3. **Prove it:** Play the test evening on exactly that commit. A fix makes a new candidate, and the part it touches is played again.
4. **Release:** Merge [the release pull request](https://github.com/AtaCanYmc/pocket-werewolf/pull/226). It is blocked now: its checks wait for a person to choose **Approve and run**, because a bot opened it. It changes only the version and the changelog, but it still deploys, so do it while no game runs.
5. **After it:** Open the game, create a room, start a game with bots.

A migration during the freeze needs a reason from the P0 list.

## Test evening

Nothing here is done. A tick needs a person, a date and a device; a green CI run is not one.

**Table:** 6 to 8 people, at least 2 iPhones with Safari and 2 Android phones with Chrome, one of them on mobile data. One person writes and does not help. **Before:** note the commit, Supabase's usage and the time.

| Game | Setup | Do this on purpose |
| :--- | :--- | :--- |
| 1 | Host opens the Instagram link, standard deck, narrator on | Two people join inside Instagram's browser. Lock a phone for 60 seconds at night |
| 2 | Rematch with the trial and speaking turns, TV or Mi Box with `/?tv` | One phone goes from Wi-Fi to mobile data. The host closes the browser by day and comes back after a minute |
| 3 | Rematch, two people share a phone | Flight mode for 20 seconds during a vote. One person joins late to watch |

Separately, with one person each: a visit from YouTube on a phone, and a whole game with VoiceOver and one with TalkBack.

**Pass marks**

- [ ] Three games end, and nobody reloads because something hangs
- [ ] Each new player is in the lobby within 30 seconds, and nobody has to ask what to do
- [ ] No secret is seen on the TV, by a spectator or on the shared phone
- [ ] A new host takes over, and the old one gets back in
- [ ] The narrator and the sounds work on an iPhone after it was locked
- [ ] PostHog counts what the paper says (F7)
- [ ] `private.error_reports` is empty or explained

**Record for each problem:** time, phone and browser, phase, what happened, whether the game went on. A game that stops or a secret that leaks is a P0.

## Soft launch

| Step | Who | Go on when |
| :--- | :--- | :--- |
| 1. Friends | 3 groups with the plain link, 3 to 5 days | 8 of 10 started games finish, no P0 |
| 2. First video | Night Math, Turkish, on Instagram and YouTube | 72 hours under 50% of the quota |
| 3. Second and third | Jester, then the short trailer, three or four days apart | As in step 2 |
| 4. Decide | 14 days after the first | Shares, rooms, finished games and rematches for each source |

These marks are a start, not measured values. Stop posting at 50% of the traffic or 15 rooms at the same time.

## Go/no-go

All must be ticked by the owner before the first video.

- [ ] F1: Three resolvers and three mobile networks open the game
- [x] F2: The privacy page opens over HTTPS
- [x] F3: A run on `main` has waited for the tests and the schema before it deployed
- [ ] F4: The test evening has passed on the candidate
- [ ] F5: The three Turkish videos are new and have been watched
- [ ] F7: One real game is in PostHog
- [x] F8: The sign-in limit is known: 150 per hour and IP address
- [ ] F9: Who pays for Pro, and up to how much, is decided: ______
- [x] F10: The uptime check has sent a test message, and the cleanup has run
- [ ] F11: Going back was tried once
- [x] F12: Mail arrives at all three addresses
- [ ] F13: A lawyer has answered
- [ ] The links in the profiles carry `utm_source` and open the game

## Runbook

First find out what is broken: `npm run doctor`, then [Cloudflare](https://www.cloudflarestatus.com), [Supabase](https://status.supabase.com). In every case: stop posting, write down the time, and answer comments with one honest sentence.

| Sign | Do this |
| :--- | :--- |
| A new version is broken | `npx wrangler rollback` (needs a login to Cloudflare), then revert the commit on `main`, or the next merge brings it back |
| "Schema is out of date" | Apply the missing migrations, see [Update the database](../DEPLOYMENT.md#update-the-database). Do not roll the database back |
| The address does not open | `dig @1.1.1.1` and `@8.8.8.8`. If only one fails, wait or purge its cache. If both do, look at the domain and the zone in Cloudflare |
| "The server is full", status 402 | Upgrade to Pro, see [When the server is full](../DEPLOYMENT.md#when-the-server-is-full) |
| The project is paused | **Resume project** in the dashboard |
| Supabase is gone for days, or the account is closed | Move the game, see [If Supabase fails](../EMERGENCY.md) |
| New players cannot join, old ones can | The limit on anonymous sign-ins (F8). Raise it |
| Far too many rooms | Set the [admin password](../DEPLOYMENT.md#by-hand). It stops all new rooms, also those of honest players, and running games go on |
| A secret leaked | Set the admin password, roll back, and write the test before the fix. Tell the players who asked |
| PostHog is down or full | Nothing. The game does not need it |

Once a day in launch week:

```sql
SELECT * FROM private.error_reports ORDER BY last_seen DESC LIMIT 20;
SELECT status, start_time FROM cron.job_run_details ORDER BY start_time DESC LIMIT 3;
SELECT count(*) AS open_rooms FROM public.rooms;
```

## What this audit could not check

Real devices, the browsers inside Instagram and YouTube, a real TV, screen readers, the limits set for anonymous sign-ins, this month's traffic at Supabase, the delivery of mail, PostHog's billing limit, and load above 200 connections.
