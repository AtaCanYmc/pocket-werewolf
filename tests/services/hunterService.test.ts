import { describe, it, expect } from 'vitest';
import { findDyingHunter } from '@/services/hunterService';
import { checkWinCondition } from '@/services/winCondition';
import { Player } from '@/types/game';

const makePlayer = (id: string, role: Player['role'], team: Player['team'], is_alive = true): Player => ({
  id,
  room_id: 'room-1',
  session_id: `sess-${id}`,
  name: `Player ${id}`,
  avatar: '🐺',
  is_host: false,
  is_ready: true,
  is_alive,
  is_revealed: false,
  role,
  team,
  death_reason: null,
  death_round: null
});

describe('hunterService', () => {
  it('findDyingHunter returns the Hunter when included in deadPlayerIds', () => {
    const players: Player[] = [
      makePlayer('p1', 'Werewolf', 'evil'),
      makePlayer('p2', 'Hunter', 'good'),
      makePlayer('p3', 'Villager', 'good')
    ];

    const result = findDyingHunter(players, ['p2']);
    expect(result?.id).toBe('p2');
  });

  it('findDyingHunter returns null when no Hunter is in deadPlayerIds', () => {
    const players: Player[] = [
      makePlayer('p1', 'Werewolf', 'evil'),
      makePlayer('p2', 'Hunter', 'good'),
      makePlayer('p3', 'Villager', 'good')
    ];

    expect(findDyingHunter(players, ['p3'])).toBeNull();
    expect(findDyingHunter(players, [])).toBeNull();
  });

  it('checkWinCondition reflects good victory when Hunter shoots the last Werewolf', () => {
    const playersAfterShot: Player[] = [
      makePlayer('p1', 'Werewolf', 'evil', false),
      makePlayer('p2', 'Hunter', 'good', false),
      makePlayer('p3', 'Villager', 'good', true)
    ];

    expect(checkWinCondition(playersAfterShot)).toBe('good');
  });
});
