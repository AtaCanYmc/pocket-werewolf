# Creative direction (PX-00)

Status: **approved on 24 December 2026: C, Shadow Play.**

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

## Recommendation: C, Shadow Play

1. **The style is the game's rule.** Everybody sees a shadow, nobody sees the person. No other direction explains the game this directly.
2. **It gives the paintings a meaning.** Shadow is public, paint is secret. The 17 paintings stay and become more valuable, because they appear only to the person who may see them, and to everyone at the end.
3. **It protects secrets by design.** A card you must hold against the lamp to read closes when you let go.
4. **It is ours.** Shadow theater belongs to the culture this game comes from, and we found no such look among the reference games in the brief. That is an impression, not a market study.
5. **It suits the web.** Vector puppets are small, sharp at every size and can be animated with CSS.

### Cultural care

Karagöz, the Turkish shadow theater, is on UNESCO's list of intangible heritage. We borrow the stagecraft: cloth, lamp, rods, dyed and perforated leather. We do not use Karagöz, Hacivat or other traditional characters, and we do not use ethnic stock types, which the historical plays contain. All puppets share one silhouette color, so hats and clothes tell them apart, not skin. The prototype's fez and turban are placeholders; the final set should mix clothing from several places and be reviewed by someone who knows the tradition.

## Rules of the world

1. **One stage.** The cloth is always on top, the stage edge with text and the main action always at the bottom, within reach of a thumb.
2. **Players are the interface.** You choose someone by touching their puppet, not a row in a list.
3. **Shadow is public, paint is secret.** A painting never appears on the shared stage before the rules make a role public.
4. **Same light on every face.** At night, all roles have the same brightness, colors, sounds and vibration. Around a real table, a red glow on someone's chin would end the game.
5. **The lamp tells the time.** Its color is the phase and its flame is the timer. The number is always shown too.
6. **Sent is not accepted.** Chosen, sending and accepted look different and are also said in words.
7. **Expressive type for one line per screen.** Everything else is Alegreya Sans, at least 16 px, in sentence case.

### Color

| Token | Day | Night | Use |
| :--- | :--- | :--- | :--- |
| `cloth` | `#eda53a` | `#4a78a0` | Lit center of the stage |
| `edge` | `#8f3514` | `#0c1d38` | Where the light ends |
| `figure` | `#2a0f14` | `#050d1c` | Silhouettes, name plates |
| `wood` | `#21131a` | `#0c1220` | Stage edge |
| `bone` | `#f6dfb4` | `#dce8f2` | Text on wood |
| `madder` | `#a3203a` | `#a3203a` | Main action, your choice |

Contrast, calculated: bone on wood 13.8 (day) and 15.0 (night), white on madder 7.4, white on figure 17.8. Figures against the lit cloth reach 8.5 by day and 4.2 by night; WCAG asks 3 for graphics. The cloth gets darker toward its edges, so final screens need measuring there as well.

Factions keep a color and always also a shape and a word: a tooth for the pack, a roof for the village, a bell for those who play alone.

## Screen by screen

| Screen | What you see | What you do | What it feels like |
| :--- | :--- | :--- | :--- |
| **Menu** | Your own puppet; the shadow it casts is a wolf's | Open, join or practice. Changing your puppet happens on the puppet. An invitation link shows only Join. | Curiosity |
| **Lobby** | Puppets step up to the cloth as people join. Ready ones stand upright, others lean away. | Invite, get ready, begin. Roles and house rules open as sheets; guests see them read-only. | Anticipation |
| **Role reveal** | An opaque leather card before the lamp | Hold to see the painting, let go to hide it. A button does the same without holding. | A private jolt |
| **Night** | The lamp turns cold and blue | Touch a puppet. One sentence says what your role does. Sleepers keep the puzzle, on the same stage. | Isolation |
| **Dawn** | Rose light; whoever died lies on the stage | Read one headline per death, skip any time | Relief or loss |
| **Hunter** | All light goes to one falling puppet | The Hunter picks a target, everyone else watches | Shock |
| **Day** | The whole village, the dead at the edge without color | Touch a puppet for private marks and notes. Chat is a drawer. With "same room" on, the screen dims and says: talk. | Suspicion |
| **Voting** | The same puppets, closer | Touch one; the lamp swings to them. Votes show as rods held against the target only if the room's votes are open. | Responsibility |
| **End** | The cloth is lifted, and all puppets show their paintings | Rematch at the bottom at once. The story of the match is above, night by night. | Recognition |
| **Spectator** | The stage without the edge's actions | Watch | A seat in the audience |

Role-specific nights differ in words, in a small prop next to the text and in what happens after the choice:

| Role | Prop | After the choice |
| :--- | :--- | :--- |
| Werewolf, Shadow Wolf, Dream Wolf once awake | Tooth | The puppet chosen stays lit; the choice can change until dawn, as today |
| Seer, Sorceress | Lamp | The answer in a sentence |
| Doctor, Bodyguard | Bowl, shield | The puppet stands inside a chalk circle |
| Witch | Two bottles, empty ones lying down | The bottle used tips over |
| Cupid | Red thread | Thread between two puppets |
| Hunter, Mayor, Medium, Jester, Survivor, Villager, helpers of the pack | None | Sleep and the puzzle |

## What I would change in the brief

| Brief | Decision | Reason |
| :--- | :--- | :--- |
| Blood Moon Chronicles as the start | Replace | Good paintings, but the most common look in the genre |
| Distinctive night screens per role (15), faction effects at reveal (13) | Limit | Light, color and sound around a table give roles away. See rule 4. |
| Ambience on every phone (20) | One phone per room | Several phones playing the same loop sound broken. It joins the existing narrator switch as "this phone plays the sound". |
| Illustrated portraits (12) | Puppets from parts | Work at small sizes, cost almost nothing to load, need no database change |
| Foil, wax seals, paper, engraved frames (13) | Reject | Belong to a card shop, not to this stage. Leather and light are enough. |
| About 17 primitives (8) | Seven | Stage, Apron, Hud, Puppet, SecretCard, Button, Sheet cover all screens |
| `PhaseAtmosphere`, `SceneDirector`, `MotionProvider` and others (14, 27) | Reject | The phase is already in `room.status`. One attribute on the stage and CSS do the job. |
| Audio, motion and atmosphere as a late milestone (28) | Spread | They carry the direction, so the slice must have them. Leaks through sound get fixed first. |
| Nine design documents (32) | Three now | The rest would describe things that do not exist yet. Design system and motion rules follow with PX-01. |

## Known weaknesses

- With 16 players at 320 px, puppets shrink to heads and long names are cut. The full name must appear in the text when chosen. A room that size may need scrolling at that width.
- The prototype's figures are stand-ins drawn in code. Final puppets need more character in hands, posture and clothing.
- The painted card on the warm cloth is a deliberate break in style. If it looks like a mistake in the slice, the painting gets a lamplit color treatment.
- Rakkas has one weight, so it can only be used large.
