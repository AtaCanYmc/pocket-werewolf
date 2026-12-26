# Pocket Werewolf — Marketing Content Roadmap

## Milestones

- **Milestone 1 (Current — Pilot & Engine Validation):**
  - Isolated `media/` Vite + React + Playwright + FFmpeg pipeline (zero new dependencies, zero `dist/` impact).
  - Interactive local preview studio with timeline scrubber and safe-zone guides.
  - Automated capture freshness check, overflow validation (`en`, `tr`, `de`), audio loudness/clipping gate, `.srt` subtitles, thumbnails, and render manifests.
  - First rendered batch: Main Launch Trailer (`mechanic` EN/TR + `emotion` EN), Night Math Short, Jester Spotlight, White Wolf Spotlight, and 15 s Standalone Vertical Trailer.
- **Milestone 2 (Batch Expansion):**
  - Complete Pilot #5 (Party Experience) and Pilot #6 (Design Evolution using `docs/design/baseline/` vs current woodcut captures).
  - Batch-render all 21 Role Spotlights in `en` and `tr` from `src/config/roles.ts` + `src/i18n/locales/`.
  - Record and edit first organic real-table playtest clips.
- **Milestone 3 (Multilingual & Paid VO Pass):**
  - Expand validated templates to `de` (Werwolf) and `fr` (Loup-Garou).
  - Generate cached commercial ElevenLabs voiceovers (`--vo elevenlabs`) for top-performing scripts only.

## Six Pilot Videos

| # | Title | Template | Format | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Launch Trailer: one game as a whodunit | `launch-trailer` | 16:9 (52 s) + 9:16 (15 s / 30 s) | Milestone 1 |
| 2 | Everyone Looks Innocent — Night Math | `night-math` | 9:16 (22 s) | Milestone 1 |
| 3 | Role Spotlight — Jester | `role-spotlight` | 9:16 (20 s) | Milestone 1 |
| 4 | Role Spotlight — White Wolf | `role-spotlight` | 9:16 (20 s) | Milestone 1 |
| 5 | Turn Your Table Into a Village — Party Experience | `split-proof` | 9:16 (24 s) | Milestone 2 |
| 6 | A Game Carved in Ink — Design Evolution | `craft-cut` | 9:16 (25 s) | Milestone 2 |

## 24 Short-Form Concepts (5 Reusable Templates)

1. **`role-dossier` (all 21 roles):** Shadow Wolf, Jester, White Wolf, Alpha Wolf, Hunter, Cupid, Jailer, Medium, plus remaining 13 roles auto-generated from `ROLES`.
2. **`split-proof` (6 mechanics):** Night Math deception, TV Square (`/?tv`), Shared Phone handoff, Room Narrator, Ghost Guesses, One Night (5–10 min mode).
3. **`micro-drama` (5 betrayals):** Doctor self-heal trap, Mayor reveal target, Witch double-potion swing, Blood Moon night event, Last Word bluff.
4. **`craft-cut` (4 craft stories):** Design Evolution (baseline vs woodcut), The Sound of a Woodcut (from generated sounds to layered CC0 recordings), Serverless Postgres architecture, 27 Printable Paper Cards.
5. **`mini-trailer` (2 vertical cuts):** 15 s rapid hook, 30 s full loop.

## Publishing Order

The first wave is Turkish, on Instagram and YouTube. The checklist is in [LAUNCH_KIT.md](LAUNCH_KIT.md), and the captions are in [INSTAGRAM_CAPTIONS.md](INSTAGRAM_CAPTIONS.md).

1. **First wave:** Night Math, Jester and the 15 s trailer, three or four days apart. The free server plan carries a limited number of games, so never all on one day.
2. **After 14 days:** decide with the numbers below. Make more of the hook that was shared most. Don't batch all 21 roles, and don't promise a weekly number of videos before that.
3. **Later:** clips of real tables, the 52 s trailer (with its link back in `README.md`, `site/Site.tsx` and the game), English for Reddit and Hacker News, then DE/FR.

## Organic Real-Table Playtest Playbook

Automated UI videos explain the game; real friend reactions sell the emotion.
- **Consent:** Obtain explicit verbal or written permission from every player before filming; never post recognizable faces without opt-in.
- **Framing:** Single phone on a small tripod showing the table and TV (`/?tv`) in frame — never film over a player's shoulder during `role_reveal` or `night`.
- **Audio:** Record room reactions clearly; pair the loudest accusation or dawn gasp with a hard cut to the matching woodcut phase card and `SonicLogoEndcard`.

## Performance KPIs

Evaluate every Short/Reel after 72 hours and 14 days:
- **3-second retention and average percentage viewed:** Compare the videos with each other. There is no target yet, because there is no earlier video to base one on.
- **Share & save rate:** Primary signal for party games (friends sending to group chats).
- **Visits and finished games:** Count per platform, not per video, because links in the captions of Reels and Shorts cannot be tapped. Use the short links `/ig`, `/yt`, `/tt`, `/x` and `/ln` in the profiles; see [Measure visits and games](../DEPLOYMENT.md#3-measure-visits-and-games).
