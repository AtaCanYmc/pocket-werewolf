import { NightAction, Player } from '@/types/game';

/** Whether the wolves killed the player whom a ghost expected. Everyone learns this at dawn. */
export const foresawVictim = (guess: NightAction, players: Player[]): boolean =>
  guess.action_type === 'ghost_victim'
  && players.some(p => p.id === guess.target_id && p.death_reason === 'night_kill' && p.death_round === guess.round);

/** How often a ghost was right, once the game is over and shows every role. */
export function rightGuesses(ghost: Player, nightActions: NightAction[], players: Player[]): number {
  return nightActions.filter(guess => {
    if (guess.actor_id !== ghost.id) return false;
    if (foresawVictim(guess, players)) return true;
    // The wolves' side knows its own, and whoever an Alpha Wolf turned may have become evil only later
    return guess.action_type === 'ghost_suspect' && ghost.team !== 'evil'
      && players.some(p => p.id === guess.target_id && p.team === 'evil' && !p.turned_from);
  }).length;
}
