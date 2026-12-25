import { RoleId } from '@/types/game';

/**
 * How a role fared in 14,376 Classic games between normal bots, in percent, with balanced
 * decks for 7 to 12 players. Written by scripts/simulate-roles.mjs. Someone whom an Alpha
 * Wolf turned counts for the role they were dealt.
 */
export const ROLE_FIGURES: Record<RoleId, { wins: number; survives: number; firstNight: number }> = {
  Werewolf: { wins: 42, survives: 39, firstNight: 3 },
  Villager: { wins: 47, survives: 37, firstNight: 10 },
  Seer: { wins: 48, survives: 38, firstNight: 12 },
  Doctor: { wins: 48, survives: 41, firstNight: 9 },
  Witch: { wins: 48, survives: 46, firstNight: 2 },
  Hunter: { wins: 47, survives: 39, firstNight: 10 },
  Sorceress: { wins: 45, survives: 29, firstNight: 9 },
  BlindMinion: { wins: 43, survives: 27, firstNight: 10 },
  KnowingMinion: { wins: 42, survives: 25, firstNight: 9 },
  DreamWolf: { wins: 45, survives: 30, firstNight: 8 },
  ShadowWolf: { wins: 42, survives: 39, firstNight: 3 },
  AlphaWolf: { wins: 48, survives: 43, firstNight: 2 },
  WhiteWolf: { wins: 33, survives: 36, firstNight: 3 },
  Jester: { wins: 27, survives: 36, firstNight: 10 },
  Survivor: { wins: 34, survives: 36, firstNight: 12 },
  Bodyguard: { wins: 46, survives: 25, firstNight: 17 },
  Mayor: { wins: 47, survives: 39, firstNight: 11 },
  Medium: { wins: 46, survives: 38, firstNight: 10 },
  Cupid: { wins: 46, survives: 37, firstNight: 11 },
  SerialKiller: { wins: 28, survives: 30, firstNight: 10 },
  Jailer: { wins: 47, survives: 38, firstNight: 10 }
};
