# Creative direction (PX-00)

Status: **approved on 24 December 2026: B, The Woodcut Almanac.** The owner first approved C, Shadow Play, and chose B later the same day, before any screen was built.

Three directions, each drawn as playable-size screens in [one prototype page](./prototypes/directions.html). Open the file in a browser; add `#c-night`, `#c-vote` or `#c-role` to the address for a single full-size screen. The prototype is separate from the game.

## The three directions

### A. Blood Moon Chronicles

[Screens](./prototypes/a-blood-moon.webp). The direction from the brief: a painted gothic village, one oil lamp away from the dark.

### B. The Woodcut Almanac

[Screens](./prototypes/b-woodcut.webp). The village's printed book of omens. Everything is cut in wood and printed in two inks. Day is dark ink on pale paper, night is the same block inverted.

### C. Shadow Play

[Screens](./prototypes/c-shadow-play.webp), [small screens, 16 players and landscape](./prototypes/c-stress-test.webp). The game is a shadow theater. Players are leather puppets on a lamplit cloth, and everyone sees only shadows. The painting on your card is the one thing that is not a shadow, and only you see it.

### Side by side

| | A. Blood Moon | B. Woodcut | C. Shadow Play |
| :--- | :--- | :--- | :--- |
| Visual identity | Full-bleed oil paintings in dark frames | Hard-edged two-ink prints | Lit cloth above, dark stage edge below |
| Emotional tone | Dread, grandeur | Superstition, dry humor | Suspicion, warmth, play |
| Palette | Near-black, bone, dried blood, brass | One dark ink, one pale paper, one red | Saffron lamp, madder red, indigo night, walnut wood, dyed leather |
| Typography | Cinzel with Atkinson Hyperlegible | Grenze Gotisch with Atkinson Hyperlegible | Rakkas with Alegreya Sans |
| Characters | Painted portraits | Carved profile heads | Jointed puppets built from interchangeable parts |
| Environment | A painted background per phase | Repeated carved patterns | One stage; the lamp changes per phase |
| Interface | Panels over art | Pages of a book | Players are the controls; the action sits at the stage edge |
| Motion | Slow zooms, fog, embers | Hard cuts, like a press | Puppets on rods, a flickering lamp |
| Sound | Drones, choirs, bells | Wood knocks, paper | Frame drum, reed, wooden rods, lamp hiss |
| Phone suitability | Weak: detail is lost at 36 to 80 px | Strong | Strong: a silhouette reads at any size |
| Production | High: about 6 scenes and 12 portraits in paint | High: 17 new role prints | Medium: vector parts, existing paintings stay |
| Main risk | Looks like many other games; heavy downloads | Cold and hard to warm up; blackletter is slow to read | Cultural care; a phase must not become only a color change |
| Recognition | Low | Medium | High |

The same weights as the quality gates, scored on concept and prototype, not on player tests:

| | Weight | A | B | C |
| :--- | ---: | ---: | ---: | ---: |
| Identity without the logo | 30% | 4 | 8 | 9 |
| Supports play on a phone | 25% | 5 | 8 | 8 |
| Atmosphere | 15% | 8 | 6 | 8 |
| Production within reach | 15% | 4 | 5 | 7 |
| Uses what exists | 15% | 9 | 2 | 8 |
| **Weighted** | | **5.6** | **6.4** | **8.2** |

## Decision: B, The Woodcut Almanac

The table above is the original comparison, which recommended C. The owner chose B. What speaks for it: it is recognizable without a logo, a carved head and a name in a ruled list stay readable with 16 players, and two flat inks cost almost nothing to load.

Its known weaknesses need answers:

| Weakness | Answer |
| :--- | :--- |
| The 17 paintings do not fit | One new woodcut per role, drawn as vectors in the project. The paintings leave the app once all are replaced, and with them the open question of their license. |
| Blackletter is slow to read | One title per screen, at least 40 px. Everything else is Atkinson Hyperlegible. |
| Two inks can feel cold | Dry humor in the texts, faces with character, one red that is used rarely |
| Fewer ways to tell players apart | 12 kinds of headwear, 6 cut patterns and 5 faces, always beside the name |

## Rules of the world

