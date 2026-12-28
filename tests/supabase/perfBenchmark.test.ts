import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, TestDb, userId as user } from './testDb';

const DECK_8 = [
  { role: 'Werewolf', count: 2 },
  { role: 'Seer', count: 1 },
  { role: 'Doctor', count: 1 },
  { role: 'Villager', count: 4 }
];

function percentile(sorted: number[], p: number): number {
  const idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p));
  return sorted[idx] ?? 0;
}

function planUsesIndex(plan: unknown): boolean {
  const text = JSON.stringify(plan);
  return /Index Scan|Index Only Scan|Bitmap Index Scan/.test(text);
}

describe('Phase 3: get_player_view() benchmark, payload, and index audit', () => {
  let t: TestDb;
  let hotRoomId: string;
  let hostUid: string;
  let guestUid: string;
  let spectatorUid: string;
  const otherRoomIds: string[] = [];

  beforeAll(async () => {
    t = await createTestDb();
    hostUid = user(1);
    guestUid = user(2);
    spectatorUid = user(99);

    // Seed 15 background rooms (120 players + logs) so Postgres planner chooses real index scans
    for (let r = 0; r < 15; r++) {
      const uid = user(200 + r);
      const created = await t.rpc<{ room: { id: string; code: string } }>(
        uid,
        'create_room',
        `Host${r}`,
        '🐺',
        DECK_8,
        { nightDuration: 45, dayDuration: 90, votingDuration: 45 }
      );
      otherRoomIds.push(created.room.id);
      await t.rpc(uid, 'add_bots', created.room.id, 7);
    }

    // Create the hot room with 2 humans + 6 bots, start the game, and populate 150 chat messages
    const hot = await t.rpc<{ room: { id: string; code: string } }>(
      hostUid,
      'create_room',
      'Ada',
      '🐺',
      DECK_8,
      { nightDuration: 45, dayDuration: 90, votingDuration: 45, anonymousVoting: false }
    );
    hotRoomId = hot.room.id;
    await t.rpc(guestUid, 'join_room', hot.room.code, 'Bora', '🦊');
    await t.rpc(hostUid, 'add_bots', hotRoomId, 6);
    await t.rpc(guestUid, 'set_ready', hotRoomId, true);
    await t.rpc(hostUid, 'start_game', hotRoomId);
    await t.rpc(hostUid, 'advance_phase', hotRoomId, 'night'); // role_reveal -> night
    await t.rpc(spectatorUid, 'join_room', hot.room.code, 'Izleyici', '👁️');

    // Insert 150 chat messages + heartbeats + scores + ANALYZE so planner stats are fresh
    await t.asAdmin(`
      INSERT INTO public.game_logs (room_id, round, message, type, sender_name, sender_avatar)
      SELECT '${hotRoomId}'::uuid, 1, 'Chat message #' || g || ' discussing suspects in the village.', 'chat', 'Ada', '🐺'
      FROM generate_series(1, 150) g;

      INSERT INTO private.player_heartbeats (player_id, seen_at)
      SELECT id, clock_timestamp() FROM public.players WHERE room_id = '${hotRoomId}'::uuid
      ON CONFLICT (player_id) DO UPDATE SET seen_at = EXCLUDED.seen_at;

      INSERT INTO private.room_scores (room_id, session_id, games, wins)
      SELECT '${hotRoomId}'::uuid, session_id, 3, 2 FROM public.players WHERE room_id = '${hotRoomId}'::uuid
      ON CONFLICT (room_id, session_id) DO NOTHING;

      ANALYZE;
    `);
  }, 60_000);

  afterAll(async () => {
    await t?.db.close();
  });

  it('caps chat logs at 100 entries and keeps get_player_view() payload within budget', async () => {
    const hostView = await t.rpc<{ players: unknown[]; logs: { type: string }[] }>(hostUid, 'get_player_view', hotRoomId);
    const spectatorView = await t.rpc<{ players: { role: string | null }[]; logs: { type: string }[] }>(
      spectatorUid,
      'get_player_view',
      hotRoomId
    );

    const hostChatCount = hostView.logs.filter(l => l.type === 'chat').length;
    expect(hostChatCount).toBe(100);

    const hostBytes = Buffer.byteLength(JSON.stringify(hostView), 'utf8');
    const spectatorBytes = Buffer.byteLength(JSON.stringify(spectatorView), 'utf8');

    // Even with 150 chat rows in DB (100 returned) + 8 players + scores + spectators, payload stays bounded
    expect(hostBytes).toBeLessThan(45_000);
    expect(spectatorBytes).toBeLessThan(45_000);
    // Spectators never see hidden roles
    expect(spectatorView.players.every(p => p.role === null)).toBe(true);

    console.info(`[perf] payload host=${(hostBytes / 1024).toFixed(1)} KB spectator=${(spectatorBytes / 1024).toFixed(1)} KB (chat capped at ${hostChatCount})`);
  });

  it('measures get_player_view() p50/p95 latency over 40 calls in PGlite', async () => {
    const samples: number[] = [];
    for (let i = 0; i < 40; i++) {
      const start = performance.now();
      await t.rpc(i % 2 === 0 ? hostUid : guestUid, 'get_player_view', hotRoomId);
      samples.push(performance.now() - start);
    }
    samples.sort((a, b) => a - b);
    const p50 = percentile(samples, 0.5);
    const p95 = percentile(samples, 0.95);
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;

    console.info(`[perf] get_player_view (40 calls, 16 rooms, 150 logs): p50=${p50.toFixed(2)}ms p95=${p95.toFixed(2)}ms mean=${mean.toFixed(2)}ms`);
    expect(p95).toBeLessThan(250);
  });

  it('verifies index scans on hot lookup tables via EXPLAIN (ANALYZE, FORMAT JSON)', async () => {
    // Disable seqscan on small test tables to prove each hot query matches a real index (including sort order)
    await t.asAdmin('SET enable_seqscan = off');
    try {
      const playersPlan = await t.select<{ 'QUERY PLAN': unknown }>(
        `EXPLAIN (ANALYZE, FORMAT JSON)
         SELECT * FROM public.players WHERE room_id = $1::uuid AND session_id = $2`,
        [hotRoomId, hostUid]
      );
      const logsPlan = await t.select<{ 'QUERY PLAN': unknown }>(
        `EXPLAIN (ANALYZE, FORMAT JSON)
         SELECT id, type, created_at FROM public.game_logs WHERE room_id = $1::uuid ORDER BY created_at DESC, id DESC`,
        [hotRoomId]
      );
      const votesPlan = await t.select<{ 'QUERY PLAN': unknown }>(
        `EXPLAIN (ANALYZE, FORMAT JSON)
         SELECT count(*) FROM public.votes WHERE room_id = $1::uuid AND round = 1`,
        [hotRoomId]
      );

      expect(planUsesIndex(playersPlan)).toBe(true);
      expect(planUsesIndex(logsPlan)).toBe(true);
      expect(JSON.stringify(logsPlan)).toContain('idx_game_logs_room_created');
      expect(planUsesIndex(votesPlan)).toBe(true);
      expect(JSON.stringify(votesPlan)).toContain('idx_votes_room_round');

      const indexes = await t.select<{ indexname: string }>(
        `SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname IN ('idx_players_room_session', 'idx_game_logs_room_created', 'idx_votes_room_round')`
      );
      expect(indexes.map(i => i.indexname).sort()).toEqual([
        'idx_game_logs_room_created',
        'idx_players_room_session',
        'idx_votes_room_round'
      ]);
    } finally {
      await t.asAdmin('SET enable_seqscan = on');
    }
  });

  it('handles interleaved multi-room heartbeats and views without contention failures', async () => {
    const start = performance.now();
    for (let i = 0; i < 10; i++) {
      const targetRoom = otherRoomIds[i % otherRoomIds.length];
      const targetUser = user(200 + (i % otherRoomIds.length));
      await t.rpc(targetUser, 'heartbeat', targetRoom);
      await t.rpc(targetUser, 'get_player_view', targetRoom);
    }
    const elapsed = performance.now() - start;
    console.info(`[perf] 10 multi-room heartbeat+view pairs: ${elapsed.toFixed(1)}ms`);
    expect(elapsed).toBeLessThan(5_000);
  });
}, 60_000);
