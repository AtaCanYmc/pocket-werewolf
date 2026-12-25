# Pocket Werewolf — Audio Direction & Architecture

## 1. Creative Direction: The Printmaker's Workshop & The Village Watch

Pocket Werewolf's audio identity mirrors **The Woodcut Almanac**. Every sound comes from four physical materials — no electronic beeps, no 8-bit chiptunes, no generic fantasy choirs. Oscillators only draw the fallback.

1. **Hardwood & Printing Block:** UI taps, night knocks, the wooden stop that opens a vote (`call`).
2. **Heavy Rag Paper & Ink Stamp:** Secret role page turns (`role_page_turn`).
3. **Frame Drum & Iron Latch:** The bolt at nightfall (`night_transition`), the latch before a vote (`woodcut_transition`), and the drum under the howl and the sonic logo.
4. **One Living Voice & Antique Bell:** Wolf victory uses a real wild solitary wolf field recording; village victory uses a cathedral bell and a hand bell; a death is a block of wood with a dark bell (`execution_impact`); solo/draw victory uses two falling hand bells (`solo_toll`); the morning is an iron latch and a small bell (`dawn_transition`).

Silence between moments is intentional. Phone gameplay stays silent between events so players can talk freely across the table without acoustic clutter.

## 2. Audio Mixing Profiles (Zero Asset Duplication)

Instead of shipping separate Mobile and TV audio files in the PWA precache, the game ships **one clean dry/natural master per sound** (`48 kHz mono 96 kbps .m4a`, total in-game budget under 500 KB) and applies lightweight Web Audio API playback DSP profiles:

- **Mobile Mix (default on phones):** High-pass filter at `180 Hz` (removes sub-bass lost on phone speakers), `+2.5 dB` presence boost at `1.4 kHz` (keeps wood/paper/leather crisp on small speakers), light compression.
- **TV Mix (`/?tv` living room):** Full-range (`45 Hz` high-pass), `+1.5 dB` warmth at `110 Hz`, lighter compression. An optional night wind bed is an idea, not built yet.
- **Cinematic Mix (trailers & Shorts):** Rendered offline via FFmpeg from `48 kHz 24-bit WAV` masters (`media/.cache/audio/prototype/`), normalized to `-14 LUFS` with a true peak target of `-1.5 dBTP`. The Audio Studio previews more low-end weight (`+3 dB` @ `80 Hz`); the renderer does not apply it, and does not duck sounds under a voiceover yet.

## 3. Privacy & Anti-Leak Audio Contract

Around a physical table, audio or network timing must never reveal a player's secret role:
- `ui_wood_tap` and `role_page_turn` use the **exact same sound pool** across all 21 roles (identical pitch/volume distribution for Werewolf and sleeping Villager).
- At night, the role page sounds like any other tap (`nightFeedback()`), so nobody hears who looks at their role.
- A tap is as quiet as its generated version. Measure again after picking another recording.
- All nine sounds are loaded at the first tap for **all players** so network fetch latency cannot leak who has a night action.
- Procedural `src/utils/sounds.ts` stays as a zero-byte-cost automatic fallback if a sample has not decoded yet; fallback behavior is identical across all roles.

## 4. Licensing & Two-Tier Asset Policy (GPL-3.0 Safe)

- **Tier 1 — In-Game Assets (`public/sounds/`):** Strictly **CC0 1.0 / Public Domain** recordings (Freesound `--license cc0`, Kenney CC0, Openverse CC0). Tracked in `docs/audio/AUDIO_MANIFEST.json` with source URL, license, download date, and SHA-256 hash.
- **Tier 2 — Rendered Marketing Videos Only (`media/.cache/audio/`, `.gitignore`d):** CC0 first; commercial/non-redistributable sources (Mixkit, Pixabay, Sonniss GDC, ElevenLabs SFX on Starter+ plan) may only be used locally as untracked ingredients baked into final MP4 renders — never committed raw to the public repository.

## 5. Optional Earshot QA Setup (Outside Repo)

[Earshot](https://github.com/Leonxlnx/earshot) can analyze sounds (`realness`, `find`, `timeline`, `critique`). It helps, but people pick the sounds by ear. Its dependencies need Python 3.12, so install it in an environment of its own:

```bash
uv venv --python 3.12 ~/.venvs/earshot
uv pip install --python ~/.venvs/earshot/bin/python "earshot[listen] @ git+https://github.com/Leonxlnx/earshot"
```
