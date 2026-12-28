import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PlayerView, Room } from '@/types/game';
import { createTestDb, TestDb, userId } from './testDb';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); }, 30_000);
afterAll(async () => { await t.db.close(); });

const deck = (roles: string[]) => JSON.stringify(roles.map(role => ({ role, count: 1 })));

async function createRoom(host: string, settings: Record<string, unknown> = {}, isAi = false) {
  const { room } = await t.rpc<{ room: Room }>(
    host, 'create_room', 'Host', '🐺', deck(['Werewolf', 'Seer', 'Villager', 'Villager']), JSON.stringify(settings), null, isAi
  );
  return room;
}

describe('AI marked seats', () => {
  it('blocks AI joins by default until the host turns allowAi on', async () => {
    const room = await createRoom(userId(1));
    await expect(
      t.rpc(userId(2), 'join_room', room.code, 'Claude', '🔮', null, false, true)
    ).rejects.toThrow('AI players are not allowed in this room.');

    await t.rpc(userId(1), 'update_settings', room.id, JSON.stringify({ allowAi: true }));
    const joined = await t.rpc<{ player: { is_ai: boolean } }>(
      userId(2), 'join_room', room.code, 'Claude', '🔮', null, false, true
    );
    expect(joined.player.is_ai).toBe(true);

    // Everyone in the room sees is_ai = true
    const hostView = await t.rpc<PlayerView>(userId(1), 'get_player_view', room.id);
    expect(hostView.players.find(p => p.name === 'Claude')?.is_ai).toBe(true);
    expect(hostView.players.find(p => p.name === 'Host')?.is_ai).toBe(false);
  });

  it('enforces a maximum of 4 AI players per room', async () => {
    const room = await createRoom(userId(1), { allowAi: true });
    for (let i = 2; i <= 5; i++) {
      await t.rpc(userId(i), 'join_room', room.code, `AI-${i}`, '🔮', null, false, true);
    }
    await expect(
      t.rpc(userId(6), 'join_room', room.code, 'AI-6', '🔮', null, false, true)
    ).rejects.toThrow('This room already has the maximum number of AI players.');
  });

  it('marks host as AI and enables allowAi when create_room is called with p_is_ai', async () => {
    const room = await createRoom(userId(1), {}, true);
    expect(room.settings.allowAi).toBe(true);
    const view = await t.rpc<PlayerView>(userId(1), 'get_player_view', room.id);
    expect(view.players[0].is_ai).toBe(true);

    // Another AI can join immediately
    const second = await t.rpc<{ player: { is_ai: boolean } }>(
      userId(2), 'join_room', room.code, 'Model2', '🔮', null, false, true
    );
    expect(second.player.is_ai).toBe(true);
  });

  it('replaces a silent AI with a bot during a running game, but not in the lobby', async () => {
    const room = await createRoom(userId(1), { allowAi: true, calmFirstNight: true });
    await t.rpc(userId(2), 'join_room', room.code, 'Claude', '🔮', null, false, true);
    await t.rpc(userId(2), 'set_ready', room.id, true);
    await t.rpc(userId(2), 'heartbeat', room.id);

    // Age AI heartbeat past 25 seconds while still in lobby -> must NOT be replaced
    await t.db.exec(`RESET ROLE; UPDATE private.player_heartbeats SET seen_at = clock_timestamp() - INTERVAL '30 seconds'; SET ROLE authenticated;`);
    await t.rpc(userId(1), 'heartbeat', room.id);
    const lobbyView = await t.rpc<PlayerView>(userId(1), 'get_player_view', room.id);
    const lobbyAi = lobbyView.players.find(p => p.name === 'Claude')!;
    expect(lobbyAi.is_ai).toBe(true);
    expect(lobbyAi.is_bot).toBe(false);
    expect(lobbyAi.is_away).toBe(true);

    // Start the game and advance to night
    await t.rpc(userId(1), 'add_bots', room.id, 2);
    await t.rpc(userId(1), 'start_game', room.id);
    await t.rpc(userId(1), 'advance_phase', room.id, 'role_reveal');

    // Host heartbeat detects silent AI during running game -> bot takes over automatically
    await t.rpc(userId(1), 'heartbeat', room.id);
    const nightView = await t.rpc<PlayerView>(userId(1), 'get_player_view', room.id);
    const replaced = nightView.players.find(p => p.id === lobbyAi.id)!;
    expect(replaced.is_bot).toBe(true);
    expect(replaced.is_ai).toBe(false);
    expect(nightView.logs.some(l => l.event?.key === 'botTookOver' && l.event?.player === 'Claude')).toBe(true);
  });

  it('prefers a human over an AI when the host leaves', async () => {
    const room = await createRoom(userId(1), { allowAi: true });
    // AI joins BEFORE second human
    await t.rpc(userId(2), 'join_room', room.code, 'Claude', '🔮', null, false, true);
    await t.rpc(userId(3), 'join_room', room.code, 'Bora', '🦊');

    await t.rpc(userId(1), 'leave_room', room.id);
    const view = await t.rpc<PlayerView>(userId(3), 'get_player_view', room.id);
    expect(view.players.find(p => p.name === 'Bora')?.is_host).toBe(true);
    expect(view.players.find(p => p.name === 'Claude')?.is_host).toBe(false);
  });
});
