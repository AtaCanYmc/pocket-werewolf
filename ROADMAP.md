# Pocket Werewolf Roadmap

Completed milestones and upcoming work grouped by release scope.

## Completed (v2.7.0+)

- [x] Core 8-phase game loop (`lobby`, `role_reveal`, `night`, `hunter_shot`, `dawn`, `day`, `voting`, `ended`)
- [x] Supabase Realtime synchronization with 3-second polling fallback and Presence tracking
- [x] 10 playable roles (`Werewolf`, `Villager`, `Seer`, `Doctor`, `Witch`, `Hunter`, `Sorceress`, `BlindMinion`, `KnowingMinion`, `DreamWolf`)
- [x] Hunter last-breath shot (`hunter_shot`) on night death or lynch with host AFK skip fallback
- [x] Lobby Room Settings (`revealRoleOnDeath`, `allowSelfProtect`, `anonymousVoting`) wired to engine and UI
- [x] Host-authoritative phase transition guards (`advanceToNight`, `advanceToDay`, `advanceToVoting`)
- [x] Ghost chat isolation (`target_role: 'Ghost'`) and private Werewolf night chat (`target_role: 'Werewolf'`)
- [x] Witch one-time potion persistence (`witch_used_save`, `witch_used_kill`)
- [x] DreamWolf awakening when a regular Werewolf dies, and KnowingMinion wolf list reveal
- [x] 4-locale i18n (`en`, `tr`, `fr`, `de`) for UI, roles, and modals
- [x] Editorial SVG architecture and state machine diagrams (`docs/diagrams/`)

## Upcoming

- [ ] **Phase Timers**: Active countdown UI and auto-advance/warning hooks using `phase_end_time` and configured durations
- [ ] **Localized System Logs**: Translate `game_logs` narrative entries on the client or via structured log keys
- [ ] **Automatic Host Migration**: Transfer host automatically via Supabase Presence when the host disconnects unexpectedly
- [ ] **UI & Integration Tests**: Add component and phase-transition tests alongside existing service unit tests
