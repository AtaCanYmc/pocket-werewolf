# Playable Roles

Pocket Werewolf includes 11 roles defined in `src/types/game.ts` (`RoleId`) and configured in `src/config/roles.ts`.

## Good Team (`good`)

| Role | ID | Night Action | Ability |
| :--- | :--- | :--- | :--- |
| **Villager** | `Villager` | No | Sleeps at night. Participates in day discussions and voting to eliminate werewolves. |
| **Seer** | `Seer` | Yes (`seer_inspect`) | Inspects one living player each night to learn whether they are Good or Evil. |
| **Doctor** | `Doctor` | Yes (`doctor_heal`) | Protects one living player each night from werewolf attacks. Self-protection is controlled by the `allowSelfProtect` room setting. |
| **Witch** | `Witch` | Yes (`witch_heal`, `witch_kill`) | Holds two one-time potions per game: a Save Potion to rescue the werewolf target and a Poison Potion to eliminate a player. |
| **Hunter** | `Hunter` | On death (`hunter_shot`) | When killed at night or lynched during voting, triggers the `hunter_shot` phase to shoot one living player or pass. |

## Evil Team (`evil`)

| Role | ID | Night Action | Ability |
| :--- | :--- | :--- | :--- |
| **Werewolf** | `Werewolf` | Yes (`werewolf_kill`) | Coordinates in private Werewolf night chat and votes on one victim each night. |
| **Sorceress** | `Sorceress` | Yes (`sorceress_inspect`) | Allies with the werewolves. Inspects one living player each night to learn whether they are the Seer. |
| **Blind Minion** | `BlindMinion` | No | Wins with the evil team, but does not wake at night and does not know who the werewolves are. |
| **Knowing Minion** | `KnowingMinion` | No | Wins with the evil team and sees the list of werewolves during `role_reveal`, without waking at night. |
| **Dream Wolf** | `DreamWolf` | Conditional (`werewolf_kill`) | Counts as evil, but sleeps at night until at least one regular `Werewolf` dies, then joins the werewolf pack. |

## Independent (`neutral`)

| Role | ID | Night Action | Ability |
| :--- | :--- | :--- | :--- |
| **Jester** | `Jester` | No | Wins alone, and ends the game, when executed by the village's vote. Dying in any other way wins nothing. The Seer sees that the Jester is not on the side of the wolves. |

A living Jester counts among the players the evil team has to match in number, but does not keep the village from winning.
