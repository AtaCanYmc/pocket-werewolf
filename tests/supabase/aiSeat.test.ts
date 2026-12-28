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

  it('skips other silent AIs when handing host over during silent AI replacement', async () => {
    const room = await createRoom(userId(1), { calmFirstNight: true }, true);
    await t.rpc(userId(2), 'join_room', room.code, 'Silent2', '🔮', null, false, true);
    await t.rpc(userId(3), 'join_room', room.code, 'Active3', '🔮', null, false, true);
    await t.rpc(userId(2), 'set_ready', room.id, true);
    await t.rpc(userId(3), 'set_ready', room.id, true);
    await t.rpc(userId(1), 'add_bots', room.id, 1);
    await t.rpc(userId(1), 'start_game', room.id);
    await t.rpc(userId(1), 'advance_phase', room.id, 'role_reveal');

    // Age AI 1 (host) and AI 2 past 25s; keep AI 3 active
    await t.rpc(userId(1), 'heartbeat', room.id);
    await t.rpc(userId(2), 'heartbeat', room.id);
    await t.db.exec(`RESET ROLE; UPDATE private.player_heartbeats SET seen_at = clock_timestamp() - INTERVAL '30 seconds'; SET ROLE authenticated;`);

    // Active AI 3 sends heartbeat -> AI 1 and AI 2 become bots, Active3 becomes host
    await t.rpc(userId(3), 'heartbeat', room.id);
    const view = await t.rpc<PlayerView>(userId(3), 'get_player_view', room.id);
    expect(view.players.find(p => p.name === 'Host')?.is_bot).toBe(true);
    expect(view.players.find(p => p.name === 'Silent2')?.is_bot).toBe(true);
    expect(view.players.find(p => p.name === 'Active3')?.is_host).toBe(true);
  });

  it('does not immediately expire a newly opened phase after replacing a silent AI in expire_phase', async () => {
    const { room } = await t.rpc<{ room: Room }>(
      userId(1), 'create_room', 'Host', '🐺',
      JSON.stringify([{ role: 'Werewolf', count: 2 }, { role: 'Villager', count: 5 }]),
      JSON.stringify({ allowAi: true, calmFirstNight: true, nightDuration: 45, votingDuration: 45 }),
      null, false
    );
    await t.rpc(userId(2), 'join_room', room.code, 'Claude', '🔮', null, false, true);
    await t.rpc(userId(2), 'set_ready', room.id, true);
    await t.rpc(userId(1), 'add_bots', room.id, 5);
    await t.rpc(userId(1), 'start_game', room.id);
    await t.rpc(userId(2), 'heartbeat', room.id);
    const view = await t.rpc<PlayerView>(userId(1), 'get_player_view', room.id);
    const ai = view.players.find(p => p.name === 'Claude')!;
    const others = view.players.filter(p => p.id !== ai.id);

    // Deterministically set 2 living wolves + 4 living villagers + dead AI Hunter so any Hunter shot enters night 2
    await t.db.exec(`
      RESET ROLE;
      UPDATE public.players SET role = 'Hunter', team = 'good', is_alive = false WHERE id = '${ai.id}';
      UPDATE public.players SET role = 'Werewolf', team = 'evil', is_alive = true WHERE id IN ('${others[0].id}', '${others[1].id}');
      UPDATE public.players SET role = 'Villager', team = 'good', is_alive = true WHERE id IN ('${others[2].id}', '${others[3].id}', '${others[4].id}', '${others[5].id}');
      UPDATE public.rooms
      SET status = 'hunter_shot',
          settings = settings || jsonb_build_object('pendingHunter', jsonb_build_object('hunterId', '${ai.id}', 'returnTo', 'night', 'nextRound', 2))
      WHERE id = '${room.id}';
      UPDATE public.rooms SET phase_end_time = clock_timestamp() - INTERVAL '5 seconds' WHERE id = '${room.id}';
      UPDATE private.player_heartbeats SET seen_at = clock_timestamp() - INTERVAL '30 seconds' WHERE player_id = '${ai.id}';
      SET ROLE authenticated;
    `);

    // expire_phase replaces the silent AI Hunter -> bot shoots -> opens night 2 with a fresh 45s timer,
    // and MUST NOT immediately expire night 2 into dawn!
    await t.rpc(userId(1), 'expire_phase', room.id);
    const after = await t.rpc<PlayerView>(userId(1), 'get_player_view', room.id);
    expect(after.room.status).toBe('night');
    expect(after.room.round).toBe(2);
  });
});
