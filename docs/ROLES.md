# Playable Roles

Pocket Werewolf includes 21 roles defined in `src/types/game.ts` (`RoleId`) and configured in `src/config/roles.ts`.

## Good Team (`good`)

| Role | ID | Night Action | Ability |
| :--- | :--- | :--- | :--- |
| **Villager** | `Villager` | No | Sleeps at night. Participates in day discussions and voting to eliminate werewolves. |
| **Seer** | `Seer` | Yes (`seer_inspect`) | Inspects one living player each night to learn whether they are on the side of the wolves. |
| **Doctor** | `Doctor` | Yes (`doctor_heal`) | Protects one living player each night from the pack and the Serial Killer. Self-protection is controlled by the `allowSelfProtect` room setting. |
| **Bodyguard** | `Bodyguard` | Yes (`bodyguard_guard`) | Guards one other living player each night. If the pack or the Serial Killer attacks that player, the Bodyguard dies instead, unless the Doctor heals either of them. Does not stop the Witch's poison. |
| **Witch** | `Witch` | Yes (`witch_heal`, `witch_kill`) | Holds two one-time potions per game: a Save Potion to rescue the werewolf target and a Poison Potion to eliminate a player. |
| **Hunter** | `Hunter` | On death (`hunter_shot`) | When killed at night or lynched during voting, triggers the `hunter_shot` phase to shoot one living player or pass. |
| **Mayor** | `Mayor` | No | Can come forward once, during the day. From then on everyone knows the role, and the Mayor's vote and pass count twice. |
| **Medium** | `Medium` | No | Reads what the dead write to each other in the chat, but cannot answer them. Dead bots do not write, so the role needs people. |
| **Jailer** | `Jailer` | By day (`jail`) | Chooses another living player during the day or the vote, who spends the coming night in jail. The prisoner cannot act that night or write to the pack, and nobody can kill them, not even with poison or the last shot of a Hunter who dies that night; a broken heart still can. Learns it when night falls, but not who the Jailer is. Nobody is held two nights in a row by the same Jailer, and a Jailer who dies before the night holds nobody. Classic games only. |
| **Cupid** | `Cupid` | First night (`cupid_link`) | Links two living players, who may be on different sides and may include Cupid. They learn it at dawn, but not each other's role. When one of them dies, the other dies of a broken heart. A Hunter who dies this way still shoots. Lovers win and lose with their own side. |

## Evil Team (`evil`)

| Role | ID | Night Action | Ability |
| :--- | :--- | :--- | :--- |
| **Werewolf** | `Werewolf` | Yes (`werewolf_kill`) | Coordinates in private Werewolf night chat and votes on one victim each night. |
| **Sorceress** | `Sorceress` | Yes (`sorceress_inspect`) | Allies with the werewolves. Inspects one living player each night to learn whether they are the Seer. |
| **Blind Minion** | `BlindMinion` | No | Wins with the evil team, but does not wake at night and does not know who the werewolves are. |
| **Knowing Minion** | `KnowingMinion` | No | Wins with the evil team and sees the list of werewolves during `role_reveal`, without waking at night. |
| **Dream Wolf** | `DreamWolf` | Conditional (`werewolf_kill`) | Counts as evil, but sleeps at night until at least one `Werewolf`, `ShadowWolf` or `AlphaWolf` dies, then joins the werewolf pack. |
| **White Wolf** | `WhiteWolf` | Yes (`werewolf_kill`, `white_kill`) | Hunts with the pack, and can also kill another wolf every second night, starting with night 2. Wins only alone, as one of the last two alive, never with the evil team. The pack and the Knowing Minion see an ordinary Werewolf. The Doctor and the Bodyguard can stop both attacks. It cannot choose a Dream Wolf as the second victim, because it does not know who that is. Classic games only. |
| **Alpha Wolf** | `AlphaWolf` | Yes (`werewolf_kill`, `alpha_turn`) | Hunts with the pack. Once per game, can turn the victim of the pack into a `Werewolf` instead of killing them. The victim loses their old role, learns it at dawn and wins with the evil team; the village only sees that nobody died. If the victim is healed or guarded, or the pack attacks someone else, nobody is turned and the ability is kept. A Mayor who has come forward cannot be turned. |
| **Shadow Wolf** | `ShadowWolf` | Yes (`werewolf_kill`) | Hunts with the pack. A Seer who inspects it is told that it is not on the wolves' side. |

