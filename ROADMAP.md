# Pocket Werewolf Roadmap

What makes Pocket Werewolf a premium game, what is still missing, and in which order it comes. The current release is in [package.json](./package.json), and [CHANGELOG.md](./CHANGELOG.md) lists everything that shipped.

The next step for this game is quality, not quantity. It has 21 roles, two modes, bots on three levels and a design of its own. What it does not have yet is proof: no whole evening on real phones has been played and written down, and no player outside the project has been watched while playing.

## When the game is premium

All of these are true:

1. Six people on their own phones, both iPhone and Android, play three games in a row. Nobody reloads the page, explains the app or asks what to do.
2. Someone who has never played opens an invitation and sits in the lobby within 30 seconds.
3. A mistake in the code never leaves a white page. The player gets back into the game, and the project learns about the error.
4. It sounds as deliberate as it looks.
5. The group wants another game, and finds its score, its rules and its deck where it left them.
6. It keeps the measured limits: main content within 2.5 s, taps answered within 200 ms, text at 200%, and a screen reader for a whole game.

## Now: ready to release

- [x] **Jailer and White Wolf**: Two more roles, which makes 21
- [x] **Shared Decks**: A link carries a deck and its name, and opens a room with it
- [x] **Shared Phone**: People without a phone play on someone else's, which they pass around

## Stage 1: Proven

Nothing new for players until this stage is done, apart from fixes.

### Real evenings

These need the project owner and other people. Each one ends with a list of problems, which come before everything else on this page.

- [ ] **Evening on Real Phones**: Two games with at least one iPhone and one Android phone, both with the app installed. Lock a phone at night, use flight mode for a moment, let the host leave, and turn on the narrator
- [ ] **First-Time Players**: Watch three people who do not know the app, without helping. Note where they stop
- [ ] **TV and Screen Reader**: One game with a real TV, and one with VoiceOver or TalkBack

### Nothing breaks an evening

- [ ] **Crash Page**: The app has no error boundary, so an error while drawing a page leaves it white in the middle of a game. Catch it, say so in the player's language, and return to the room with one tap. The same for a page that cannot be loaded after an update
- [ ] **Error Reports**: Errors on players' phones are invisible today. Store the message, the version and the phase in the project's own database, without names, chat or room codes, and with a limit per user
- [ ] **Safari in CI**: The browser tests run in Chromium only, but every iPhone uses WebKit. Run the two-phone game and the page checks there too
- [ ] **Protected Main Branch**: `main` deploys to players, but GitHub does not require the checks to pass. A broken dependency update already stopped a deployment that way. Require "Build & Verify" and "Test on Supabase"
- [ ] **Database Upkeep**: Clean up on a schedule instead of when someone opens a room, delete anonymous users who have not been seen for a long time, and write down how to restore a backup. Check what the hosting plan does with a project that nobody uses for a week
- [ ] **How Many Rooms Fit**: Measure once how many rooms the hosting plan carries when every player fetches the game every 3 seconds. The answer decides whether syncing needs work at all

## Stage 2: Polished

- [ ] **The First Minute**: `Home.tsx` is the largest page and carries the menu, the profile, passwords, decks from links and the practice game. Someone who comes by invitation should see one question, their name
- [ ] **Sound Design**: One set of sounds that belongs to the woodcuts, for nightfall, dawn, the vote and the end, with quiet in between. All sounds are generated in code today
- [ ] **Recorded Narrator**: A real storyteller's voice in four languages for the fixed sentences, with several versions of each. Recorded once and shipped as files, so a game costs nothing. The phone's own voice still reads names
- [ ] **Quick Phrases**: Buttons in the chat such as "I suspect Bora" or "I am the Seer, Bora is evil". Everyone reads them in their own language, and the bots understand them, which free text does not allow
- [ ] **House Rules**: A few rules that groups really use, each as a switch: a quiet first night, a second vote after a tie, a last word for the condemned, and extra cards in the middle for One Night
- [ ] **Scenarios**: Ready-made evenings with a name and a short story, each a deck, a mode, events and house rules in one tap. A shared link then carries the rules too, not only the deck
- [ ] **Role Figures**: How often a role survives, dies in the first night and wins, from the simulation, on the page of each role. The simulation already plays the games

