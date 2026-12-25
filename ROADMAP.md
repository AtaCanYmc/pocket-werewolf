# Pocket Werewolf Roadmap

Completed milestones and planned releases for Pocket Werewolf. The current release is in [package.json](./package.json). Work from later milestones that shipped early is marked below.

## Strategic Direction

Development follows a three-stage sequence:

1. **Reliable Game (`v2.9.0` to `v3.1.0`)**: Enforce real secret-data isolation, server-authoritative game rules on Supabase RPCs, transactional integrity, reliable reconnects, and multiplayer E2E test coverage.
2. **Rich Game (`v3.2.0` to `v3.4.0`)**: Expand factions, roles, game modes, balance simulation, rule-based AI bots, persistent match history, replays, and social discovery.
3. **Extensible Platform (`v4.0.0`)**: Open custom role and rule authoring, LAN party experiences, voice channels, and tournament organization.

## Milestone Overview

Approximate effort ranges assume a single developer and depend on test depth and scope changes.

| Version | Milestone | Priority | Target Scope | Est. Effort |
| :--- | :--- | :--- | :--- | :--- |
| `v2.8.0` | Foundation | Shipped | 8-phase loop, 10 roles, Presence host migration, quick Supabase setup | Completed |
| `v2.9.0` | Security and Integrity | Shipped | Anonymous Auth, deny-by-default RLS, secret isolation, atomic RPCs, migrations | Completed |
| `v2.10.0` to `v2.16.0` | Bots, the Jester and One Night | Shipped | Easy and normal bots, balanced decks, first independent role, One Night mode, bots that take over from missing players, room passwords, practice game | Completed |
| `v2.17.0` | More Roles and Smarter Bots | Shipped | Bodyguard, Mayor, Survivor, Shadow Wolf, Medium, village events, hard bots that talk, deck balance, spectators, narrator, result card, player record, accessibility, browser tests | Completed |
| `v2.18.0` | Woodcut Design | Shipped | Every page, role picture and dialog redesigned as a woodcut, Cupid, Serial Killer, an end to games that tied forever, large text | Completed |
| `v2.19.0` | Evenings Together | Shipped | TV screen, night events, Alpha Wolf, match replay, a score for the room, lost votes and night actions sent again | Completed |
| `v3.0.0` | Game Engine V2 | P1 | Modular Role Registry, deterministic core, Realtime optimization | 2 to 4 weeks |
| `v3.1.0` | Multiplayer Reliability and Testing | P1 | Reconnect hardening, phase timers, AFK, E2E and DevOps | 1 to 3 weeks |
| `v3.2.0` | Gameplay Expansion | P1 | More roles, Balance Simulator | 2 to 4 weeks |
| `v3.3.0` | Solo Experience and AI | P2 | Smarter bots, AI Narrator | 2 to 4 weeks |
| `v3.4.0` | Social and Progression | P2 | Persistent matches, post-game analysis, replays, profiles, public lobby, Quick Match | 3 to 5 weeks |
| `v4.0.0` | Pocket Werewolf Platform | P3 | Role Workshop, Community Decks, LAN play, WebRTC voice chat, tournaments | 4 to 8 weeks |

The presentation has a track of its own, the [Premium Experience Roadmap](docs/design/PREMIUM_EXPERIENCE_ROADMAP.md).

## Completed (v2.8.0)

