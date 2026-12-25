import { Page } from '@playwright/test';
import { GameLog, LanguageCode, NightAction, Player, PlayerView, RoleId, Room, RoomStatus, Vote } from '../../src/types/game';
import { ROLES } from '../../src/config/roles';

/** Pages of one game with fixed data, so that they look the same in every run. */
export const SCENES = ['menu', 'lobby', 'role', 'night', 'dawn', 'day', 'voting', 'end'] as const;
export type Scene = typeof SCENES[number];

const ROOM = '00000000-0000-4000-8000-000000000000';
const id = (seat: number) => `00000000-0000-4000-8000-00000000000${seat + 1}`;
const TIME = '2026-01-01T20:00:00Z';

// The phone belongs to Ada, the host and Seer
const CAST: [string, RoleId][] = [
  ['Ada', 'Seer'], ['Maximilian', 'Werewolf'], ['Bora', 'Doctor'], ['Çiğdem', 'Hunter'],
  ['Zoé', 'Witch'], ['Jo', 'BlindMinion'], ['Friederike', 'Villager'], ['Nico', 'Villager']
];

const STATUS: Record<Exclude<Scene, 'menu'>, RoomStatus> = {
  lobby: 'lobby', role: 'role_reveal', night: 'night', dawn: 'dawn', day: 'day', voting: 'voting', end: 'ended'
};

function viewOf(scene: Exclude<Scene, 'menu'>): PlayerView {
  const status = STATUS[scene];
  const isOver = status === 'ended';
  const hasDied = ['dawn', 'day', 'voting', 'ended'].includes(status);
  const isTimed = ['night', 'day', 'voting'].includes(status);

  const players: Player[] = CAST.map(([name, role], seat) => {
    const isDead = (hasDied && seat === 6) || (isOver && seat === 1) || (isOver && seat === 5);
    const isKnown = isOver || isDead || (seat === 0 && status !== 'lobby');
    return {
      id: id(seat), room_id: ROOM, session_id: id(seat), name, avatar: '', is_host: seat === 0,
      is_ready: seat !== 3, is_alive: !isDead, is_revealed: isDead,
      role: isKnown ? role : null, team: isKnown ? ROLES[role].team : null,
      death_reason: !isDead ? null : seat === 6 ? 'night_kill' : 'lynched', death_round: !isDead ? null : seat === 5 ? 2 : 1,
      is_bot: seat === 7, is_away: false, joined_at: TIME
    };
  });
  const act = (round: number, seat: number, action_type: NightAction['action_type'], target: number): NightAction => ({
    id: `${round}-${seat}`, room_id: ROOM, round, actor_id: id(seat), action_type, target_id: id(target), created_at: TIME
  });
  const seen: NightAction = { ...act(1, 0, 'seer_inspect', 1), result: { isEvil: true, targetName: 'Maximilian' } };
  const cast = (round: number, voter: number, target: number | null): Vote => ({
    id: `${round}-${voter}`, room_id: ROOM, round, voter_id: id(voter), target_id: target === null ? null : id(target), created_at: TIME
  });
  const log = (n: number, type: GameLog['type'], event: GameLog['event'], more: Partial<GameLog> = {}): GameLog => ({
    id: `log-${n}`, room_id: ROOM, round: 1, message: '', type, event, created_at: TIME, ...more
  });

  const room: Room = {
    id: ROOM, code: 'WOLF', host_session_id: id(0), status, round: status === 'ended' ? 2 : 1,
    deck: [...new Set(CAST.map(([, role]) => role))].map(role => ({ role, count: CAST.filter(([, r]) => r === role).length })),
    settings: { revealRoleOnDeath: true }, winner: isOver ? 'good' : null, created_at: TIME, updated_at: TIME,
    // Paused, because a running clock would show another time in every run
    ...(isTimed && { is_timer_paused: true, timer_remaining_ms: 48_000, phase_timer_seconds: 60, phase_end_time: null })
  };
  const votes = [cast(1, 0, 1), cast(1, 2, 1), cast(1, 3, 1), cast(1, 1, 0), cast(1, 4, 5), cast(1, 7, null)];

  return {
    room, server_time: new Date().toISOString(), players,
    night_actions: isOver
      ? [seen, act(1, 1, 'werewolf_kill', 6), act(1, 2, 'doctor_heal', 0), act(2, 0, 'seer_inspect', 5), act(2, 2, 'doctor_heal', 0)]
      : status === 'lobby' || status === 'role_reveal' ? [] : [seen],
    votes: isOver ? [...votes, ...[0, 2, 3, 4, 7].map(seat => cast(2, seat, 5))] : status === 'voting' ? votes : [],
    votes_cast: status === 'voting' ? votes.length : 0,
    logs: hasDied ? [
      log(1, 'night_result', { key: 'killedAtNight', player: 'Friederike', role: 'Villager' }),
      log(2, 'chat', null, { message: 'I was asleep, I promise!', sender_id: id(1), sender_name: 'Maximilian', sender_avatar: '' })
    ] : [],
    middle_cards: null, can_hunt: false, pack_target_id: null, night_progress: status === 'night' ? { required: 4, completed: 2 } : null,
    blocked_players: [], spectating: false, spectators: []
  };
}

