import { RoomSettings } from '@/types/game';

type RuleKey = 'revealRoleOnDeath' | 'allowSelfProtect' | 'anonymousVoting' | 'calmFirstNight' | 'runoffVote' | 'lastWord' | 'trial' | 'speakingTurns' | 'middleCards' | 'villageEvents' | 'nightEvents';

/** What a host can turn on or off. `text` is a key under `lobby`. */
export const HOUSE_RULES: { key: RuleKey; text: string; byDefault: boolean }[] = [
  { key: 'revealRoleOnDeath', text: 'settingRevealRole', byDefault: true },
  { key: 'allowSelfProtect', text: 'settingSelfProtect', byDefault: true },
  { key: 'anonymousVoting', text: 'settingAnonVoting', byDefault: false },
  { key: 'calmFirstNight', text: 'settingCalmNight', byDefault: false },
  { key: 'runoffVote', text: 'settingRunoff', byDefault: false },
  { key: 'lastWord', text: 'settingLastWord', byDefault: false },
  { key: 'trial', text: 'settingTrial', byDefault: false },
  { key: 'speakingTurns', text: 'settingTurns', byDefault: false },
  { key: 'middleCards', text: 'settingMiddle', byDefault: false },
  { key: 'villageEvents', text: 'settingEvents', byDefault: false },
  { key: 'nightEvents', text: 'settingNightEvents', byDefault: false }
];

/** The mode and the house rules of a game, without its phase times, its bots and what is going on in it. */
export type GameRules = Required<Pick<RoomSettings, RuleKey | 'mode'>>;

export function rulesOf(settings: RoomSettings = {}): GameRules {
  const rules = Object.fromEntries(HOUSE_RULES.map(({ key, byDefault }) => [key, settings[key] ?? byDefault]));
  return { ...rules, mode: settings.mode ?? 'classic' } as GameRules;
}

/** How many roles the deck needs beyond one for each player. */
export const middleCount = (settings?: RoomSettings): number =>
  settings?.mode === 'one_night' && settings.middleCards ? 3 : 0;

export const haveSameRules = (a?: RoomSettings, b?: RoomSettings): boolean => {
  const [one, two] = [rulesOf(a), rulesOf(b)];
  return one.mode === two.mode && HOUSE_RULES.every(({ key }) => one[key] === two[key]);
};
