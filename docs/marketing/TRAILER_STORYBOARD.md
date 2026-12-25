# Pocket Werewolf — Trailer Storyboards

All frame numbers assume **30 fps**. Every UI frame is captured deterministically from the current app build (`media/scripts/capture.mjs`).

## 1. Official Launch Trailer (48 s · 1920×1080 · 1440 frames)

Two selectable 6-second openings lead into the same 42-second body so both hooks can be A/B tested.

### Opening Variant A — Mechanic-First (`00:00 – 00:06`, frames `0–180`)

| Time | Frames | Phase | Visual | EN / TR Copy | Audio Cue |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 0.0–3.0 s | 0–90 | Night | Two identical dark phone screens side by side: `phone-night-wolf` ("Whom do you hunt?") and `phone-night-villager` ("6 + 7 = ?"). Identical tap mark appears on both. | EN: "One is hunting. One is asleep." / TR: "Biri avlanıyor. Biri uyuyor." | `night` (f0), `tap` (f35), `tap` (f55) |
| 3.0–6.0 s | 90–180 | Night | Hard press cut to bold headline over both screens. | EN: "Same table. Same screen. Nobody can tell." / TR: "Aynı masa. Aynı ekran. Kimse anlayamaz." | `drum_pulse` (f90) |

### Opening Variant B — Emotion-First (`00:00 – 00:06`, frames `0–180`)

| Time | Frames | Phase | Visual | EN / TR Copy | Audio Cue |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 0.0–3.0 s | 0–90 | Night | Row of five carved `Head` silhouettes on dark ink. Middle head gets struck red at frame 54. | EN: "Your friends are not who they seem." / TR: "Arkadaşların göründüğü gibi değil." | `night` (f0), `death` (f54) |
| 3.0–6.0 s | 90–180 | Night | Knife wipe to stark `Grenze Gotisch` title slam. | EN: "Trust is the first casualty." / TR: "İlk ölen güvendir." | `drum_pulse` (f90) |

### Shared Body (`00:06 – 00:48`, frames `180–1440`)

| Time | Frames | Phase | Visual | EN / TR Copy | Audio Cue |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 6.0–12.0 s | 180–360 | Day | Instant Day inversion. `TvFrame` showing real `tv-lobby` with giant QR code and room code `WOLF`. | EN: "The village is your table. Scan and sit." / TR: "Köy senin masan. Tara ve otur." | `call` (f180), `tap` (f240, f270, f300) |
| 12.0–18.0 s | 360–540 | Night | Night inversion. `phone-role-seer` opens via 4-step `KnifeWipe`, then rapid 10-frame woodcut cuts of `Werewolf`, `Witch`, `Hunter`, `Jester`, `WhiteWolf`, `AlphaWolf`, `Cupid`. | EN: "21 roles. Secret stays on your phone." / TR: "21 rol. Sır yalnız senin ekranında." | `night` (f360), `tap` every 12 frames |
| 18.0–25.0 s | 540–750 | Night | Dual-phone night proof (`phone-night-wolf` + `phone-night-villager`). No red bars at night so nobody across the table spots a role. | EN: "Everyone taps. Nobody leaks their role." / TR: "Herkes dokunur. Kimse rolünü ele vermez." | `drum_pulse` (f540, f600, f660), `tap` (f585, f645) |
| 25.0–30.0 s | 750–900 | Day | Hard Day cut. `phone-dawn` beside `tv-dawn` with red `woodcut-strike` over the night's victim. | EN: "Dawn breaks. Someone does not wake." / TR: "Şafak söker. Biri uyanmaz." | `dawn` (f750), `death` (f790) |
| 30.0–36.0 s | 900–1080 | Day | `phone-voting` and `tv-voting` side by side. Selected suspect turns solid `--red`. | EN: "Accuse. Defend. Vote who hangs." / TR: "Suçla. Savun. Kimin asılacağına oy ver." | `call` (f900), `tap` (f960, f990) |
| 36.0–41.0 s | 1080–1230 | Night | Three rapid 50-frame twist slams: `phone-hunter` (Hunter's last shot), `RoleCut` Jester (wins if hanged), `RoleCut` WhiteWolf (betrays the pack). | EN: "Every role breaks the rules." / TR: "Her rol oyunu tersine çevirir." | `death` (f1080), `alone` (f1130), `drum_pulse` (f1180) |
| 41.0–45.5 s | 1230–1365 | Day | Clean 3-column woodcut fact grid: TV square (`/?tv`), bots for empty seats, shared phone & printable paper cards. | EN: "No moderator. No downloads. No trust." / TR: "Hakem yok. İndirme yok. Güven yok." | `dawn` (f1230), `tap` (f1290) |
| 45.5–48.0 s | 1365–1440 | Night | `SonicLogoEndcard`: `WolfAndSun` + `Pocket Werewolf` + `pocketwerewolf.atacanymc.com.tr`. | EN: "Free · Open Source · Play in Browser" / TR: "Ücretsiz · Açık Kaynak · Tarayıcıda Oyna" | `sonic_logo` (f1365) |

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