## Independent (`neutral`)

| Role | ID | Night Action | Ability |
| :--- | :--- | :--- | :--- |
| **Jester** | `Jester` | No | Wins alone, and ends the game, when executed by the village's vote. Dying in any other way wins nothing. The Seer sees that the Jester is not on the side of the wolves. |
| **Survivor** | `Survivor` | No | Wins along with the village or the evil team by being alive when the game ends. Wins nothing when the Jester or the Serial Killer wins alone. The Seer sees that the Survivor is not on the side of the wolves. |
| **Serial Killer** | `SerialKiller` | Yes (`serial_kill`) | Kills one other living player each night, besides the victim of the pack. Wins alone as one of the last two alive. The Seer sees that the Serial Killer is not on the side of the wolves. Classic games only. |

A living Jester or Survivor counts among the players the evil team has to match in number, but does not keep the village from winning. A living Serial Killer or White Wolf keeps both sides from winning.

## Who wins

- **The village** wins when no evil player and no Serial Killer is left alive. That includes the minions and the Sorceress, not only the wolves.
- **The evil team** wins when its living players equal or outnumber everyone else and neither a Serial Killer nor a White Wolf is left.
- **The Jester** wins alone when the village's vote executes them.
- **The Serial Killer** wins alone when at most one other player is left alive. Several of them win together once they are half of the living.
- **The White Wolf** wins in the same way, but not while a Serial Killer lives.
- **The Survivor** shares the win of the village or the evil team if still alive.
- **Nobody** wins if no one survives, or if a Serial Killer and a White Wolf who are lovers are the last two.

A tied vote executes nobody. Once three rounds have passed without a death, a lot breaks the tie, because the same tie could come back forever.

### One Night mode

The host can pick One Night in the lobby. The night works as usual, then the village gets a single vote:

- **The village** wins if an evil player dies, by the vote, the Witch's poison or the Hunter's shot. One is enough, and a minion counts. An evil player whom the pack kills by mistake does not count, but one who dies of a broken heart does.
- **The evil team** wins if that does not happen.
- **The Jester** and **the Survivor** win as usual.

A Dream Wolf sleeps through the only night. The Serial Killer, the Jailer and the White Wolf need more than one, so the game does not start with any of them in the deck.

### House rules

Two switches in the lobby, both off at first:

- **Quiet first night:** Neither the wolves nor a Serial Killer can kill in the first night. The Witch's poison still works. It changes nothing in One Night.
- **Second vote:** After a tie between suspects, everyone votes once more, only between those who were tied, with the full time. If that is a tie too, nobody is executed.
- **Last word:** Whom the village condemns may write one sentence before the execution. They have the time of a vote, at most 45 seconds, and the host can end it earlier. A bot says nothing.
- **Trial:** Instead of the vote, the village holds court. Everyone accuses a player or nobody, and an accusation needs a second voice. The accused then has 30 seconds to speak, and the host can end this earlier. After that everyone else judges, and more votes for guilty than for innocent mean execution. After an acquittal the village can put one more player on trial that day, but not the same one. Accusations are open even if votes are anonymous, and the verdict is not. There is no trial in One Night, with two players left, or once nobody has died for three rounds: then the usual vote decides. The village event in which passes do not count is left out.
- **A turn for everyone:** By day the living speak one by one, each for 45 seconds, also in a game without time limits. Another player begins each day. The speaker can finish earlier, and the host can go on to the next one or open the vote at any time. After the last turn everybody may talk, and the day gets its usual time. Bots do not speak, and the turn of a player who leaves ends.
- **Cards in the middle:** Only in One Night. The deck needs three more roles than there are players, and three random ones stay in the middle until the game is over. If no evil player was dealt, the village wins by executing nobody; if it executes someone, nobody wins, except for a Jester. Otherwise the usual rules apply.

### Village events

The host can turn on village events. Every day then begins with one of these rules, never the same one twice in a row:

