# Pocket Werewolf — Marketing Creative Direction

Pocket Werewolf's visual identity is **The Woodcut Almanac** (see `docs/design/CREATIVE_DIRECTION.md` and `docs/design/DESIGN_SYSTEM.md`). Every trailer, short-form video, and thumbnail follows the same printmaking rules as the game itself.

## Core Visual Laws

1. **Two inks and one red.** No gradients, drop shadows, blurs, neon glows, or rounded-card mockups.
   - **Day (paper light):** `--ink: #16211f`, `--paper: #b9c8c0`, `--red: #a3231f`, `--on-red: #ffffff`
   - **Night (block inverted):** `--ink: #cbd8d1`, `--paper: #0f1a1b`, `--red: #e2574c`, `--on-red: #0f1a1b`
2. **Typography.**
   - Display headlines: `Grenze Gotisch` (800, SIL OFL, hosted in `src/woodcut/fonts/`). One headline per frame, large and balanced.
   - Body, labels, subtitles, and UI: `Atkinson Hyperlegible` (400/700, SIL OFL).
3. **Motion grammar.**
   - Hard cuts like a printing press.
   - Deterministic 4-step knife wipes (`steps(4)` clip-path math driven by frame number).
   - Instant Day/Night negative inversions on phase changes.
   - No SaaS easing curves, floating phone mockups, lens flares, or particle fog.
4. **Red is strictly meaningful.**
   - Used only for votes, blood/death strikes (`woodcut-strike`), and the single red focal shape inside `RoleCut` and `WolfAndSun`. Never decorative.
5. **Truthful product representation.**
   - Every UI screen is captured deterministically from the current build.
   - Never claim features that do not exist in the game.
   - Never use the phrase "no cards": printable physical cards (`atacanymc.com.tr/pocket-werewolf/en/cards/`) are part of the product ecosystem.

## Sonic Identity & Sonic Logo (2.5 s)

Sound effects are the CC0 recordings picked in the Audio Studio (`docs/audio/approved-audio.json`), the same ones as in the game. `--audio-mode=procedural` renders with the generated sounds of `src/utils/sounds.ts` instead, and so does a sound whose recording is not in `media/.cache/`. No orchestral scores, no stock horror risers. Silence is used deliberately to build table tension.

**Pocket Werewolf Sonic Logo (75 frames / 2.50 s at 30 fps):**
- `0.00 s`: A page of the almanac turns.
- Until `0.48 s`: Deliberate silence beat.
- `0.48 s`: Heavy door knock layered with one low frame drum beat.
- `0.72 s` to `2.45 s`: The howl of a single wild wolf rising over the `WolfAndSun` lockup and resolving into clean silence.

Loudness target for all exports: `-14 LUFS` integrated, true peak `<= -1.5 dBTP`, verified zero clipping (`max_volume <= -0.5 dB`).

## Slogan Bank (EN / TR)

| Angle | English | Turkish |
| :--- | :--- | :--- |
| **Signature mechanic (Night Math)** | Same table. Same screen. Someone is hunting. | Aynı masa. Aynı ekran. Biri avlanıyor. |
| **Psychological tension** | Trust is the first casualty. | İlk ölen güvendir. |
| **Table / TV experience** | The village is your table. | Köy senin masan. |
| **Zero-friction setup** | No moderator. No downloads. No trust. | Hakem yok. İndirme yok. Güven yok. |
| **Folklore / Night** | The night belongs to liars. | Gece yalancılarındır. |
| **Social hook** | Your friends are not who they seem. | Arkadaşların göründüğü gibi değil. |

## Mobile Safe-Zone Rules (1080×1920, 9:16)

All vertical compositions keep critical typography, subtitles, and interactive UI proofs inside the safe rectangle:
- **Top margin:** `140 px` (status bar, platform header).
- **Bottom margin:** `340 px` (caption text, sound bar, CTA buttons).
- **Right margin:** `160 px` (like, comment, share, profile rail).
- **Left margin:** `64 px`.

## Asset & License Policy

- **Fonts:** `Grenze Gotisch` and `Atkinson Hyperlegible` under SIL OFL (`public/licenses/`).
- **Artwork:** In-repo SVG components (`src/woodcut/`), GPL-3.0.
- **Audio:** CC0 recordings from Freesound, listed in `docs/audio/AUDIO_MANIFEST.json`, and generated sounds (`src/utils/sounds.ts`), GPL-3.0.
- **Voiceover:** Default renders use zero-cost SFX + typography (`--vo none`). Local timing previews use macOS `say` (`--vo local`). Paid commercial voiceover (`--vo elevenlabs`) requires ElevenLabs Starter tier or higher and is cached by SHA-256 text hash so re-renders never incur repeat API costs.
