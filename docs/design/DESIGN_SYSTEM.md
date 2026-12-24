# Design system: Shadow Play

The code is in `src/stage/`. The reasons are in [CREATIVE_DIRECTION.md](./CREATIVE_DIRECTION.md). No screen uses it yet: the first ones follow in PX-02.

![The stage in the lobby, at night and at dawn, with a dark and a light edge](./prototypes/px01-stage.webp)

## Parts

| Part | Job |
| :--- | :--- |
| `Stage` | The cloth above, the wooden edge below. `phase` sets the light. |
| `Puppet` | A player as everyone sees them. Hidden from screen readers, so always show the name next to it. |
| `.stage-cast` | Places puppets. Set `--columns` and `--rows`, and all rows fit on the cloth. |
| `.stage-title` | The one line in Rakkas on a screen |
| `.stage-button` | An action, 56 px high. `data-main` marks the most important one. |

## Colors

Colors are CSS variables on `.stage`, and `data-phase` changes them: `--cloth`, `--edge`, `--figure`, `--wood`, `--wood-raised`, `--ink`, `--madder`. The light theme changes the wood and the ink only; the cloth is lit in both. Text reaches a contrast of at least 7 to 1 on its background.

## Rules that protect the secret

- A puppet gets public facts one by one, never a player object. `tests/components/Puppet.test.tsx` checks this.
- No headwear, coat or color may resemble a role. Red is left out of the dyes, because it marks a choice.
- The light of the night is the same for every role.
- Every tap at night calls `nightFeedback()`, which takes no arguments. `tests/components/nightFeedback.test.tsx` plays all roles.

## Sound

The bell, the gong and the ending belong to the room, so one phone plays them: the host's, unless a player changes "Sound for the room" in the settings. The narrator has its own switch. A tap sounds on the player's own phone.

## Fonts

Rakkas and Alegreya Sans, both under the SIL Open Font License (`public/licenses/`), taken from Google Fonts and hosted with the app.