1. **Every screen is a page of the almanac.** Text and pictures above, the main action always at the bottom, within reach of a thumb.
2. **One ink, one paper, one red.** No gradients, shadows, transparency or rounded corners.
3. **Day is dark ink on pale paper; night is the same block inverted.** The phase decides, not the theme setting.
4. **Red is a decision or blood.** It marks a choice by day, the dead, and one shape in a role's picture. It never decorates.
5. **Heads are public, role pictures are secret.** A head is drawn from public data and never resembles a role. A role picture appears only to its owner until the rules make the role public.
6. **At night all pages look, sound and feel alike.** A choice gets a mark but no color, because a red bar can be seen across a table.
7. **Sent is not accepted.** Chosen, sending and accepted look different and are also said in words.
8. **Pages turn, they do not float.** Changes are hard cuts, like a press. Nothing fades, glows or loops.

### Color

| Token | Day | Night, menu and role reveal | Use |
| :--- | :--- | :--- | :--- |
| `ink` | `#16211f` | `#cbd8d1` | Text, lines, pictures |
| `paper` | `#b9c8c0` | `#0f1a1b` | Page |
| `red` | `#a3231f` | `#e2574c` | Decision, blood |
| `on-red` | `#ffffff` | `#0f1a1b` | Text on red |

Contrast, calculated: 9.5 by day and 12.1 at night for text, 7.5 and 4.8 for text on red.

Factions differ by a shape and a word, never by color: a tooth for the pack, a roof for the village, a bell for those who play alone.

## Screen by screen

| Screen | What you see | What you do | What it feels like |
| :--- | :--- | :--- | :--- |
| **Menu** | A wolf before a red sun, in white lines on black | Open, join or practice. An invitation link shows only Join. | Curiosity |
| **Lobby** | The village register: heads and names in ruled lines, a mark for who is ready | Invite, get ready, begin. Roles and house rules open as pages of their own; guests see them read-only. | Anticipation |
| **Role reveal** | A closed page | Turn it to see your role's woodcut, turn it back to hide it | A private jolt |
| **Night** | The register inverted | Choose a line. One sentence says what your role does. Sleepers get their puzzle in the same lines. | Isolation |
| **Dawn** | Pale paper again; the dead are crossed out | Read one headline per death | Relief or loss |
| **Hunter** | One head, large, inverted | The Hunter picks a target, everyone else watches | Shock |
| **Day** | The register, with your private marks | Touch a line for marks and notes. Chat is a page of its own. | Suspicion |
| **Voting** | "Who hangs?" above the register | Choose a line; it turns red once the vote is accepted | Responsibility |
| **End** | The register with every role picture | Rematch at the bottom at once, the story of the match above | Recognition |
| **Spectator** | The register without actions | Watch | A reader of the almanac |

## What I would change in the brief

| Brief | Decision | Reason |
| :--- | :--- | :--- |
| Blood Moon Chronicles as the start | Replace | Good paintings, but the most common look in the genre |
| Distinctive night screens per role (15), faction effects at reveal (13) | Limit | Light, color and sound around a table give roles away. See rule 4. |
| Ambience on every phone (20) | One phone per room | Several phones playing the same loop sound broken. It joins the existing narrator switch as "this phone plays the sound". |
| Illustrated portraits (12) | Carved heads from parts | Work at small sizes, cost almost nothing to load, need no database change |
| Foil, wax seals, paper, engraved frames (13) | Reject | Belong to a card shop, not to a printed almanac. Ink and paper are enough. |
| About 17 primitives (8) | Six | Page, head, line, title, button and secret page cover all screens |
| `PhaseAtmosphere`, `SceneDirector`, `MotionProvider` and others (14, 27) | Reject | The phase is already in `room.status`. One attribute on the page and CSS do the job. |
| Audio, motion and atmosphere as a late milestone (28) | Spread | They carry the direction, so the slice must have them. Leaks through sound get fixed first. |
| Nine design documents (32) | Three now | The rest would describe things that do not exist yet. Design system and motion rules follow with PX-01. |

## Known weaknesses

- Drawing 17 role pictures that are clear, distinct and equally strong is the largest risk of this direction. The first ones are shown to the owner before the rest are drawn.
- With 16 players the register scrolls on every phone. Eight fit at 390 x 844 with a title and two buttons; the audit's sizes need measuring in the slice.
- The heads share one profile. If players find them too alike, more profiles come before more patterns.
- The heads in the prototype wear a fez and a turban as placeholders. The game uses mixed clothing without ethnic types.
