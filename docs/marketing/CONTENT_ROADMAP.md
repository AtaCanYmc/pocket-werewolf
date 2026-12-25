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
| 1 | Official Launch Trailer (Mechanic & Emotion openings) | `launch-trailer` | 16:9 (48 s) + 9:16 (15 s / 30 s) | Milestone 1 |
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

## 6-Week Publishing Cadence

- **Week 1:** Launch Trailer (EN + TR) on YouTube, update `README.md` & `site/Site.tsx` trailer link, publish 15 s vertical cut on Shorts/Reels/TikTok.
- **Week 2:** Night Math Short, Jester Spotlight, White Wolf Spotlight.
- **Week 3–4:** 3 shorts/week (2 Role Spotlights + 1 Mechanic or Craft video).
- **Week 5–6:** Organic playtest clips + DE/FR batch rollout + Printable Cards campaign.

## Organic Real-Table Playtest Playbook

Automated UI videos explain the game; real friend reactions sell the emotion.
- **Consent:** Obtain explicit verbal or written permission from every player before filming; never post recognizable faces without opt-in.
- **Framing:** Single phone on a small tripod showing the table and TV (`/?tv`) in frame — never film over a player's shoulder during `role_reveal` or `night`.
- **Audio:** Record room reactions clearly; pair the loudest accusation or dawn gasp with a hard cut to the matching woodcut phase card and `SonicLogoEndcard`.

## Performance KPIs

Evaluate every Short/Reel after 72 hours and 14 days:
- **3-second retention:** Target `>= 70%` (measures hook clarity; compares Mechanic-first vs Emotion-first).
- **Average percentage viewed:** Target `>= 85%` on 15–22 s videos.
- **Share & save rate:** Primary signal for party games (friends sending to group chats).
- **Visits and finished games:** Count per platform, not per video, because links in the captions of Reels and Shorts cannot be tapped. Put `?utm_source=instagram`, `youtube` or `tiktok` in the profile link; see [Measure visits and games](../DEPLOYMENT.md#3-measure-visits-and-games).
