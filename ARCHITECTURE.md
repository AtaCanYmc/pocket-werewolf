# Architecture Overview

Pocket Werewolf is a serverless real-time web application built with React 19, Vite 8, Tailwind CSS 3, and TypeScript 6 (`strict: true`). All persistence, room state synchronization, and presence tracking run on Supabase (PostgreSQL and Realtime).

---

## 1. Frontend & State Architecture

`src/main.tsx` nests four providers: `ThemeProvider` -> `LanguageProvider` -> `ToastProvider` -> `GameProvider`. `src/App.tsx` renders the active view solely from `room.status`.

`GameContext` composes three hooks:

- `useRealtimeRoom`: Subscribes to `postgres_changes` on `rooms`, `players`, `night_actions`, `votes`, and `game_logs`, tracks Supabase Presence, and runs a 3-second polling fallback.
- `useRoomActions`: Handles room creation, joining, leaving, host transfer on leave, lobby ready toggles, player kicking, deck updates, and room settings updates.
- `usePhaseActions`: Handles host-guarded phase transitions (`startGame`, `advanceToNight`, `resolveNight`, `advanceToDay`, `advanceToVoting`, `resolveVoting`, `resetToLobby`), night actions, voting, `submitHunterShot`, and scoped chat (`sendChatMessage`).

Game rules live in `src/services/` (`gameEngine.ts` is the barrel re-export):

- `roomService.ts`: Room creation and joining through the `create_room` and `join_room` RPCs, Fisher-Yates `shuffleDeck`, role assignment, and stale room cleanup.
- `nightService.ts`: Night action submission, `isDreamWolfAwake`, `checkNightActionsStatus`, `calculateNightCasualties`, Witch one-time potion persistence (`witch_used_save`, `witch_used_kill`), and `resolveNightPhase`.
- `voteService.ts`: Vote submission/retraction, `calculateVoteTally`, and `resolveVotingPhase`.
- `hunterService.ts`: `findDyingHunter` and `resolveHunterShot` for the `hunter_shot` interrupt phase.
- `winCondition.ts`: Pure `checkWinCondition` evaluation (`good`, `evil`, `draw`, or `null`).
- `chatService.ts`: Town, Ghost (`target_role: 'Ghost'`), and Werewolf (`target_role: 'Werewolf'`) chat persistence.
- `adminService.ts`: Checks whether creating a room needs the admin password. The `create_room` RPC verifies it.

---

## 2. Game Phase State Machine

A match progresses through 8 discrete phases coordinated by the room host and synchronized across all clients via Supabase Realtime:

![Game phases: lobby, role reveal, night, dawn, day and voting, repeating until a side wins, with a Hunter interrupt](./docs/diagrams/game-phase-state-machine.svg)

---

## 3. Database Schema (`supabase/schema.sql`)

1. `public.rooms`:
   - `id (UUID)`: Primary key.
   - `code (VARCHAR 8)`: Unique 4-character room code.
   - `host_session_id (TEXT)`: Supabase user ID of the room host.
   - `status (VARCHAR 32)`: `lobby`, `role_reveal`, `night`, `hunter_shot`, `dawn`, `day`, `voting`, or `ended`.
   - `round (INT)`: Current day/night cycle count.
   - `deck (JSONB)`: Role distribution array.
   - `settings (JSONB)`: `revealRoleOnDeath`, `allowSelfProtect`, `anonymousVoting`, phase durations, and `pendingHunter`.
   - `winner (VARCHAR 32)`: `good`, `evil`, `draw`, or `null`.
2. `public.players`:
   - `id (UUID)`, `room_id (UUID)`, `session_id (TEXT)`: Player and room IDs, and the player's Supabase user ID (`auth.uid()`).
   - `name (VARCHAR 50)`, `avatar (TEXT)`, `is_host (BOOLEAN)`, `is_ready (BOOLEAN)`, `is_alive (BOOLEAN)`, `is_revealed (BOOLEAN)`.
   - `role (VARCHAR 50)`: Assigned `RoleId` (`Werewolf`, `Villager`, `Seer`, `Doctor`, `Witch`, `Hunter`, `Sorceress`, `BlindMinion`, `KnowingMinion`, `DreamWolf`).
   - `team (VARCHAR 20)`: `good` or `evil`.
   - `death_reason (TEXT)`: `night_kill`, `lynched`, `witch_poison`, `hunter_shot`, or `null`.
   - `witch_used_save (BOOLEAN)`, `witch_used_kill (BOOLEAN)`: One-time Witch potion flags.
3. `public.night_actions`:
   - Stores per-round night submissions (`werewolf_kill`, `seer_inspect`, `doctor_heal`, `witch_heal`, `witch_kill`, `sorceress_inspect`).
4. `public.votes`:
   - Tracks daily execution ballots per round with unique constraint `(room_id, round, voter_id)`. `target_id = NULL` represents a skip/pass vote.
5. `public.game_logs`:
   - Stores narrative events and chat messages. `target_role` isolates Werewolf night chat (`'Werewolf'`) and Ghost chat (`'Ghost'`).