- [x] Core 8-phase game loop (`lobby`, `role_reveal`, `night`, `hunter_shot`, `dawn`, `day`, `voting`, `ended`)
- [x] Supabase Realtime synchronization with 3-second polling fallback and Presence tracking
- [x] 10 playable roles (`Werewolf`, `Villager`, `Seer`, `Doctor`, `Witch`, `Hunter`, `Sorceress`, `BlindMinion`, `KnowingMinion`, `DreamWolf`)
- [x] Hunter last-breath shot (`hunter_shot`) on night death or lynch with host AFK skip fallback
- [x] Lobby room settings (`revealRoleOnDeath`, `allowSelfProtect`, `anonymousVoting`) wired to engine and UI
- [x] Host-authoritative phase transition guards (`advanceToNight`, `advanceToDay`, `advanceToVoting`) and client-side Presence host migration on disconnect
- [x] Ghost chat (`target_role: 'Ghost'`) and private Werewolf night chat (`target_role: 'Werewolf'`) client filtering
- [x] Witch one-time potion persistence (`witch_used_save`, `witch_used_kill`), DreamWolf awakening, and KnowingMinion wolf list reveal
- [x] QR code room join, PWA offline shell, procedural Web Audio synthesis, and haptic feedback
- [x] Editorial landing page, 1-click Supabase quick setup with connection latency test, schema detection, and shareable setup links
- [x] 4-locale i18n (`en`, `tr`, `fr`, `de`) for UI, roles, and modals
- [x] Architecture and state machine diagrams ([docs/diagrams/](./docs/diagrams/))
- [x] Service unit tests (`vitest`) and automated CI/CD with `release-please`

## Milestone 1: v2.9.0 Security and Integrity (P0)

Move authorization and secret data from the client to Supabase PostgreSQL, without adding a separate game server. Game rules and reads now run in [supabase/schema.sql](./supabase/schema.sql).

### Data Isolation Model

