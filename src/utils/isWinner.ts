import { ROLES } from '@/config/roles';
import type { Player, WinnerTeam } from '@/types/game';

/** Whether this player is among the winners of a finished game. private.count_game() in the database decides the same. */
export function isWinner(player: Pick<Player, 'role' | 'is_alive' | 'death_reason'>, winner: WinnerTeam): boolean {
  if (winner === 'jester') return player.role === 'Jester' && player.death_reason === 'lynched';
  if (winner === 'serial_killer') return player.role === 'SerialKiller' && player.is_alive;
  // Never wins with the pack
  if (player.role === 'WhiteWolf') return winner === 'white_wolf' && player.is_alive;
  // The Survivor shares the win of whichever side it is
  if (player.role === 'Survivor') return player.is_alive && (winner === 'good' || winner === 'evil');
  return winner !== null && player.role !== null && ROLES[player.role]?.team === winner;
}
