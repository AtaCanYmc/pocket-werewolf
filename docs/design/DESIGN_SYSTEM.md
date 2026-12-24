# Design system: Woodcut

The code is in `src/woodcut/`. The reasons are in [CREATIVE_DIRECTION.md](./CREATIVE_DIRECTION.md). No screen uses it yet: the first ones follow in PX-02.

![The page by day and at night, with players to choose from](./prototypes/px01-woodcut.webp)

## Parts

| Part | Job |
| :--- | :--- |
| `Page` | A screen: content that can scroll, and `actions` that stay at the bottom. `phase` sets day or night. |
| `Head` | A player as everyone sees them. Hidden from screen readers, so always show the name next to it. |
| `.woodcut-title` | The one title of a screen, in Grenze Gotisch |
| `.woodcut-line` | A player to choose. `aria-pressed` sets the mark. |
| `.woodcut-button` | An action, 56 px high. `data-main` marks the most important one; a disabled one gets a dashed border. |

## Colors

Colors are CSS variables on `.woodcut`: `--ink`, `--paper`, `--red` and `--on-red`. `data-phase` inverts them in the menu, at role reveal, at night and for the Hunter. The theme setting does not change them. Text reaches a contrast of 9.5 by day and 12.1 at night.

## Rules that protect the secret

- A head gets public facts one by one, never a player object. `tests/components/Head.test.tsx` checks this.
- No headwear, pattern or face may resemble a role.
- At night a chosen line gets a mark but no color.
- Every tap at night calls `nightFeedback()`, which takes no arguments. `tests/components/nightFeedback.test.tsx` plays all roles.

## Sound

The bell, the gong and the ending belong to the room, so one phone plays them: the host's, unless a player changes "Sound for the room" in the settings. The narrator has its own switch. A tap sounds on the player's own phone.

## Fonts

Grenze Gotisch and Atkinson Hyperlegible, both under the SIL Open Font License (`public/licenses/`), taken from Google Fonts and hosted with the app.
