# Architecture Overview

Pocket Werewolf is a serverless real-time web application built with React 19, Vite 8, Tailwind CSS 3, and TypeScript 6 (`strict: true`). All persistence and room state synchronization run on Supabase (PostgreSQL and Realtime).

---

## 1. Frontend & State Architecture

`src/main.tsx` nests three providers: `LanguageProvider` -> `ToastProvider` -> `GameProvider`. `src/App.tsx` renders the active view solely from `room.status`.

`GameContext` composes four hooks:

- `useRealtimeRoom`: Fetches the player's view of the room whenever Realtime reports a change to `rooms`, with a 3-second polling fallback, sends the heartbeats and takes over from a host who is away. Once Realtime has reported a change, it polls every 10 seconds, until the channel fails or a poll finds a change that was not reported. A hidden tab polls every 15 seconds. While requests fail the wait doubles up to 30 seconds; returning to the tab or to the network asks at once. The notice about a lost connection appears as soon as the browser reports that it is offline.
- `useResumeRoom`: Returns to the room this browser was in before a reload, and keeps trying while the server cannot be reached.
- `useRoomActions`: Handles room creation, joining, leaving, lobby ready toggles, bots, player kicking, deck updates, and room settings updates.
- `usePhaseActions`: Calls the phase transitions (`startGame`, `advanceToNight`, `resolveNight`, `advanceToDay`, `advanceToVoting`, `resolveVoting`, `resetToLobby`), the phase timer, night actions, voting, `submitHunterShot` and chat.