## Stage 3: Coming back

- [ ] **Lasting Groups**: A group of friends keeps its score, past games and house rules across evenings, not only until the room is deleted. This needs finished games stored apart from rooms, and a decision on how long
- [ ] **Take the Record Along**: Move statistics and badges to a new phone with a code. No accounts, no email address

## Later, and only with players

Each of these waits for a reason, not for a date.

| Item | Starts when |
| :--- | :--- |
| Public rooms and Quick Match | Enough strangers are online at the same time. It also needs reporting and moderation |
| More roles | Players ask for a role that the 21 do not cover |
| Deck gallery | People share decks by link and ask where to find others |
| Delta updates instead of whole views | The measurement in Stage 1 shows that the plan is too small |

## Code health

Done along the way, with the change that needs it, never as a project of its own:

- A new role touches many functions in `supabase/schema.sql`. Move what a role is into columns of `private.roles` (hunts, needs more than one night, counts for the pack) whenever a function with such a list changes anyway.
- `Home.tsx` and `GameContext.tsx` are the largest files in the client. Split the first with "The First Minute".
- Every bug that a real evening finds gets a test.

## Taken off this roadmap

| Item | Why |
| :--- | :--- |
| Modular Role Engine with state machine, dispatcher and registry | It was meant to make new roles possible. Eleven roles came without it, and random games and simulations check the rules |
| Deterministic core with a seeded random generator | Its uses are covered: replays come from stored actions, and random games are tested after every move |
| Component Decomposition | Done with the redesign. The night, the lobby and the settings have fewer than 200 lines each |
| Runtime validation (Zod) and selector subscriptions | The database is the only source of data and has its own tests, and taps are within the limit |
| Separate staging project | CI starts a whole Supabase for every pull request and plays games on it |
| WebRTC voice chat | Groups sit in one room or are already in a call. It needs paid relay servers and echo handling |
| LAN mode | The rules run in Postgres. Playing without internet would need a second game server |
| Role Workshop and custom rules engine | A second product. House rules and scenarios cover what groups ask for |
| Tournaments, ranked play, seasons and levels | They reward playing a lot, not a good evening, and need many players |
| Friend lists and push notifications | Groups arrange their evenings elsewhere, and a link is enough to join |
| Bots with a paid language model, AI-written stories | Running costs per game, and secrets sent to another company. Quick phrases and a recorded narrator do the job |
| Reading free text with the rule-based bots | Unreliable in four languages. Replaced by quick phrases |

Two older decisions still hold: no separate game server next to Supabase, and no native app before the web app has proven itself on real phones.

## Shipped

| Version | Name | What came |
| :--- | :--- | :--- |
| `v2.8.0` | Foundation | Eight phases, 10 roles, four languages, QR code invitations, installable app |
| `v2.9.0` | Security and Integrity | Rules and secrets in the database, anonymous sign-in, migrations, shared countdown, reconnect, rematch, tests on a real Supabase |
| `v2.10.0` to `v2.16.0` | Bots and One Night | Easy and normal bots, the Jester, One Night, bots for missing players, room passwords, practice game |
| `v2.17.0` | More Roles | Bodyguard, Mayor, Survivor, Shadow Wolf and Medium, village events, hard bots and bots that talk, spectators, narrator, result card, record and badges, accessibility and browser tests |
| `v2.18.0` | Woodcut Design | Every page redesigned, Cupid, Serial Killer, text at 200%, page pictures in CI |
| `v2.19.0` | Evenings Together | TV screen, night events, Alpha Wolf, match replay, score of the room, lost votes sent again |

The redesign has its own plan, the [Premium Experience Roadmap](docs/design/PREMIUM_EXPERIENCE_ROADMAP.md). [ARCHITECTURE.md](./ARCHITECTURE.md) describes how the game works and who may see what.
