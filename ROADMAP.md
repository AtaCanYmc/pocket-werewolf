# Roadmap

This document outlines completed milestones and active technical goals for Pocket Werewolf. Milestones track stable releases managed through Conventional Commits and automated Release Please workflows.

## Current Release: v2.6.x

- [x] Modernize web platform compliance: standard CSS scrollbar styling (`scrollbar-color`, `scrollbar-width`) and root `<meta name="color-scheme">` state synchronization.
- [x] Update frontend toolchain: Vite 8, React 19, Vitest 5, and Tailwind CSS 3.
- [x] Add PWA installation guide modal with platform-specific instructions for iOS Safari and Android Chrome.
- [x] Implement procedural Web Audio synthesizer eliminating external audio asset requests.
- [x] Add localized search terms and 4-language i18n support (English, Turkish, French, German).

## v2.7.0: Gameplay & Moderation Refinements

- [ ] Add reconnect persistence token handling for momentary WebSocket drops during mobile network switches.
- [ ] Add configurable turn timers for individual night roles (customizable per room by host).
- [ ] Support custom role deck presets exported and imported via base64 JSON payload.
- [ ] Add room spectator mode for players eliminated in early rounds.

## v2.8.0: Game Pace & Solo Play

- [ ] Let the host configure countdowns for night actions, day discussion, and voting.
- [ ] Add balanced 12-player role presets and room rules such as first-night Doctor protection and anonymous voting.
- [ ] Add a bot-filled sandbox so visitors can try the game without inviting other players, using the TEST room flow as a starting point.
- [x] Localize role names and descriptions in the role guide and cards for English, Turkish, French, and German.

## v2.9.0: Role Privacy & Self-Hosting

- [ ] Add Supabase Anonymous Auth and use `auth.uid()` with restricted queries or RPCs so players only receive their own role and private night information.
- [ ] Enforce host authorization for every phase transition at the database boundary, including the current `advanceTo*` actions.
- [ ] Introduce an idempotent Supabase migration workflow for schema changes and self-hosted upgrades.

## v3.0.0: Roles, Match History & Notifications

- [ ] Add roles such as Bodyguard, Cupid, and Tanner, with rules, assets, and service tests; include an optional Speed Mode.
- [ ] Show a round-by-round match timeline of targets and votes after the game ends, with a shareable results card.
- [ ] Notify players when a night or voting action needs their attention, using Web Notifications and the existing procedural audio utility.
