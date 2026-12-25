import { haveSameRules } from '@/config/houseRules';
import { RoleDeckItem, RoleId, RoomSettings } from '@/types/game';
import { isSameDeck } from '@/utils/savedDecks';

/** A ready-made evening. Its name and story are under `scenarios` in the translations. */
export interface Scenario {
  id: string;
  deck: RoleDeckItem[];
  /** Everything else is as usual */
  rules: RoomSettings;
}

const deckOf = (counts: Partial<Record<RoleId, number>>): RoleDeckItem[] =>
  Object.entries(counts).map(([role, count]) => ({ role: role as RoleId, count }));

/** Chosen from games between normal bots, in which the village won 40 to 60 percent. */
export const SCENARIOS: Scenario[] = [
  { id: 'fair', deck: deckOf({ Werewolf: 1, KnowingMinion: 1, Seer: 1, Mayor: 1, Jester: 1, Villager: 1 }), rules: { mode: 'one_night' } },
  { id: 'first', deck: deckOf({ Werewolf: 2, Seer: 1, Doctor: 1, Hunter: 1, Villager: 2 }), rules: { calmFirstNight: true, runoffVote: true } },
  { id: 'winter', deck: deckOf({ Werewolf: 2, Sorceress: 1, Seer: 1, Bodyguard: 1, Witch: 1, Hunter: 1, Villager: 2 }), rules: { nightEvents: true } },
  { id: 'love', deck: deckOf({ Werewolf: 2, Cupid: 1, Seer: 1, Hunter: 1, Witch: 1, Survivor: 1, Villager: 2 }), rules: { runoffVote: true } },
  { id: 'killer', deck: deckOf({ Werewolf: 2, SerialKiller: 1, Seer: 1, Jailer: 1, Doctor: 1, Hunter: 1, Mayor: 1, Villager: 2 }), rules: { villageEvents: true } },
  {
    id: 'pack',
    deck: deckOf({ AlphaWolf: 1, Werewolf: 2, WhiteWolf: 1, Seer: 1, Mayor: 1, Witch: 1, Jailer: 1, Medium: 1, Villager: 3 }),
    rules: { villageEvents: true, nightEvents: true }
  }
];

export const scenarioOf = (deck: RoleDeckItem[] = [], settings?: RoomSettings): Scenario | undefined =>
  SCENARIOS.find(scenario => isSameDeck(scenario.deck, deck) && haveSameRules(scenario.rules, settings));
