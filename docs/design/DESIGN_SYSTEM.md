# Design system: Woodcut

The code is in `src/woodcut/`. The reasons are in [CREATIVE_DIRECTION.md](./CREATIVE_DIRECTION.md). Every screen of a game uses it. So do the dialogs (settings, role guide, invitation, record, install guide) and the picture to share, which `src/utils/resultCard.ts` draws with the same cuts.

![The page by day and at night, with players to choose from](./prototypes/px01-woodcut.webp)

## Parts

| Part | Job |
| :--- | :--- |
| `Page` | A screen: content that can scroll, and `actions` that stay at the bottom. `phase` sets day or night. |
| `PageFrame`, `PageBody` | The two halves of `Page`. In a game, `GameFrame` keeps one frame with the time, "My role" and the menu, and each phase returns only a body. |
| `Sheet` | A page laid over the current one. It also shows errors, because the usual notice lies behind a dialog. |
| `Lines`, `Choice` | Lines to choose from. They get lower, down to 46 px, when a village is large. `isChosen` means that the database has accepted the choice; until then set `isSending`. |
| `SecretPage` | The player's own role, in the document only while it is turned |
| `Faction` | Tooth for the pack, roof for the village, bell for those who play alone, always with the word |
| `Head` | A player as everyone sees them. Hidden from screen readers, so always show the name next to it. |
| `Sign` | Small cuts for deeds, awards and notes, used instead of emojis. Hidden from screen readers, so the text beside one has to say the same. Only the quick reactions in the chat are emojis. |
| `RoleCut` | The [picture of a role](./prototypes/px04-role-pictures.webp). Every one has red in it, so the color never gives away a side. Secret: render it only for its owner, or once the role is public. |
| `TitleCut` | The cover of the start page: the wolf over the sleeping village. It is printed once, block after block, in hard steps, and stands still with reduced motion. |
| `WolfAndSun` | The same wolf in plain lines for small pictures, and without the wolf the sunrise |
| `.woodcut-title` | The one title of a screen, in Grenze Gotisch |
| `.woodcut-line` | A player to choose. `aria-pressed` sets the mark. |
| `.woodcut-recut` | Gives parts with old Tailwind colors the ink and the paper. Parts that only the pages use can now be rewritten without it. |
| `.woodcut-aside` | A remark between two printed lines, for something that is no problem. `.woodcut-notice`, with its red frame, is for what needs attention. |
| `.woodcut-button` | An action, 56 px high. `data-main` marks the most important one; a disabled one gets a dashed border. On the start page the main one is a printed label with a line cut into it, and `.woodcut-pair` puts the two lesser ones side by side where their words fit. |

![The menu on phones from 390 to 320 px wide](./prototypes/px02-menu.webp)

![The pictures of Seer, Werewolf, Doctor and Villager](./prototypes/px02-role-pictures.webp)

![Lobby, own role, night, dawn, a vote and a vote with 16 players](./prototypes/px02-game.webp)

![Day, the Hunter's shot, waiting for it, the last page and a spectator](./prototypes/px05-game.webp)

![Role guide, record, settings, invitation and the picture to share](./prototypes/px05-dialogs.webp)

## Colors

Colors are CSS variables on `.woodcut-root`, which holds the whole app, and on `.woodcut`: `--ink`, `--paper`, `--red` and `--on-red`. `data-phase` inverts them in the menu, at role reveal, at night and for the Hunter. A game that the werewolves win ends dark. There is no theme setting, because the time of day decides the light. The QR code of an invitation is always dark on light, since many cameras cannot read the reverse. Text reaches a contrast of 9.5 by day and 12.1 at night.

## Large text

Sizes are in `rem`, so they follow the text size of the browser. From about 150% on a phone, the last block of `woodcut.css` takes over: titles stop growing, heads get smaller and the whole menu scrolls. Names always wrap and are never cut off. Use `.woodcut-who` for a name in a `.woodcut-register`.

## Wide screens

A page is a column of at most 40 rem, because most pages are one list of names. The TV page, the lobby with its deck and house rules, the role guide, the record, the settings and the install guide are wider. From 60 rem, the menu has the picture on its left half, at full height, and the title, the name and the buttons on the right; its footer needs no scrolling there. The lobby has the players on the left, and the deck with its pictures, the rules and the bots on the right. The role guide shows its roles in one to three columns, with the filters and the search beside them. The deck has its roles in one or two columns beside the ready-made decks, and the house rules stand beside the pace and the password. The record has the roles beside the badges, the settings have the sound beside the language and the server, and the install guide has a column for each device.

## Rules that protect the secret

- A head gets public facts one by one, never a player object. `tests/components/Head.test.tsx` checks this.
- No headwear, pattern or face may resemble a role.
- The closed `SecretPage` is the same for every role, and it closes when the app loses attention. `tests/components/SecretPage.test.tsx` checks both.
- Sleeping players solve sums in lines with the same title and heads as the lines of those who are awake. A few roles have a line more or less: Doctor, Witch, Cupid and Alpha Wolf.
- At night a chosen line gets a mark but no color.
- Every tap at night calls `nightFeedback()`, which takes no arguments. `tests/components/nightFeedback.test.tsx` plays all roles.

## Sound

Everything is wood, paper, skin, iron or a bell, and only the wolf has a voice. The game plays CC0 recordings from `public/sounds/` (see `docs/audio/AUDIO_DIRECTION.md`). `src/utils/sounds.ts` draws a simpler version of each when a recording has not loaded:

| Moment | Sound |
| :--- | :--- |
| Night falls | A low knock and an iron bolt |
| Morning | A latch opens and a small bell rings |
| The game starts, the vote opens | An iron latch and a wooden stop |
| Someone dies | A block of wood and a dark bell |
| The village wins | A cathedral bell and a bright hand bell |
| The wolves win | A howl |
| Someone wins alone, or nobody | Two hand bells, the second one lower |
| The page with the own role turns | Paper, and at night the same tick as any tap |
| A tap | A small, quiet tick of wood |

Between these moments it is quiet. Two sounds at the same moment follow each other: the morning first and then the death, but the death before the night or the end. These sounds, except for the tap and the page, belong to the room, so one phone plays them: the host's, unless a player changes "Sound for the room" in the settings. The narrator has its own switch. A tap and a page sound on the player's own phone.

## Icon

The wolf of the menu in front of the red sun, in the night colors. The wolf is pale here, because a dark one disappears at 32 px. `icon-maskable-512.png` keeps everything important inside the circle that Android cuts out, and the favicon leaves out the rays.

## Fonts

Grenze Gotisch and Atkinson Hyperlegible, both under the SIL Open Font License (`public/licenses/`), taken from Google Fonts and hosted with the app.