/** The same moment on the TV: a spectator, who gets no player's secrets. */
function tvViewOf(scene: Exclude<Scene, 'menu'>, extraPlayers: number): PlayerView {
  const view = viewOf(scene);
  const last = view.players[view.players.length - 1];
  for (let n = 1; n <= extraPlayers; n++) view.players.push({ ...last, id: `extra-${n}`, session_id: `extra-${n}`, name: `Maximilian ${n}` });
  const isOver = view.room.status === 'ended';
  return {
    ...view,
    players: view.players.map(p => isOver || p.is_revealed ? p : { ...p, role: null, team: null }),
    night_actions: isOver ? view.night_actions : [],
    night_progress: null, spectating: true, spectators: [{ id: 'tv', name: 'TV' }]
  };
}

/** Opens a page as Ada sees it, or as the TV shows it. Nothing leaves the browser: the database's answers are written here. */
export async function openScene(page: Page, scene: Scene, language: LanguageCode, onTv = false, extraPlayers = 0) {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const expires = Math.floor(Date.now() / 1000) + 36_000;
  const user = { id: id(0), aud: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {}, created_at: TIME };
  const token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: id(0), role: 'authenticated', exp: expires })}.c2ln`;
  const answer = (url: string) => {
    if (url.includes('/auth/v1/')) return { access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 36_000, user };
    return scene !== 'menu' && url.endsWith('/get_player_view') ? onTv ? tvViewOf(scene, extraPlayers) : viewOf(scene) : null;
  };
  await page.route(/\/(auth|rest)\/v1\//, route => route.fulfill({
    json: answer(route.request().url()), headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
  }));
  await page.routeWebSocket(/\/realtime\/v1\//, () => {});
  await page.addInitScript(([lang, room, tv]) => {
    localStorage.setItem('PW_LANGUAGE', lang);
    localStorage.setItem('PW_PLAYER_NAME', 'Ada');
    localStorage.setItem('PW_PLAYER_AVATAR', '🐺'); // Otherwise a random one
    if (tv) localStorage.setItem('PW_TV', tv);
    if (room) localStorage.setItem('PW_ACTIVE_ROOM', JSON.stringify({ ...JSON.parse(room), savedAt: Date.now() }));
  }, [language, scene === 'menu' ? '' : JSON.stringify({ id: ROOM, code: 'WOLF', sessionId: onTv ? 'tv' : id(0) }), onTv ? JSON.stringify({ roomId: ROOM }) : '']);

  await page.goto('/');
  // The page itself, not the notice that it is loading
  await page.locator(scene === 'menu' ? '.woodcut-form' : '.woodcut-body :is(.woodcut-title, .woodcut-tv-code)').first().waitFor();
  if (scene === 'role' && !onTv) await page.locator('.woodcut-secret').click();
  await page.evaluate(() => document.fonts.ready);
}