Clients read a game only through `get_player_view()`. [ARCHITECTURE.md](./ARCHITECTURE.md#reading-a-game) lists who sees what.

| Table | Contents | Who sees it |
| :--- | :--- | :--- |
| `rooms` | Public match state, phase, settings | Room members |
| `players` | Display name, avatar, ready state, alive status | Room members |
| `players` (secret columns) | Secret role, faction, remaining abilities | Owning player, plus the roles that may know |
| `night_actions` | Secret night targets and action results | The player who acted; everyone once the game is over |
| `votes` | Ballot selections | Set by the room's anonymous voting option |
| `game_logs` | Public events, Werewolf and Ghost chat | Room members; private channels only for their faction or the dead |

### PostgreSQL RPCs

All of these identify the caller with `auth.uid()`. The ones that change a game also check membership, phase, alive status and role where they apply:

- `create_room()`, `join_room()`, `leave_room()`, `heartbeat()`, `claim_host()`
- `set_ready()`, `update_deck()`, `update_settings()`, `set_room_password()`, `kick_player()`, `unblock_player()`, `add_bots()`
- `start_game()`, `advance_phase()`, `resolve_night()`, `resolve_voting()`, `resolve_hunter_shot()`, `reset_to_lobby()`, `expire_phase()`, `set_timer_paused()`
- `submit_night_action()`, `submit_vote()`, `send_chat_message()`, `get_player_view()`

### Concurrency and Consistency Safeguards

- [x] Single transactions for room creation, role assignment, and host migration
- [x] Row-level locks and phase checks, so a repeated or late click cannot start a game or advance a phase twice
- [x] Unique room code retry on collision
- [x] Show an error when a vote, night action or chat message is refused

### First Sprint Checklist (v2.9.0 Security Hardening)

- [x] `SEC-001`: Enable Supabase Anonymous Authentication (`auth.uid()` identity preserving zero-signup join flow)
- [x] `SEC-002`: Remove permissive public `USING (true)` RLS policies and enforce deny-by-default rules
- [x] `SEC-003`: Isolate secret role fields from other players (done by closing the tables and filtering reads in `get_player_view()`, so no separate `player_secrets` table is needed)
- [x] `SEC-004`: Enforce private Realtime channel authorization
- [x] `SEC-005`: Implement atomic `create_room` RPC
- [x] `SEC-006`: Implement atomic `join_room` RPC
- [x] `SEC-007`: Move role shuffling and assignment to server-side cryptographic randomness
- [x] `SEC-008`: Enforce server-side authorization and phase/alive checks for night actions
- [x] `SEC-009`: Enforce server-side authorization and duplicate/dead-voter checks for voting
- [x] `SEC-010`: Enforce backend host authorization for phase control and room management
- [x] `SEC-011`: Limit how often one user may create rooms (10 in 10 minutes), act (60 in 10 seconds) and chat (10 in 10 seconds)
- [x] `SEC-012`: Move admin password verification from client code to the `create_room` RPC (room passwords arrive with private rooms in v3.1.0)
- [x] `SEC-013`: Introduce versioned SQL database migrations (`supabase/migrations/`), kept equal to `supabase/schema.sql` by a test
- [x] `SEC-014`: Run security tests against a real Supabase stack in CI, including private Realtime channels and concurrent calls
- [x] `SEC-015`: Add a version badge and measured latency to [README.md](./README.md)

## Milestone 2: v3.0.0 Game Engine V2

Decouple game rules from UI components and monolithic role conditionals so new roles and modes can be added without modifying core resolution logic.

### Modular and Deterministic Engine

- [x] **Server-Authoritative Engine**: Execute phase resolution, win evaluation, and state transitions inside backend RPCs (done early, in v2.9.0)
- [ ] **Modular Role Engine**: Introduce `GameStateMachine`, `ActionResolver`, `EventDispatcher`, `WinConditionEvaluator`, and `RoleRegistry` with a shared `RoleDefinition` contract (`id`, `team`, `priority`, `abilities`, `winCondition`, lifecycle hooks)
- [ ] **Deterministic Core**: Ensure identical initial state and action logs produce identical outcomes for seeded tests, bug reproduction, replays, and balance simulations (using cryptographic randomness in production and seeded PRNG in tests)

### Realtime Performance

- [x] **Single-RPC Snapshot**: Replace five-table full refreshes in `useRealtimeRoom.ts` with one authorized `get_player_view()` snapshot (done early, in v2.9.0)
- [ ] **Incremental Sync**: Sync delta events with event deduplication and chat pagination
- [x] **Updates Between Games**: A new version is installed on the home screen, in the lobby or after the game, never in the middle of one (done early, in v2.17.0)
- [x] **Adaptive Connection Handling**: Exponential backoff on disconnect and lower-frequency polling for background tabs (done early, in v2.17.0)

### Frontend Architecture and Code Quality

- [ ] **Component Decomposition**: Replace role conditionals in `NightPhase.tsx` with a role-specific component registry; split `LobbyView.tsx` (`PlayerList`, `DeckBuilder`, `RoomControls`) and `SettingsModal.tsx` by category
- [ ] **State and Validation**: Measure and adopt selector-based subscriptions for `GameContext`, generate typed Supabase database models, add runtime schema validation (Zod), and standardize typed domain errors

## Milestone 3: v3.1.0 Multiplayer Reliability, Testing, and DevOps

Harden live session stability, automate phase progression, and expand testing beyond service unit tests.

### Multiplayer Features

- [x] **Reliable Auto-Reconnect (P0)**: Return to the same room after a reload, give up on requests that hang, and say when the connection is lost (done early, in v2.9.0; not yet tested on real phones)
- [x] **Atomic Host Migration (P0)**: Hand over through the `claim_host()` RPC, once the host has been silent for 25 seconds (done early, in v2.9.0)
- [x] **Phase Timers and Auto-Advance (P1)**: One countdown for the whole room, host pause, four pace presets, and phases that end by themselves (done early, in v2.9.0)
- [x] **AFK Player Management (P1)**: Everyone sees who is not connected, and the host can put a bot in their seat. A bot also takes over from anyone who leaves a running game (done early, in v2.14.0; not yet tested on real phones)
- [x] **Room Passwords (P1)**: The host can set a password that the database checks for new players (done early, in v2.15.0)
- [x] **Room Moderation (P1)**: A player the host removes from the lobby cannot come back until the host allows it (done early, in v2.17.0)
- [x] **Rematch and Match Summary (P1)**: Deal the same deck again from the end screen, and show what everyone did each night (done early, in v2.9.0) and who voted for whom (in v2.17.0)
- [x] **Spectator Mode (P1)**: Whoever joins after the game has begun watches it, sees only what the whole village knows, and can take a seat in the next lobby (done early, in v2.17.0)
- [x] **Localized System Logs (P1)**: Game events are stored as data and shown in each player's language, and so are database errors (done early, in v2.9.0)

### Testing Pyramid and Production Readiness

- [x] **Concurrency Tests**: Cover concurrent phase advances, joins, votes and host claims with several database connections (done early, in v2.9.0)
- [x] **Random Game Tests**: `tests/supabase/randomGames.test.ts` plays whole games with random moves, allowed or not, and checks the rules and the secrets after every move (done early, in v2.17.0)
- [x] **Two-Browser Test**: CI plays a whole One Night game in two mobile browsers on a real Supabase, with an invitation link, a reload at night and the chat (done early, in v2.17.0)
- [x] **Lost Connections**: Two-browser tests for a phone that goes offline and for a host whose phone is gone. Host takeover no longer needs Realtime (done early, in v2.17.0)
- [x] **App Update Test**: A browser test that a new version waits for the end of a running game (done early, in v2.17.0)
- [x] **Accessibility Checks**: `axe-core` checks the main screens and every dialog in the tests (done early, in v2.17.0), and eight pages with their colors in a real browser (in v2.18.0)
- [x] **Page Pictures and Large Text**: CI compares eight pages in three sizes with stored pictures, and opens every page and eight dialogs with text at 200% (done early, in v2.18.0)
- [ ] **Load Checks**: Run `k6` concurrency benchmarks
- [ ] **DevOps Hardening**: Separate development, staging, and production Supabase projects; add automated migration checks, dependency and secret scanning, error tracking, Realtime connection metrics, and backup/restore procedures

## Milestone 4: v3.2.0 Gameplay Expansion

Expand strategic depth once the modular Role Engine and security boundaries are in place.

### Faction Model and New Roles

- [x] **Extended Team Model**: Expand `good` / `evil` team typing to support Independent (Neutral) win conditions (done early, in v2.12.0)
- [x] **Bodyguard and Mayor**: The Bodyguard dies in place of the player they guard, and the Mayor can come forward for a double vote (done early, in v2.17.0)
- [x] **Medium**: Reads the chat of the dead without being able to answer (done early, in v2.17.0)
- [x] **Cupid**: Links two players in the first night, who then live and die together (done early, in v2.18.0)
- [x] **Jailer**: Locks up one player each night, who can neither act nor be killed (done early, after v2.19.0)
- [x] **Alpha Wolf**: Hunts with the pack and can turn one victim into a Werewolf (done early, in v2.19.0)
- [x] **White Wolf**: Hunts with the pack, kills other wolves every second night, and wins only alone (done early, after v2.19.0)
- [x] **Shadow Wolf**: Hunts with the pack and looks harmless to a Seer (done early, in v2.17.0)
- [x] **Jester**: Independent role that wins alone when lynched during day voting (done early, in v2.12.0)
- [x] **Survivor**: Independent role that shares the win if alive when either side wins (done early, in v2.17.0)
- [x] **Serial Killer**: Independent role that kills every night and wins alone as one of the last two (done early, in v2.18.0)

### New Game Modes and Balance Tooling

- [x] **One Night Mode**: Single night and single vote for 5 to 10 minute sessions (done early, after v2.12.0)
- [x] **Surprise Deck**: One tap builds a random, balanced deck for the people in the room (done early, in v2.17.0)
- [x] **Saved Decks**: The host names a deck and uses it again in the next room; kept in the browser (done early, in v2.17.0)
- [x] **Village Events**: An option that changes the vote with a new rule every day (done early, in v2.17.0)
- [x] **Night Events**: An option that changes how the nights end, next to the village events of the day (done early, in v2.19.0)
- [x] **Local Party Mode**: People without a phone play on someone else’s, which they pass around. A page between two people keeps their roles apart (done early, after v2.19.0)
- [x] **Custom Times**: The host sets the length of the night, the day and the vote (done early, in v2.17.0)
- [ ] **Custom Sandbox**: Configurable win conditions and voting rules
- [x] **Lobby Deck Analyzer**: The lobby says whether a deck favors one side, in both modes. `scripts/simulate-decks.mjs` measures it with tens of thousands of bot games and reports games that never end (done early, in v2.17.0)
- [ ] **Role Balance Simulator**: Role survival rates, first-night elimination rates and average round counts from the same simulation

## Milestone 5: v3.3.0 Solo Experience and AI

Enable solo play and fill under-populated lobbies without requiring paid LLM APIs in the initial release.

- [x] **Easy Bots**: Fill empty seats from the lobby with bots that act at night, vote and follow the lead of others (done early, in v2.10.0)
- [x] **Normal Bots**: Suspect players from the vote history and the roles that deaths reveal (done early, in v2.11.0)
- [x] **Talking Bots**: Bots name suspects, claim to be the Seer and bluff in the town chat, in each player's language (done early, in v2.17.0)
- [x] **Hard Bots**: A level that acts on Seer claims in the chat: the village follows and protects, the pack hunts (done early, in v2.17.0)
- [ ] **Smarter Bots**: Role deduction from what people write, and alliances
- [x] **Fair Information Boundary**: Bots know only what their own player view shows, checked by a test (done early, in v2.10.0)
- [x] **Tutorial and Practice Mode**: One tap opens a game with five bots, no time limits and a tip for every step (done early, in v2.16.0)
- [x] **Narrator**: Reads the public events of the game aloud with the phone's own voice, in all four languages (done early, in v2.17.0)
- [x] **Phase in the Tab Title**: Players who talk in another browser tab see when the vote begins (done early, in v2.17.0)
- [ ] **AI Narrator**: Generated stories and voices that adapt to what happens in the game
- [ ] **Optional AI Personality Layer**: Opt-in LLM-backed bot dialogue layered on top of the rule-based engine

## Milestone 6: v3.4.0 Social and Progression

Decouple permanent match records from ephemeral rooms and add retention features after security hardening is complete.

- [ ] **Match Persistence**: Separate `matches` records from `rooms` so `resetToLobby()` preserves historical game data
- [x] **Result Card**: A picture with the winner, all roles and the best moment of the game, to share or save (done early, in v2.17.0)
- [x] **Post-Game Awards**: Titles such as Sharp eye and Perfect mask for the players who stood out, next to the timeline of nights and votes (done early, in v2.17.0)
- [x] **Match Replay**: Goes through a finished game step by step, with all roles and secret actions (done early, in v2.19.0)
- [x] **Score of the Room**: Who won how often over all games in a room, from the second game on, in the lobby, on the end page and on the TV (done early, in v2.19.0)
- [x] **Personal Statistics and Badges**: Games, wins, streaks, roles played and ten badges, kept on the device (done early, in v2.17.0)
- [ ] **Player Profiles and Progression**: Statistics that follow a player across devices, role mastery, profile levels, and seasonal stats
- [ ] **Discovery and Social**: Public room browser, Quick Match, friend lists, and push notifications

## Milestone 7: v4.0.0 Pocket Werewolf Platform

Evolve Pocket Werewolf from a standalone Werewolf PWA into a community-extensible social deduction platform.

- [ ] **Role Workshop and Custom Rules Engine**: Visual authoring for custom roles, win conditions, and rule modifiers without writing code
- [x] **Shared Decks**: A link carries a deck and its name, and opens a room with it (done early, after v2.19.0)
- [ ] **Scenario Editor and Community Decks**: Preset story scenarios and a gallery of decks from the community
- [x] **TV Screen**: A TV or tablet shows the lobby with a QR code, then the phase, the clock, the players and the votes, while secrets stay on the phones (done early, in v2.19.0)
- [ ] **LAN Party Mode**: Offline play on a local network
- [x] **Player Deduction Tools**: Private suspect and trust marks and a notebook, kept in the player's browser (done early, in v2.17.0)
- [ ] **WebRTC Voice Chat**: Phase-aware voice channels (public day room, private team night channels, separate ghost channel) with push-to-talk and mute controls
- [ ] **Competitive Ecosystem**: Multi-match Tournament Manager for friend groups and ranked matchmaking

## Non-Goals (Current Phase)

These items are explicitly deferred until prerequisite milestones are complete:

- Migrating to Kubernetes or a microservices architecture
- Replacing Supabase with a custom standalone game backend
- Adding dozens of new roles before the modular Role Engine exists
- Building ranked matchmaking before an active player base exists
- Depending on paid LLM APIs for bots
- Rewriting into native mobile apps before validating the PWA experience
- Opening public matchmaking before `v2.9.0` security hardening is shipped
