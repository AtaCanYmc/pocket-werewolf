// @vitest-environment node
import '../../scripts/player/localStorage.mjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { claimHost, getPlayerView, joinRoom, leaveRoom } from '@/services/gameEngine';
import type { Player, PlayerView } from '@/types/game';
import * as services from '@/services/gameEngine';
import { openSeat, type Seat } from '../../packages/sdk/src/seat';

const sitDown = (options: Seat) => openSeat(options, services);

// What the seat does when the server is slow or gone, or the host is
vi.mock('@/services/gameEngine', async original => ({
  ...await original<object>(),
  joinRoom: vi.fn(), getPlayerView: vi.fn(), leaveRoom: vi.fn(), claimHost: vi.fn(), sendHeartbeat: vi.fn(async () => {})
}));

const player = (id: string, changes: Partial<Player> = {}) => ({
  id, session_id: `s-${id}`, name: id, is_host: false, is_bot: false, is_alive: true, is_ready: true, role: 'Villager', team: 'good', ...changes
}) as Player;
const viewOf = (status: string, players: Player[], changes: Partial<PlayerView> = {}) => ({
  room: { id: 'room', code: 'WOLF', status, round: 1, deck: [], settings: {}, phase_end_time: null, is_timer_paused: false },
  players, night_actions: [], votes: [], logs: [], votes_cast: 0, night_progress: null, pack_target_id: null, can_hunt: false,
  server_time: new Date().toISOString(), ...changes
}) as unknown as PlayerView;
const show = (view: PlayerView) => vi.mocked(getPlayerView).mockImplementation(async () => view);

let heard: string[];
const sit = () => sitDown({ code: 'WOLF', name: 'me', tell: text => heard.push(text) });

beforeEach(() => {
  vi.useFakeTimers();
  heard = [];
  vi.mocked(joinRoom).mockResolvedValue({ room: { id: 'room', code: 'WOLF' }, player: player('me') } as Awaited<ReturnType<typeof joinRoom>>);
  vi.mocked(leaveRoom).mockReset().mockResolvedValue();
  vi.mocked(claimHost).mockReset().mockResolvedValue(true);
});
afterEach(() => vi.useRealTimers());

it('tells the host when the last vote lets the game go on', async () => {
  const people = [player('me', { is_host: true }), player('Ada')];
  show(viewOf('voting', people, { votes_cast: 1 }));
  const seat = await sit();
  expect(heard.at(-1)).not.toContain('next: go on');
  show(viewOf('voting', people, { votes_cast: 2 }));
  await vi.advanceTimersByTimeAsync(3000);
  expect(heard).toHaveLength(2);
  expect(heard[1]).toContain('next: go on');
  await seat.leave();
});

it('becomes the host after a while when the host is gone and it is next in line', async () => {
  show(viewOf('dawn', [player('Ada', { is_host: true, is_away: true }), player('me'), player('Ben')]));
  const seat = await sit();
  await vi.advanceTimersByTimeAsync(9000);
  expect(claimHost).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(9000);
  expect(claimHost).toHaveBeenCalledWith('room');
  await seat.leave();
});

it('leaves the role to whoever is before it, and to a host who comes back', async () => {
  const gone = player('Ada', { is_host: true, is_away: true });
  show(viewOf('dawn', [gone, player('Ben'), player('me')]));
  const seat = await sit();
  await vi.advanceTimersByTimeAsync(30_000);
  show(viewOf('dawn', [gone, player('me')]));
  await vi.advanceTimersByTimeAsync(9000);
  show(viewOf('dawn', [player('Ada', { is_host: true }), player('me')]));
  await vi.advanceTimersByTimeAsync(3000);
  show(viewOf('dawn', [gone, player('me')]));
  await vi.advanceTimersByTimeAsync(9000);
  expect(claimHost).not.toHaveBeenCalled();
  await seat.leave();
});

it('keeps the seat when leaving fails, so that it can be tried again', async () => {
  show(viewOf('dawn', [player('Ada', { is_host: true }), player('me')]));
  const seat = await sit();
  let isFinished = false;
  void seat.finished.then(() => { isFinished = true; });

  vi.mocked(leaveRoom).mockRejectedValueOnce(new Error('Server is gone'));
  await seat.type('leave');
  expect(heard.at(-1)).toBe('Not done: Server is gone');
  expect(isFinished).toBe(false);
  await seat.type('leave');
  expect(isFinished).toBe(true);
  expect(leaveRoom).toHaveBeenCalledTimes(2);
});

it('never goes back to an older answer that arrives late', async () => {
  const people = [player('Ada', { is_host: true }), player('me')];
  show(viewOf('night', people));
  const seat = await sit();
  // The background asks first and gets the night after a second. Meanwhile the day begins.
  vi.mocked(getPlayerView).mockImplementationOnce(() => new Promise(resolve => setTimeout(() => resolve(viewOf('night', people)), 1000)));
  await vi.advanceTimersByTimeAsync(3000);
  show(viewOf('day', people));
  const looking = seat.type('look');
  await vi.advanceTimersByTimeAsync(4000);
  await looking;
  expect(heard.map(text => /night|day/.exec(text)?.[0])).toEqual(['night', 'day', 'day']);
  await seat.leave();
});