- **Decree:** An execution needs the votes of more than half of the living. A known Mayor counts as two.
- **Fury:** Passes do not count.
- **Fate:** A tie between suspects is broken by lot. Passes that tie with the top suspect still stop the execution.

### Night events

A second option changes the nights, from the second one on. Everyone sees the rule of the night, and it changes only how the night ends, so nobody's page looks different from the others:

- **Holy night:** Neither the wolves nor a Serial Killer can kill. The Witch's poison still works.
- **Blood moon:** Nobody can be healed. The Witch keeps her potion, and a Bodyguard still steps in.
- **Snow:** In the morning the village learns how many players on the wolves' side still live.

In about 20,000 bot games these rules helped the village by 2 to 5 percentage points. One Night has no second night, so they change nothing there.

The win rates below and the lobby's verdict on a deck were measured without house rules, village events or night events.

## Ready-made decks

| Players | Deck | Village wins | In One Night |
| ---: | :--- | ---: | ---: |
| 4 | Werewolf, Doctor, Seer, Villager | 47% | 47% |
| 6 | Werewolf, Blind Minion, Doctor, Seer, 2 Villagers | 41% | 45% |
| 8 | 2 Werewolves, Doctor, Seer, Witch, Hunter, 2 Villagers | 55% | 34% |
| 10 | 2 Werewolves, Knowing Minion, Doctor, Seer, Witch, Hunter, 3 Villagers | 56% | 39% |

The last two columns come from 300 simulated games per deck and mode with normal bots in every seat. With hard bots the village won 4 to 6 points more often in decks of 6, 8 and 10. People talk and bluff, so expect other results at a real table.

A new room starts with a deck that follows the table: it changes when someone joins or leaves, until the host chooses a deck or changes a role. `tableDeck()` in `src/utils/deckBalance.ts` builds it from the Werewolf, the two Minions, the Seer, Doctor, Hunter, Witch, Bodyguard, Mayor and Villagers. A room opened from a shared deck keeps that deck.

The lobby judges any deck of 4 to 14 cards the same way: `scripts/simulate-decks.mjs` plays tens of thousands of games with random decks and fits a weight for each role and mode, which `src/utils/deckBalance.ts` holds. A deck counts as balanced when the village would win 35% to 65% of these games. For decks that the fit did not see, the predicted win rate is usually within two points of the actual one. After a rule change, run `node scripts/simulate-decks.mjs 60 classic` and the same with `one_night` (Node 22.18 or newer) and copy the weights over.

The role guide in the app shows how often each role wins, lives to the end and dies in the first night. `scripts/simulate-roles.mjs` measures that and writes `src/config/roleFigures.ts`; run it again after a change to a role or to the bots.

### Ready-made evenings

The list of roles also has six scenarios. Each sets the deck and all house rules in one tap. The village's share of wins comes from about 1,450 games each between normal bots:

| Evening | Players | Rules | Village wins |
| :--- | ---: | :--- | ---: |
| Fair Night | 6 | One Night | 44% |
| The First Evening | 7 | Quiet first night, second vote | 56% |
| A Hard Winter | 9 | Night events | 47% |
| Forbidden Love | 9 | Second vote | 58% |
| The Killer Among Us | 10 | Village events | 40% |
| A Divided Pack | 12 | Village and night events | 57% |

No deck in the first table has the Bodyguard, Jailer, Mayor, Medium, Cupid, Jester, Survivor, Serial Killer, Sorceress, Dream Wolf, Shadow Wolf, Alpha Wolf or White Wolf. The host can add them in the lobby. **Share this deck** in the list of roles makes a link that opens the menu with the same deck, and with its name if the host has saved it. Putting the Bodyguard, the Mayor or both in place of Villagers in the 8-player deck changed the village's win rate by about one point in 300 simulated games each. In about 6,000 simulated games with a Serial Killer and random decks, the Serial Killer won 30%, the wolves 41% and the village 23%. The Alpha Wolf is the strongest of the wolves in a Classic game: its fitted weight is about one and a half times that of a Werewolf. In random decks with a White Wolf it won 44% of the bot games, the village 29% and the pack 15%, so it suits large tables best. The lobby's verdict counts its wins as wins of the wolves.
