# Playtest Scenario Library

Scenarios are aligned with Pocket Werewolf's shipped features (`v2.21.0+`). Each scenario specifies the minimum context count and what to verify.

## Onboarding & Entry
1. **First impression** (1 context): Cold load of landing page. Evaluate value proposition, carved cover / Woodcut Almanac identity, primary CTA clarity, and language default within 5 seconds.
2. **First-time onboarding** (1 context): Enter name, notice privacy notice, create room, reach lobby without external help. Target: <30 seconds.
3. **Room creation** (1 context): Create room, inspect default auto-deck, scenarios, house rules, and room password controls.
4. **Invite and QR joining** (2 contexts): Host opens Share/QR modal; Guest opens invite URL in a fresh context and joins lobby directly.

## Core Gameplay
5. **Role comprehension** (1 context): Receive dealt role on Role Reveal; read card and optional Role Guide; verify whether action and win condition are clear.
6. **Classic game** (1 context + bots, or 6 contexts): Full multi-round Classic game from Lobby to Game Over.
7. **One Night game** (1 context + bots): Switch mode to One Night, play single night + single vote resolution (including 3 middle cards house rule).
8. **Night actions** (1+ contexts): Verify night action selection, confirmation, waiting state, and zero secret leakage.
9. **Day discussion** (1+ contexts): Verify dawn summary, town chat, quick phrases, player notes, and previous-round vote history (`Votes So Far`).
10. **Trial and defense** (1 context + bots, house rule enabled): Enable `The Trial` house rule; verify accusation, seconding, 30s defense speech, and yes/no village vote.
11. **Speaking turns** (1 context + bots, house rule enabled): Enable `A Turn for Everyone` house rule; verify visible speaker turn and timer clarity.
12. **Voting** (1+ contexts): Cast vote, change/confirm vote, observe runoff/tie behavior and execution reveal.
13. **Last words** (1+ contexts, house rule enabled): Enable `Last Word` house rule; verify condemned player's final statement flow.
14. **Ghost experience** (1+ contexts): After player dies, verify dead-player night victim guess and daytime suspect naming, and best-ghost award at Game Over.
15. **Victory and defeat** (1+ contexts): Verify Game Over reveal, faction winner clarity, awards, match replay, room score, and shareable result card.
16. **Rematch** (1+ contexts): Trigger rematch from Game Over; verify clean reset to lobby while preserving room score and settings.

## Table & Device Modes
17. **TV pairing** (2 contexts): Open `/?tv` in TV viewport (`960x540`); Host pairs via code/QR from room Share modal; verify TV displays public game state without leaking private roles.
18. **Shared phone** (1 context): Add guest seats on one phone; verify pass-the-phone privacy cover (`PassPhone`) between seats.
19. **Bot games** (1 context): Add easy/normal/hard bots in lobby; verify bots advance night/voting smoothly without stalling the host.

## Resilience & Platform
20. **Network interruption** (1–2 contexts): Toggle offline/online mid-phase; verify connection-lost banner and automatic recovery.
21. **Host takeover** (2 contexts): Host disconnects/goes away; verify automatic host migration to next active human player.
22. **Background and foreground switching** (1 context): Hide tab / simulate app switch during night or voting; return and verify state syncs immediately.
23. **Mobile responsiveness** (1 context, `390x844`): Check every phase for horizontal overflow (`scrollWidth > innerWidth`), clipped text, sticky action reachability, and `<44px` touch targets.
24. **PWA behavior** (1 context): Check manifest, service worker registration, and install guide modal.
25. **Localization** (1 context): Switch across `tr`, `en`, `fr`, `de`; check for missing keys, raw i18n keys, or layout-breaking string lengths (especially German).
26. **Accessibility** (1 context): Check ARIA landmarks, button labels, heading hierarchy, focus visibility, and 200% text scaling.
