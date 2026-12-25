# Pocket Werewolf — Audio Direction & Architecture

## 1. Creative Direction: The Printmaker's Workshop & The Village Watch

Pocket Werewolf's audio identity mirrors **The Woodcut Almanac**. Every sound comes from four physical materials — no electronic beeps, no 8-bit chiptunes, no oscillator tones, no generic fantasy choirs.

1. **Hardwood & Printing Block:** UI taps, night knocks, the wooden stop that opens a vote (`call`).
2. **Heavy Rag Paper & Ink Stamp:** Secret role page turns (`role_page_turn`), daytime vote stamps, and woodcut video knife transitions (`woodcut_transition`).
3. **Taut Frame Drum & Iron Latch:** Execution/death impacts (`execution_impact`), night door lock (`night_transition`), hunter shot tension.
4. **One Living Voice & Antique Bell:** Wolf victory uses a real wild solitary wolf field recording; village victory uses warm antique hand/brass bells; solo/draw victory uses two falling hand bells (`solo_toll`); the morning is an iron latch and a small bell (`dawn_transition`).

Silence between moments is intentional. Phone gameplay stays silent between events so players can talk freely across the table without acoustic clutter.

## 2. Audio Mixing Profiles (Zero Asset Duplication)

Instead of shipping separate Mobile and TV audio files in the PWA precache, the game ships **one clean dry/natural master per sound** (`48 kHz mono 96 kbps .m4a`, total in-game budget under 500 KB) and applies lightweight Web Audio API playback DSP profiles:

- **Mobile Mix (default on phones):** High-pass filter at `180 Hz` (removes sub-bass lost on phone speakers), `+2.5 dB` presence boost at `1.4 kHz` (keeps wood/paper/leather crisp on small speakers), light compression.
- **TV Mix (`/?tv` living room):** Full-range (`45 Hz` high-pass), `+1.5 dB` warmth at `110 Hz`, lighter compression. An optional night wind bed is an idea, not built yet.
- **Cinematic Mix (trailers & Shorts):** Rendered offline via FFmpeg from `48 kHz 24-bit WAV` masters (`media/.cache/audio/prototype/`), with deeper low-end weight (`+3 dB` @ `80 Hz`), `-14 LUFS` loudness normalization, true peak `<= -1.5 dBTP`, and voiceover ducking.

## 3. Privacy & Anti-Leak Audio Contract

Around a physical table, audio or network timing must never reveal a player's secret role:
- `ui_wood_tap` and `role_page_turn` use the **exact same sound pool** across all 21 roles (identical pitch/volume distribution for Werewolf and sleeping Villager).
- Both sounds are preloaded upfront for **all players** before `night` begins so network fetch latency cannot leak who has a night action.
- Procedural `src/utils/sounds.ts` stays as a zero-byte-cost automatic fallback if a sample has not decoded yet; fallback behavior is identical across all roles.

## 4. Licensing & Two-Tier Asset Policy (GPL-3.0 Safe)

- **Tier 1 — In-Game Assets (`public/sounds/`):** Strictly **CC0 1.0 / Public Domain** recordings (Freesound `--license cc0`, Kenney CC0, Openverse CC0). Tracked in `docs/audio/AUDIO_MANIFEST.json` with source URL, license, download date, and SHA-256 hash.
- **Tier 2 — Rendered Marketing Videos Only (`media/.cache/audio/`, `.gitignore`d):** CC0 first; commercial/non-redistributable sources (Mixkit, Pixabay, Sonniss GDC, ElevenLabs SFX on Starter+ plan) may only be used locally as untracked ingredients baked into final MP4 renders — never committed raw to the public repository.

## 5. Optional Earshot QA Setup (Outside Repo)

The local machine defaults to Python 3.15 while `numba`/`scipy` wheels target Python 3.12. Both `/opt/homebrew/bin/python3.12` and `uv` are installed, so optional Earshot QA (`realness`, `find`, `timeline`, `critique`) can be installed cleanly in an isolated user venv without touching this repository:

```bash
uv venv --python 3.12 ~/.venvs/earshot
uv pip install --python ~/.venvs/earshot/bin/python "earshot[listen] @ git+https://github.com/Leonxlnx/earshot"
```