Game rules run in Postgres functions (see [section 4](#4-game-functions)). `src/services/` holds thin wrappers that call them through `callRpc()` (`gameEngine.ts` is the barrel re-export):

- `roomService.ts`: Reading the player's view, creating, joining and leaving rooms, lobby changes, heartbeats, host takeover, starting and resetting a game.
- `nightService.ts`: Night actions and ending the night.
- `voteService.ts`: Voting and counting the votes.
- `hunterService.ts`: The Hunter's last shot in the `hunter_shot` phase.
- `timerService.ts`: Pausing the phase timer and ending a phase whose time is up.
- `chatService.ts`: Town, Ghost and Werewolf chat.
- `recordService.ts`: Taking a player's record to another device.
- `tvService.ts`: Putting a room on a TV with a code.
- `adminService.ts`: Checks whether creating a room needs the admin password. The `create_room` RPC verifies it.

### When something breaks

`CrashGuard` surrounds the app and shows `CrashPage` instead of a white page when a page cannot be drawn or loaded. Its button loads the app again, and `useResumeRoom` leads back to the room. `src/utils/errorReports.ts` then sends the mistake to `report_error()`, as it does for errors outside of drawing. A report has the message without quoted text, the line of code, the version, the phase and the browser, never a user or a room. Lost connections are not reported. `private.error_reports` counts equal reports in one row, holds 1000 at most and drops those not seen for 30 days.

### Shared phone

Several people can play on one phone. Each of them is an anonymous user of their own, with a Supabase client and a stored session per slot (`getSupabase(slot)` in `src/lib/supabase.ts`), so the database treats them like players with separate phones and hides from each what they may not know. `src/utils/phoneSeats.ts` keeps in `PW_PHONE_SEATS` who they are and who holds the phone; slot 0 is its owner. `callRpc()` acts for the holder unless it gets a `slot`. When the phone changes hands, `GameProvider` starts afresh, and `App` shows the `Handover` page until the next person confirms. Heartbeats go out for everyone on the phone.

### Narrator

`Narrator` reads new entries of `logs` aloud (`src/utils/narrator.ts`), plus the Hunter's last shot and the result. In English, German and French it plays a recording from `public/narrator/` and lets the Web Speech API read only the name after it. In Turkish, and when a recording does not load, the Web Speech API reads the whole sentence. It reads only entries that have an `event` and no `target_role`, so chat and private messages stay silent. It is off by default and stored per phone, skips events older than 15 seconds, and keeps the screen on while it is in a room.

### Result card

After a game `ShareResult` draws a 1080×1350 JPEG on a canvas (`src/utils/resultCard.ts`) and offers it through the Web Share API, or as a download where files cannot be shared. Nothing is uploaded. The picture is drawn before the player taps, because iOS opens its share sheet only right after a tap. `findHighlight()` picks the best moment from the night actions and deaths, and only credits a player when nobody else can have done it.

### Player record

`MyRecord` on the end screen counts a finished game once, by the ID of its `gameStarted` log, and `playerStats` keeps the totals in `localStorage` (`PW_STATS`). Badges are computed from these totals. Practice games and spectators are not counted. To take the record to another device, `offer_record` keeps a copy in `private.record_codes` for 15 minutes under a code of eight characters, and `take_record` returns it on the other device, which replaces its own record after asking. `readStats` drops whatever a foreign record holds that the app cannot count.

The score of a room is kept in the database. When a room's status becomes `ended`, the trigger `count_game` adds the game to `private.room_scores` for every person who still has their seat, and `get_player_view()` puts `games` and `wins` on their row in `players`. `isWinner()` and the trigger must agree on who won; `randomGames.test.ts` compares them. The score is deleted with the room.

### Story of the evening

The same trigger keeps what happened in the game in `private.finished_games`: the winner, the players with their roles, the night actions and the votes, but no chat, and no votes if they were secret. `get_finished_games()` returns these records to the people in the room. `EveningStory` asks for them only when someone opens the page, so the regular view does not grow, and `tellEvening()` (`src/utils/evening.ts`) works out the titles and the score on the phone. It tells people apart by `session_id`, because a bot can take over a seat. The records are deleted with the room.

### Private notes

`usePlayerNotes` keeps a player's suspect and trust marks and their notebook in `localStorage` (`PW_NOTES`). They never reach the database. They belong to the ID of the game's `gameStarted` log, so a rematch in the same room starts with empty notes.

---

### Riddle of the day

`riddleOf()` in `src/utils/riddle.ts` makes the riddle from the date alone, so every phone has the same one without a request. It draws votes and sentences until exactly one person can be the wolf. Any change to it changes the riddles of all days, and phones with different versions of the app would disagree for a while; a test pins one day to make that visible. Only the tries of the last day are kept, in this browser. `/?riddle` opens the page, and nothing about it is measured.

## 2. Game Phase State Machine

A match progresses through 8 discrete phases coordinated by the room host and synchronized across all clients via Supabase Realtime:

![Game phases: lobby, role reveal, night, dawn, day and voting, repeating until someone wins, with a Hunter interrupt](./docs/diagrams/game-phase-state-machine.svg)

After every night, vote and Hunter's shot the database checks, in this order, whether the game is over:

1. The vote executed the Jester: the Jester wins alone.
2. Nobody is alive: a draw.
3. A Serial Killer or a White Wolf is alive: they win alone if they are at least half of the living, and nobody wins otherwise. While both roles are alive the game goes on, unless they are lovers and the last two: a draw.
4. No evil player is alive: the village wins.
5. In One Night mode (`settings.mode` is `one_night`), the vote decides instead of step 6. The village wins if an evil player has died, unless the pack killed them; otherwise the evil team wins after the vote. The game ends at dawn if only evil players are left.
6. Living evil players equal or outnumber everyone else, a living Jester or Survivor included: the evil team wins.

A dead Hunter shoots before steps 2 to 6 are checked.

A living Survivor shares the win in steps 4 to 6. `rooms.winner` names only the side; `isWinner()` and `winningSurvivors()` add the Survivor on the end screen.

---

## 3. Database Schema (`supabase/schema.sql`)

[`supabase/migrations/`](./supabase/migrations) holds the same schema as ordered changes. A test keeps the two equal.

1. `public.rooms`:
   - `id (UUID)`: Primary key.
   - `code (VARCHAR 8)`: Unique 4-character room code.
   - `host_session_id (TEXT)`: Supabase user ID of the room host.
   - `status (VARCHAR 32)`: `lobby`, `role_reveal`, `night`, `hunter_shot`, `dawn`, `day`, `voting`, or `ended`.
   - `round (INT)`: Current day/night cycle count.
   - `deck (JSONB)`: Role distribution array.
   - `settings (JSONB)`: `mode`, `revealRoleOnDeath`, `allowSelfProtect`, `anonymousVoting`, `speakingTurns`, `speakers` (who has yet to speak today, by ID), `villageEvents`, `dayEvent` (today's rule), `nightEvents`, `nightEvent` (tonight's rule), `calmFirstNight`, `runoffVote`, `runoff` (the IDs of the players in a second vote after a tie), `middleCards`, `lastWord`, `condemned` (the ID of the player who may say a last word; `status` stays `voting`), `trial`, `court` (how far a trial is: `stage` `accusing`, `defence` or `verdict`, with the IDs `accused`, `accusers` and `acquitted`; `status` stays `voting`), `botLevel`, `allowAi`, phase durations, and `pendingHunter`.
   - `phase_end_time (TIMESTAMPTZ)`, `is_timer_paused (BOOLEAN)`, `timer_remaining_ms (INT)`: The [phase timer](#phase-timers).
   - `winner (VARCHAR 32)`: `good`, `evil`, `jester`, `serial_killer`, `white_wolf`, `draw`, or `null`.
2. `public.players`:
   - `id (UUID)`, `room_id (UUID)`, `session_id (TEXT)`: Player and room IDs, and the player's Supabase user ID (`auth.uid()`).
   - `name (VARCHAR 50)`, `avatar (TEXT)`, `is_host (BOOLEAN)`, `is_ready (BOOLEAN)`, `is_alive (BOOLEAN)`, `is_revealed (BOOLEAN)`, `is_bot (BOOLEAN)`, `is_ai (BOOLEAN)`.
   - `role (VARCHAR 50)`: Assigned `RoleId` (`Werewolf`, `Villager`, `Seer`, `Doctor`, `Witch`, `Hunter`, `Sorceress`, `BlindMinion`, `KnowingMinion`, `DreamWolf`, `Jester`, `Bodyguard`, `Mayor`, `Survivor`, `ShadowWolf`, `Medium`, `Cupid`, `SerialKiller`, `Jailer`, `AlphaWolf`, `WhiteWolf`). `get_player_view()` shows a White Wolf to the rest of the pack as a `Werewolf` until the game ends.
   - `is_revealed`: Everyone may see the role. Set on death if the room shows roles, and when a Mayor comes forward.
   - `team (VARCHAR 20)`: `good`, `evil` or `neutral`.
   - `death_reason (TEXT)`: `night_kill`, `lynched`, `witch_poison`, `hunter_shot`, `heartbreak`, `serial_kill`, or `null`. `death_round (INT)` holds the round.
   - `witch_used_save (BOOLEAN)`, `witch_used_kill (BOOLEAN)`: One-time Witch potion flags.
   - `lover_id (UUID)`: Whom Cupid linked the player to. `get_player_view()` shows it only to the two lovers until the game ends. `private.break_hearts()` applies the shared fate after every death.
   - `turned_from (VARCHAR 50)`: The role before an Alpha Wolf turned the player, whose `role` is then `Werewolf`. `get_player_view()` shows it only to that player until the game ends.
   - `in_jail (BOOLEAN)`: Whether a Jailer holds the player in the current night, or held them in the last one. `start_night()` sets it from the `jail` rows in `night_actions`, which have the round of the day they were chosen on. Shown like `turned_from`.
3. `public.night_actions`:
   - Stores per-round night submissions (`werewolf_kill`, `seer_inspect`, `doctor_heal`, `witch_heal`, `witch_kill`, `sorceress_inspect`, `bodyguard_guard`, `cupid_link`, `serial_kill`, `alpha_turn`, `jail`, `white_kill`). The dead have rows too: `ghost_victim` for a guess at night and `ghost_suspect` for one by day. The rules never read them. Cupid has one row per lover. An `alpha_turn` that worked has the result `{"turned": true}`, which also uses up the ability.
4. `public.votes`:
   - Tracks daily execution ballots per round with unique constraint `(room_id, round, voter_id)`. `target_id = NULL` represents a skip/pass vote. `private.vote_weight()` says how much a ballot counts: two for a Mayor who has come forward, otherwise one. `src/utils/votes.ts` does the same for the tally on screen.
5. `public.game_logs`:
   - Stores narrative events and chat messages. `target_role` isolates Werewolf night chat (`'Werewolf'`) and Ghost chat (`'Ghost'`).
   - `event` says what happened as data, such as `{"key": "executed", "player": "Ada", "role": "Seer"}`. Each phone shows it in its own language; `message` holds the English text for clients that do not know the event.

---

## 4. Game Functions

Clients cannot write to the tables. Every change is a call to a `SECURITY DEFINER` function, which finds the caller with `auth.uid()`, locks the room row and runs in one transaction.

`callRpc()` sends a call again, up to two times, when it got lost on a weak connection. It does so only for functions marked `isRepeatable`, where running twice in a row does the same as running once. Such calls of one function go out one after the other, so that a repeated old choice cannot replace a newer one. A request that hung for more than 3 seconds is not repeated, because it could then reach the next night. Creating a room or sending a chat message is never repeated.

| Function | Who may call it |
| :--- | :--- |
| `create_room`, `join_room`, `offer_record`, `take_record`, `offer_tv`, `get_tv_room`, `report_error` | Any signed-in user |
| `schema_version`, `is_admin_password_required`, `cleanup_stale_rooms`, `cleanup_daily_game_logs` | Everyone, even without signing in |
| `get_player_view` | Room members and spectators |
| `leave_room`, `heartbeat` | Room members and spectators |
| `set_ready`, `send_chat_message` | Room members |
| `say_phrase` | Living players, by day |
| `update_deck`, `update_settings`, `set_room_password`, `add_bots` | The host, in the lobby |
| `kick_player` | The host. In the lobby it removes and [blocks](#removed-players) the player; later a bot takes the seat |
| `unblock_player` | The host |
| `start_game` | The host, in the lobby or as a rematch after a finished game |
| `advance_phase`, `resolve_night`, `resolve_voting`, `reset_to_lobby` | The host |
| `submit_night_action` | Living players whose role has that action, at night |
| `link_lovers` | A living Cupid, in the first night |
| `reveal_mayor` | A living Mayor, during the day |
| `jail_player` | A living Jailer, during the day or the vote |
| `guess_as_ghost` | The dead: at night whom the wolves will take, during the day or the vote whom they suspect |
| `submit_vote` | Living players, during voting |
| `say_last_word` | The condemned, once |
| `end_turn` | The speaker whose turn it is, or the host |
| `resolve_hunter_shot` | The dead Hunter; the host may only hold fire |
| `set_timer_paused`, `pair_tv` | The host |
| `expire_phase` | Room members, once the time of the phase is up |
| `claim_host` | Room members, once the host has sent no heartbeat for 25 seconds |

Shared helpers, the role list and heartbeats are in the `private` schema, which the API does not expose.

### Room passwords

The host can set a password that new players need. `private.room_passwords` stores it as a salted SHA-256 hash, because members can read their room's row in `rooms`. `get_player_view()` only says whether there is one (`room.has_password`). Players who are already in the room reconnect without it.

A user may try five times in 10 minutes. `join_room()` returns `{"error": ...}` for a wrong password instead of raising an exception, which would roll back the count.

### Removed players

When the host removes a person from the lobby, `private.room_blocks` keeps their user ID, and `join_room()` refuses them until the host calls `unblock_player()`. Only the host's `get_player_view()` lists them, by name and block ID (`blocked_players`). Leaving a room or being replaced by a bot during a game does not block anyone.

### Spectators

Whoever calls `join_room()` after the game has begun, and has no seat, gets a row in `private.spectators` instead of `players`. They can act in no other function, because those look for a player.

`get_player_view()` serves them too, with `spectating` set. Its `caller` is then a row of NULLs, so every condition on the caller is not true and hides what it guards. Keep to that form when you add a secret: write `caller.x = ...`, never a negated test that NULL would pass. `tests/supabase/roomRpc.test.ts` checks what a spectator gets.

A TV screen is a spectator too. It calls `join_room()` with `p_watch`, which gives it no seat in the lobby either, and the browser remembers in `PW_TV` which room to show as `TvScreen`. A player who calls it that way keeps their seat.

A TV without a room (`TvWaiting`, opened by `/?tv`) gets a code from `offer_tv()` and asks `get_tv_room()` every 3 seconds. The host enters the code or scans it (`/?tv=CODE`), and `pair_tv()` makes the TV a spectator of the room, so that `join_room()` then lets it in without the password. A code lasts 15 minutes in `private.tv_codes`. `pair_tv()` refuses the browser of a player in that room, whose own page would show their role to everyone.

The Realtime channel is for players only, so spectators follow the game with the 3-second poll. In the lobby they call `join_room()` again to take a seat, without the password. Every view lists the spectators who reported in within the last 25 seconds, and `kick_player` removes and blocks one by ID.

### Phase timers

The night, day, vote and Hunter's shot can have a time limit, taken from the room settings (`nightDuration`, `dayDuration`, `votingDuration`; the shot uses the last one, and 0 means no limit). A trigger on `rooms` sets `phase_end_time` whenever the status changes.

Each phone counts down to that time, corrected by `server_time` from `get_player_view()`. At zero the host's phone calls `expire_phase()`, and the others do so two seconds later if the phase is still open. The database checks the deadline and ends the phase without waiting for anyone: whoever has not acted passes, and only the votes already cast count.

### Bots

A bot is a row in `players` with `is_bot` set and a `session_id` that nobody can sign in with. There is no bot process: `private.play_bots()` runs inside the calls of the people in the room.

- At night the bots act as soon as the night starts, through the same `private.take_night_action()` as people. If a person hunts with the pack, the bots leave the choice of prey to them. A bot Witch acts when the night ends. A bot Mayor comes forward on the second day, or on the only day of a One Night game.
- Bots vote once every living person has voted, or when the time is up. Those that know an enemy vote first, and the others lean towards whoever already has votes, unless voting is anonymous.
- When the day begins, `private.bots_talk()` lets up to three bots speak in the town chat. A line is a `game_logs` row of type `chat` with an `event`, so every player reads it in their own language. A bot leans towards voting for the player it accused. A Seer who found an enemy says so, and evil bots above the easy level sometimes claim the same.
- `private.suspicion()` scores a player from the votes of earlier rounds and the roles that everyone knows, so votes are kept until the next game. Bots use it unless `settings.botLevel` is `easy` or voting is anonymous.
- `private.claims_about()` adds what a bot makes of the town chat: of quick phrases that people say, and with `settings.botLevel` `hard` also of what other bots claim. Free text is not read. Only the last word of a speaker about a player counts.
- `private.bot_knows()` is the only place where a bot looks at other players' roles. `tests/supabase/bots.test.ts` checks that it returns nothing the bot's own `get_player_view()` would hide. Keep to that when you make bots smarter.
- When a person leaves a running game or the host replaces them, `private.hand_to_bot()` turns their row into a bot. The seat keeps its name, role, votes and night actions, so the deck stays complete. Until the room returns to the lobby, the person can only watch.
- A bot never becomes host, and the room is deleted when the last person leaves.

### Practice game

The practice game is an ordinary room: `startPractice` in `useRoomActions` creates it with `settings.tutorial`, adds five bots and starts it. `tutorialStep()` in `src/config/tutorial.ts` picks the tip from the player's own view, and `TutorialTip` shows it. It covers only the roles in `PRACTICE_DECK`, so add texts when you add a role there.

### Player without a browser

`npm run player` (`scripts/player/`, on top of `packages/sdk/`) joins a room like a phone does: it signs in, calls the same services in `src/services/`, reads `get_player_view()` every 3 seconds and sends a heartbeat every 10. So it knows no more than any other player, and the database checks each of its moves. Text that others wrote is always quoted and on one line, so that a message cannot pass for a part of the game.

`scripts/mcp.mjs` gives this player to an AI as an MCP server on one's own computer. News waits in a list until the AI calls `wait`, which returns within 45 seconds, because some clients end a call after a minute. The heartbeat runs between the calls, so an AI that thinks does not count as away.

### AI players

A program that plays for an AI says so with `p_is_ai` when it calls `join_room()` or `create_room()`, which sets `players.is_ai`. `join_room()` refuses it unless the host has turned on `settings.allowAi`, and lets in at most four per room. `get_player_view()` shows the mark to everyone.

If an AI is away during a game, `private.replace_silent_ai()` gives its seat to a bot, as `kick_player` does for people. The lobby and a finished game are left alone.

### Developer packages

`packages/` holds three npm workspaces. `@pocket-werewolf/sdk` is the player without a browser as a library, with its own sign-in for each client. `@pocket-werewolf/mcp` and `@pocket-werewolf/cli` are built on it, and only the CLI contains the built game and PGlite. The calls to the database come from `src/services/playerActions.ts`, which the app and the SDK share, so a rule never exists twice. The packages have versions of their own. See the [development guide](./docs/DEVELOPMENT.md#developer-packages-sdk-cli-mcp-and-arena).

### Who is away

Every browser calls `heartbeat()` every 10 seconds. `private.is_away()` is true for a person who has been silent for 25 seconds. `get_player_view()` returns it as `is_away` for each player, and `claim_host()` uses the same rule.

### Reading a game

`get_player_view(room)` returns the room as one player may see it. Clients cannot read `night_actions`, `votes` or `game_logs` directly, and can read only their own row in `players`.

| Data | Who sees it |
| :--- | :--- |
| A player's role | That player; everyone once it is revealed at death or the game has ended |
| The roles of the Werewolves and Shadow Wolves | Also the wolves who can hunt, and the Knowing Minion, who sees the Dream Wolf too |
| Night actions and their results | The player who acted; everyone once the game has ended |
| The pack's target | A living Witch with her save potion left |
| How many night actions are in | The host |
| Votes | Everyone, or only the voter if the room votes anonymously. The number of votes cast is always visible |
| Werewolf chat, Ghost chat | Wolves who can hunt; dead players and the Medium |

Realtime publishes only `rooms`. Each function that changes a game also updates the room row, and that event makes every client fetch its view again. The channel `room_realtime:<room-id>` is private: policies on `realtime.messages` let only the room's members join it.
