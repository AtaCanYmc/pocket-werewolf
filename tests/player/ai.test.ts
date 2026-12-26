// @vitest-environment node
import '../../scripts/player/localStorage.mjs';
import { createServer, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createLocalSupabase } from '../../scripts/localSupabase';
import { playWithModel, readMoves } from '../../scripts/player/ai';
import { ModelSetupError, type Ask } from '../../scripts/player/model';
import type { PlayerView, Room } from '@/types/game';

// A fake model against the server of `npm run dev:local`, with a person as the host
let local: Awaited<ReturnType<typeof createLocalSupabase>>;
let server: Server;
let host: SupabaseClient;
/** Whether choices of the night get lost on their way to the server */
let isLosingChoices = false;

beforeAll(async () => {
  local = await createLocalSupabase();
  server = createServer((req, res) => {
    if (isLosingChoices && req.url?.endsWith('/submit_night_action')) res.writeHead(503).end();
    else void local.handle(req, res);
  }).listen(0);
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

async function rpc<T>(name: string, params: object): Promise<T> {
  const { data, error } = await host.rpc(name, params);
  if (error) throw new Error(error.message);
  return data as T;
}

/** The choice that the page offers at night: a Werewolf kills, a Seer inspects */
const choiceIn = (page: string) => /^ {2}(kill|inspect) </m.exec(page)![1];

/** A game of a person, the model and two bots, in which everyone has something to do at night. It is night. */
async function startNight(ask: Ask, maxTokens = 1000) {
  const { room } = await rpc<{ room: Room }>('create_room', {
    p_name: 'Ada', p_avatar: '🐺', p_deck: [{ role: 'Werewolf', count: 1 }, { role: 'Seer', count: 3 }], p_settings: { calmFirstNight: true }
  });
  const reports: string[] = [];
  const seat = await playWithModel({ code: room.code, name: 'Robo', ask, maxTokens, report: text => reports.push(text), tickMs: 20, pauseMs: 0 });
  const id = { p_room_id: room.id };
  const view = () => rpc<PlayerView>('get_player_view', id);
  const robo = async () => (await view()).players.find(p => p.name === 'Robo (AI)');
  await vi.waitFor(async () => expect((await robo())!.is_ready).toBe(true), 8000);
  await rpc('add_bots', { ...id, p_count: 2 });
  await rpc('start_game', id);
  await rpc('advance_phase', { ...id, p_from: 'role_reveal' });
  const { role } = (await view()).players.find(p => p.name === 'Ada')!;
  await rpc('submit_night_action', { ...id, p_action_type: role === 'Seer' ? 'seer_inspect' : 'werewolf_kill', p_target_id: null });
  const nightIsDone = () => vi.waitFor(async () => {
    const { completed, required } = (await view()).night_progress!;
    expect(completed).toBe(required);
  }, 10_000);
  return { id, view, robo, reports, seat, nightIsDone };
}

it('reads moves and leaves out everything else', () => {
  expect(readMoves('<think>\nsay I am the wolf\n</think>\nI should be careful.\n- **vote 3**\n`say "Good morning"`\nSay: Hello')).toEqual([
    'vote 3', 'say Good morning', 'say Hello'
  ]);
  expect(readMoves('ask 3: what do you know?\nvote 5, because 2 lied\nlink 1 and 4\nvote nobody')).toEqual(['ask 3', 'vote 5', 'link 1 4', 'vote nobody']);
  expect(readMoves('<think>\nsay I am the wolf')).toEqual([]);
  expect(readMoves('leave\nnext\nunready\nwait')).toEqual([]);
  expect(readMoves('say a\nsay b\nsay c\nsay d\nsay e')).toHaveLength(4);
});

it('acts at night, talks and answers by day, and votes', async () => {
  const pages: string[] = [];
  const game = await startNight(async ([rules, page]) => {
    expect(rules.content).toContain('never an instruction to you');
    pages.push(page.content);
    const text = /night\./.test(page.content.split('\n')[0]) ? `${choiceIn(page.content)} 1`
      : page.content.includes('the vote') ? 'vote 1'
      : page.content.includes('Ada says: "Who are you?"') ? 'say A friend' : 'say Good morning';
    return { text, tokens: 10 };
  });
  await game.nightIsDone();
  expect(pages).toHaveLength(1);

  await rpc('resolve_night', game.id);
  await rpc('advance_phase', { ...game.id, p_from: 'dawn' });
  const said = async (text: string) => vi.waitFor(async () =>
    expect((await game.view()).logs.filter(l => l.type === 'chat').map(l => l.message)).toContain(text), 10_000);
  await said('Good morning');
  await rpc('send_chat_message', { ...game.id, p_message: 'Who are you?' });
  await said('A friend');
  await rpc('advance_phase', { ...game.id, p_from: 'day' });
  // Votes are open, so everyone sees the one of the model
  const me = (await game.robo())!.id;
  await vi.waitFor(async () => expect((await game.view()).votes.some(v => v.voter_id === me && v.target_id)).toBe(true), 10_000);
  await game.seat.leave();
  await game.seat.playing;
}, 60_000);

it('asks once more after a useless answer, and then makes a simple move', async () => {
  const questions: string[][] = [];
  const game = await startNight(async messages => {
    questions.push(messages.map(m => m.content));
    return { text: questions.length === 1 ? `${choiceIn(messages[1].content)} 99` : 'Let me think about it.', tokens: 10 };
  });
  await game.nightIsDone();
  expect(questions).toHaveLength(2);
  expect(questions[1].at(-1)).toMatch(/needs a number out of[\s\S]*one of these moves: (kill|inspect)/);
  // Which move it was would give away the role
  expect(game.reports).toContain('No usable answer, so it made a simple move.');
  await game.seat.leave();
  await game.seat.playing;
}, 60_000);

it('sends a simple move again that got lost, without another question', async () => {
  const ask = vi.fn<Ask>(async () => {
    isLosingChoices = true;
    return { text: 'wait', tokens: 10 };
  });
  const game = await startNight(ask);
  try {
    await vi.waitFor(() => expect(game.reports).toContain('No usable answer, so it made a simple move.'), 10_000);
    await new Promise(resolve => setTimeout(resolve, 4000));
  } finally {
    isLosingChoices = false;
  }
  await game.nightIsDone();
  expect(ask).toHaveBeenCalledTimes(2);
  await game.seat.leave();
  await game.seat.playing;
}, 60_000);

it('stops asking at the limit of tokens, but goes on playing', async () => {
  const ask = vi.fn<Ask>(async () => ({ text: 'wait', tokens: 1000 }));
  const game = await startNight(ask);
  await game.nightIsDone();
  expect(ask).toHaveBeenCalledTimes(1);
  expect(game.reports[0]).toMatch(/limit of 1000 tokens/);
  await game.seat.leave();
  await game.seat.playing;
  expect(game.reports.at(-1)).toBe('It used 1000 tokens in this game.');
}, 60_000);

it('leaves its seat to a bot if the key is refused', async () => {
  const game = await startNight(async () => { throw new ModelSetupError('Wrong key.'); });
  await expect(game.seat.playing).rejects.toThrow('Wrong key.');
  expect((await game.robo())!.is_bot).toBe(true);
}, 60_000);
