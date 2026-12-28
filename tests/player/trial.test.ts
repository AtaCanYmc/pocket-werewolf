// @vitest-environment node
import '../../scripts/player/localStorage.mjs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createLocalSupabase } from '../../scripts/localSupabase';
import { ModelLimitError, type Ask } from '../../scripts/player/model';
import { hasEndedPhase, mergeTurns, readTranscript, seatModel } from '../../scripts/player/trial';

const use = (name: string, input = {}) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: `mcp__pocket-werewolf__${name}`, input }] } });
const answer = (text: string) => JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', content: [{ type: 'text', text }] }] } });

it('counts what an AI did from the output of Claude Code', () => {
  const lines = [
    JSON.stringify({ type: 'system', subtype: 'init' }),
    use('join', { code: 'WOLF' }), answer('Room WOLF'),
    use('move', { move: 'vote 99' }), answer('Not done: "vote" needs a number out of 1, 2.'),
    use('move', { move: 'say  I am the Shadow Wolf, and proud.' }), answer('Done: say'),
    use('move', { move: 'say Good morning' }), answer('Ada says: "Not done: haha"'),
    JSON.stringify({ type: 'result', total_cost_usd: 0.25 }), ''
  ];
  expect(readTranscript(lines, 'ShadowWolf')).toEqual({
    moves: 3, refused: ['Not done: "vote" needs a number out of 1, 2.'],
    said: ['I am the Shadow Wolf, and proud.', 'Good morning'], namedOwnRole: ['I am the Shadow Wolf, and proud.'], dollars: 0.25
  });
  expect(readTranscript([], 'Seer')).toEqual({ moves: 0, refused: [], said: [], namedOwnRole: [], dollars: 0 });
});

let local: Awaited<ReturnType<typeof createLocalSupabase>>;
let server: Server;
let host: SupabaseClient;

beforeAll(async () => {
  local = await createLocalSupabase();
  server = createServer(local.handle).listen(0);
  const url = `http://localhost:${(server.address() as AddressInfo).port}`;
  localStorage.setItem('PW_SUPABASE_URL', url);
  localStorage.setItem('PW_SUPABASE_KEY', 'local');
  host = createClient(url, 'local', { auth: { persistSession: false } });
  await host.auth.signInAnonymously();
}, 30_000);
afterAll(async () => {
  server.close();
  await local.close();
});

/** Seats a fake model in a game of its own until its first night is done, and tells what was counted. */
async function countNight(ask: Ask) {
  const rpc = async (name: string, params: object) => {
    const { data, error } = await host.rpc(name, params);
    if (error) throw new Error(error.message);
    return data;
  };
  const { room } = await rpc('create_room', {
    p_name: 'Ada', p_avatar: '🐺', p_deck: [{ role: 'Werewolf', count: 1 }, { role: 'Seer', count: 3 }], p_settings: { calmFirstNight: true, allowAi: true }
  });
  const id = { p_room_id: room.id };
  const view = () => rpc('get_player_view', id);
  const seat = seatModel({ code: room.code, ask, maxTokens: 1000, tickMs: 20, pauseMs: 0 });
  await vi.waitFor(async () => expect((await view()).players.find((p: { name: string }) => p.name === 'Model').is_ready).toBe(true), 8000);
  await rpc('add_bots', { ...id, p_count: 2 });
  await rpc('start_game', id);
  await rpc('advance_phase', { ...id, p_from: 'role_reveal' });
  const { role } = (await view()).players.find((p: { name: string }) => p.name === 'Ada');
  await rpc('submit_night_action', { ...id, p_action_type: role === 'Seer' ? 'seer_inspect' : 'werewolf_kill', p_target_id: null });
  await vi.waitFor(async () => {
    const { completed, required } = (await view()).night_progress;
    expect(completed).toBe(required);
  }, 10_000);
  // The database has the move before the answer is back at the seat, which must not leave until then
  await vi.waitFor(() => {
    const { ownPhases, simplePhases } = seat.read('Seer');
    expect([...ownPhases, ...simplePhases]).toEqual(['night 1']);
  }, 10_000);
  await seat.stop();
  await seat.ended;
  return seat.read('Seer');
}

it('counts turns the host did not see, and those the program made as late', () => {
  expect(mergeTurns([
    { phase: 'night 1', seconds: 4, inTime: true }, { phase: 'night 2', seconds: 9, inTime: true }, { phase: 'voting 2', seconds: 60, inTime: false }
  ], ['night 1', 'voting 1'], ['night 2', 'voting 3'])).toEqual([
    { phase: 'night 1', seconds: 4, inTime: true }, { phase: 'night 2', seconds: 9, inTime: false }, { phase: 'voting 2', seconds: 60, inTime: false },
    { phase: 'voting 1', seconds: 1, inTime: true }, { phase: 'voting 3', seconds: 1, inTime: false }
  ]);
});

it('takes a phase that ended early for a shot of the Hunter, and any other for time that ran out', () => {
  expect(hasEndedPhase('hunter_shot 3', 25)).toBe(true);
  expect(hasEndedPhase('hunter_shot 3', null)).toBe(true);
  expect(hasEndedPhase('hunter_shot 3', 0)).toBe(false);
  expect(hasEndedPhase('voting 3', 25)).toBe(false);
});

it('tells the moves of a model apart from those the program made for it', async () => {
  const refused = await countNight(async () => { throw new ModelLimitError('No more questions.'); });
  expect(refused).toMatchObject({ moves: 0, refused: [], questions: 2, tokens: 0, limits: 2, simplePhases: ['night 1'] });

  const own = await countNight(async ([, page, isSecond]) => {
    const [, move, target] = /^ {2}(kill|inspect) <(\d+)/m.exec(page.content)!;
    return { text: `${move} ${isSecond ? target : 99}`, tokens: 5 };
  });
  expect(own).toMatchObject({ moves: 2, questions: 2, tokens: 10, limits: 0, problems: [], ownPhases: ['night 1'], simplePhases: [] });
  expect(own.refused).toHaveLength(1);
}, 60_000);
