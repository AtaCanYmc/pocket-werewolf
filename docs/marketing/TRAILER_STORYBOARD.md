# Pocket Werewolf — Trailer Storyboards

All frame numbers assume **30 fps**. Every UI frame is captured deterministically from the current app build (`media/scripts/capture.mjs`).

## 1. Launch Trailer (52 s · 1920×1080 · 1560 frames)

One game, told as a whodunit. The viewer looks for the wolf together with the village, and the village hangs the wrong person. The words on the pages are the story, so there is no subtitle bar; the same words are in the `.srt` file. All texts are in `getStoryCopy()` in `media/src/copy.ts`, and the frame of each scene is in `AT` in `LaunchTrailer.tsx`.

| Time | Phase | Picture | TR / EN | Sound |
| :--- | :--- | :--- | :--- | :--- |
| 0.0–2.5 s | Day | Eight heads, one knock each | Sekiz arkadaş. / Eight friends. | `tap` × 8 |
| 2.5–4.0 s | Night | The page turns dark under them | Biri kurt. / One is a wolf. | `night` |
| 4.0–10.0 s | Night | Eight phones, all tapping. The first is the wolf's: it lists names, the others list sums | Hangisi? Bulamazsın. / Which one? You can't tell. | `tap` |
| 10.0–13.0 s | Night | The wolf's list. A cross appears next to Gizem | Kurt avını seçti. / The wolf has chosen. | `tap`, `drum_pulse` |
| 13.0–18.0 s | Day | The sun rises in four steps, then `tv-dawn` | Şafak söktü. Biri uyanmadı. / Dawn breaks. Someone does not wake. | `dawn`, `death` |
| 18.0–26.0 s | Day | Ece, Cem, Ada and Fikret accuse each other. It is the wolf who names Fikret | “Bence Fikret.” “İyi. Asın beni.” / “I say it's Fikret.” “Fine. Hang me.” | `call`, `tap` |
| 26.0–32.0 s | Day | Five votes for Fikret, each louder, then `story-tv-voting` | Kim asılacak? / Who hangs? | `drum_pulse` × 5 |
| 32.0–35.0 s | Day | The strike, then silence | Köy kurtuldu. / The village is safe. | `death` |
| 35.0–41.0 s | Day | The Jester, then `story-tv-end` | Fikret Soytarıydı. Planı buydu. Tek başına kazandı. / Fikret was the Jester. That was the plan. And wins alone. | `page_turn`, `alone` |
| 41.0–44.0 s | Night | Ada's head, then the Werewolf | Peki ya kurt? Ada. Hâlâ masada. / And the wolf? Ada. Still at the table. | `night`, `wolves` |
| 44.0–48.0 s | Day | All roles, one knock each | 21 rol. Hakem yok. İndirme yok. Güven yok. / 21 roles. No moderator. No downloads. No trust. | `tap` × 21 |
| 48.0–52.0 s | Night | `SonicLogoEndcard` | pocketwerewolf.com.tr | `sonic_logo` |

The game in the trailer follows the rules: Ada is the Werewolf, Gizem dies in the first night, and a hanged Jester ends the game and wins alone. Its screens are the `story-` scenes in `media/scripts/capture.mjs`.

---

## 2. Standalone Vertical Trailers (`9:16` · 1080×1920)

Designed natively for vertical mobile screens with full safe-zone compliance — not cropped from 16:9.

### 15-Second Vertical Cut (`vertical-trailer-15`, 450 frames)
1. **0–3 s (f0–90, Night):** Stacked `phone-night-wolf` & `phone-night-villager` — *"One is hunting. One is doing math."*
2. **3–6 s (f90–180, Day):** `tv-lobby` QR frame — *"Scan. Sit. No moderator."*
3. **6–10 s (f180–300, Night):** Giant centered `RoleCut` rapid montage (6 roles × 20 frames) — *"21 roles."*
4. **10–12.5 s (f300–375, Day):** Full-height `phone-voting` red vote highlight — *"Trust is the first casualty."*
5. **12.5–15 s (f375–450, Night):** `SonicLogoEndcard` (2.5 s).

### 30-Second Vertical Cut (`vertical-trailer-30`, 900 frames)
Expands each beat with dedicated Dawn death reveal (`phone-dawn`), Hunter shot twist (`phone-hunter`), and party flexibility proof before the 2.5 s `SonicLogoEndcard`.
