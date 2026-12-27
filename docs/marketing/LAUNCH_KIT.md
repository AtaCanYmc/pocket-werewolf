# Launch Kit

What to paste on the day of the first Turkish wave. The audience is the person who gathers a group of friends, so every text asks to **send the game to the group**, not to play alone. The plan behind it is in [CONTENT_ROADMAP.md](CONTENT_ROADMAP.md).

## Accounts

| Account | Handle |
| :--- | :--- |
| [Instagram](https://www.instagram.com/pocketwerewolfs/) | `pocketwerewolfs`, with an s at the end |
| [TikTok](https://www.tiktok.com/@pocketwerewolf) | `pocketwerewolf`, without the s |
| YouTube | No channel of its own yet. The [English trailer](https://www.youtube.com/watch?v=aGhv4UHsP_c) is on a personal channel. |
| Printables | The [role plaques](https://www.printables.com/model/1981166-werewolf-role-plaques-21-woodcut-tiles) for a 3D printer, with names in English and Turkish |

Look at the handle before you tag an account, because the two differ. The first wave goes to Instagram and YouTube.

| Field | Text |
| :--- | :--- |
| Name | Pocket Werewolf \| Vampir Köylü |
| Bio | Vampir Köylü, telefonunda. Anlatıcı yok, indirme yok, ücretsiz. Grubuna gönder. |
| Picture | The wolf and the red sun (`public/icons/`) |
| Link on Instagram | `https://pocketwerewolf.com.tr/ig` |
| Link on YouTube | `https://pocketwerewolf.com.tr/yt` |
| Link on TikTok, X and LinkedIn | `https://pocketwerewolf.com.tr/tt`, `/x` and `/ln` |
| Links to the website | The same endings, such as `https://about.pocketwerewolf.com.tr/ig` |

## Three videos

The captions are in [INSTAGRAM_CAPTIONS.md](INSTAGRAM_CAPTIONS.md), with those of all other reels, posts and stories. Leave three or four days between the videos, so that the days after each one can be compared.

| | File | Title on YouTube |
| :--- | :--- | :--- |
| 1. Gece toplaması | `night-math-tr` | `Kurtadamı bul. Bulamazsın. \| Vampir Köylü` |
| 2. Soytarı | `role-jester-tr` | `Asılırsan kazanırsın: Soytarı \| Vampir Köylü` |
| 3. Kısa fragman | `vertical-trailer-15-tr` | `Köy senin masan \| Pocket Werewolf` |

The pictures of `post-decks` come from `DEFAULT_PRESETS`, so render that post again when the decks change.

## The trailer on YouTube (`launch-trailer`, tr)

16:9, 52 seconds, for the channel page and for people who search. Upload `launch-trailer-tr.srt` with it as the Turkish subtitles, and `launch-trailer-tr.thumb.jpg` as the thumbnail.

Title: `Sekiz arkadaş. Biri kurt. | Vampir Köylü, telefonunda`

> Sekiz arkadaş, bir masa, bir kurt. Köy kimi asacak?
>
> Pocket Werewolf, telefondan oynanan Vampir Köylü. Anlatıcı yok, indirme yok, ücretsiz ve açık kaynak. En az 3 kişi.
>
> Oyna: https://pocketwerewolf.com.tr/yt
>
> #vampirköylü #kurtadam #partioyunu

First comment, to pin: `Kurt aslında 4. saniyede görünüyor. Fark ettin mi?`

## The trailer on YouTube (`launch-trailer`, en)

Online: https://youtu.be/aGhv4UHsP_c

The same 52 seconds in English. Upload `launch-trailer-en.srt` with it as the English subtitles, and `launch-trailer-en.thumb.jpg` as the thumbnail.

Title: `Eight Friends. One Is a Wolf. | Pocket Werewolf`

> Eight friends, one table, one wolf. Who will the village hang?
>
> Pocket Werewolf is the party game Werewolf (Mafia), played on everyone's phone. The game deals the roles and runs the night, so nobody sits out as moderator.
>
> Play free in your browser: https://pocketwerewolf.com.tr/yt
>
> • 3 or more players, 21 roles
> • No download, no account
> • Put the village on your TV
> • English, Turkish, German and French
> • Open source: https://github.com/AtaCanYmc/pocket-werewolf
>
> #werewolf #mafiagame #partygame

First comment, to pin: `You can spot the wolf before the first night ends. Did you?`

## Answers to expected comments

| Question | Answer |
| :--- | :--- |
| Kaç kişi lazım? | En az 3 kişi. Kalabalık oldukça güzelleşiyor, eksik yerlere bot ekleyebilirsin. |
| Uygulamayı nereden indireceğim? | İndirme yok, tarayıcıda açılıyor. Bağlantı profilde. |
| Ücretli mi? | Hayır, ücretsiz ve açık kaynak. |
| Anlatıcı kim oluyor? | Kimse. Geceyi telefonlar yönetiyor, herkes oynuyor. |
| Tek başıma deneyebilir miyim? | Evet, botlarla alıştırma oyunu var. |
| Verilerim ne oluyor? | Hesap açmıyorsun. Neyin saklandığı oyunun gizlilik sayfasında yazıyor. |
| Çalışmadı | Hangi telefon, hangi tarayıcı? Ekran görüntüsünü mesajla gönderir misin? |

## Before the first video

The [go/no-go list](../launch/PRE_LAUNCH_AUDIT.md#gono-go) has the technical side, with the evidence for each point.

- [ ] A whole evening on real phones, and once from a link opened inside Instagram
- [x] The new domain is open, and the old address leads to it
- [ ] A lawyer has read the privacy page
- [ ] `VITE_POSTHOG_KEY` is set, and a test visit shows up in PostHog
- [ ] The three videos are rendered again with the new address and the approved sounds
- [ ] Somebody has watched each video to its end on a phone, with and without sound
- [ ] The nightly cleanup has run once, and Supabase's usage page is below 50%

## Out of the browsers inside the apps

Instagram, Facebook and TikTok open links in a browser of their own. The start page then offers the one of the phone, with steps for doing it by hand (`src/utils/inAppBrowser.ts`). The tests only imitate these apps, so try it on phones, each time from a link **inside the app**, such as one you sent to yourself:

| | Instagram | Facebook | TikTok |
| :--- | :--- | :--- | :--- |
| iPhone | [ ] | [ ] | [ ] |
| Android | [ ] | [ ] | [ ] |

1. The start page names the right app. On TikTok for iPhone it may say nothing.
2. **Open in browser** opens the browser. If nothing happens, the steps on the page lead there.
3. With an invitation link, the browser still asks to join the same room.
4. **Copy link** and pasting it in the browser opens the same page.
5. **Stay here** hides the line, and a game with bots can be played to its end.
6. Create a room, switch to another app for a minute and come back: the room is still there.

If the button leads to an error page in an app, take that app out of `browserLink()` and leave only the steps.

## On the day and after

1. Post, open the profile link on a phone, and create a room.
2. Answer comments in the first hours.
3. Look at Supabase's usage once a day. At 50% stop posting, at 80% move to Pro; see [DEPLOYMENT.md](../DEPLOYMENT.md).
4. After 14 days, compare shares and saves for each video, and rooms and finished games for each platform. Make more of what was shared, not all 21 roles.
