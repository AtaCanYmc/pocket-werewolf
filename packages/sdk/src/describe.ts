import { renderText } from '@/i18n/renderText';
import english from '@/i18n/locales/en';
import type { GameLog, NightAction, Player, PlayerView } from '@/types/game';
import { DEATH_REASONS, describeLog, outcomeKey, soloWinner, winnerKey, winningSurvivors } from '@/utils/gameEvents';
import type { Move } from './moves';

const t = (key: string, replacements?: Record<string, string | number>) => renderText(english, 'en', key, replacements);
/** Names and messages come from other people, who must not be able to start a line of their own. */
const oneLine = (text: string) => text.replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').trim();

const PHASES: Record<PlayerView['room']['status'], string> = {
  lobby: 'the lobby, before the game', role_reveal: 'the roles have been dealt', night: 'night', hunter_shot: 'the Hunter may shoot',
  dawn: 'dawn', day: 'day, everyone talks', voting: 'the vote', ended: 'the game is over'
};

const RULES: Partial<Record<keyof PlayerView['room']['settings'], string>> = {
  anonymousVoting: 'votes are secret', calmFirstNight: 'nobody can be killed in the first night', runoffVote: 'a tie leads to a second vote',
  lastWord: 'the condemned may say a last sentence', trial: 'two accusers start a trial', speakingTurns: 'by day people speak in turn',
  middleCards: 'three more roles lie in the middle, and nobody has them'
};

/** One line of the log. What someone wrote is in quotation marks after their name. */
export function describeEntry(log: GameLog): string {
  const text = oneLine(describeLog(log, t));
  if (log.type !== 'chat') return text;
  const where = log.target_role === 'Ghost' ? ' (dead)' : log.target_role === 'Werewolf' ? ' (to the wolves)' : '';
  return `${oneLine(log.sender_name ?? '?')}${where} says: ${JSON.stringify(text)}`;
}

/** The seconds left in this phase, or null if it has no limit. */
export function secondsLeft({ room, server_time }: PlayerView, readAt: number, now = Date.now()): number | null {
  if (room.is_timer_paused || !room.phase_end_time) return null;
  return Math.ceil((Date.parse(room.phase_end_time) - Date.parse(server_time) - (now - readAt)) / 1000);
}

/** Everything the player knows and may do, as text. */
export function describe(view: PlayerView, me: Player, seconds: number | null, moves: Move[]): string {
  const { room, players, night_actions, votes, logs } = view;
  const { settings } = room;
  const number = (id: string | null) => {
    const seat = players.findIndex(p => p.id === id);
    return seat < 0 ? 'nobody' : `${seat + 1} ${oneLine(players[seat].name)}`;
  };
  const roleOf = (p: Player) => p.role ? t(`roles.${p.role}.name`) : null;
  const lines: string[] = [];
  const section = (title: string, entries: string[]) => { if (entries.length > 0) lines.push('', title, ...entries.map(entry => `  ${entry}`)); };

  lines.push(`Room ${room.code}, ${room.status === 'lobby' ? '' : `round ${room.round}: `}${PHASES[room.status]}.${room.is_timer_paused ? ' The clock is stopped.' : seconds !== null ? ` ${Math.max(0, seconds)} seconds left.` : ''}`);
  if (room.status === 'ended') {
    lines.push(`${t(`gameOver.${winnerKey(room)}`)}. ${t(`gameOver.${outcomeKey(room, players)}`, { name: oneLine(soloWinner(room, players)) })}`);
    const survivors = oneLine(winningSurvivors(room, players));
    if (survivors) lines.push(t('gameOver.survivorWon', { names: survivors }));
  }

  lines.push(`You are ${number(me.id)}${me.role ? `, ${roleOf(me)} (${t(`roles.${me.role}.teamName`)})` : ''}.${me.role && !me.is_alive ? ' You are dead.' : ''}`);
  if (me.role) lines.push(t(`roles.${me.role}.desc`));
  if (me.turned_from) lines.push(`An Alpha Wolf turned you. You were ${t(`roles.${me.turned_from}.name`)}.`);
  if (me.lover_id) lines.push(`You love ${number(me.lover_id)}. If one of you dies, so does the other.`);
  if (me.in_jail && room.status === 'night') lines.push('You are in jail tonight: you can do nothing, and nobody can kill you.');
  if (settings.speakers?.length && room.status === 'day') lines.push(settings.speakers[0] === me.id ? 'It is your turn to speak.' : `It is the turn of ${number(settings.speakers[0])} to speak.`);
  if (settings.court?.accused) lines.push(`${number(settings.court.accused)} stands trial.`);
  if (settings.condemned) lines.push(`${number(settings.condemned)} is about to be executed.`);

  section('Players:', players.map((p, i) => [
    `${i + 1} ${oneLine(p.name)}`,
    p.id === me.id && 'you',
    p.is_host && 'host',
    p.is_bot && 'bot',
    p.is_ai && 'AI',
    room.status === 'lobby' && !p.is_bot && (p.is_ready ? 'ready' : 'not ready'),
    p.id !== me.id && roleOf(p),
    !p.is_alive && `dead since round ${p.death_round}: ${p.death_reason && DEATH_REASONS[p.death_reason] ? t(DEATH_REASONS[p.death_reason]) : 'executed by the village'}`
  ].filter(Boolean).join(', ')));
  section('Roles in the game:', [room.deck.filter(item => item.count > 0).map(item => `${item.count} ${t(`roles.${item.role}.name`)}`).join(', ')]);
  section('House rules:', [
    ...(settings.mode === 'one_night' ? ['one night and one vote decide everything'] : []),
    ...(settings.revealRoleOnDeath === false ? ['the roles of the dead stay secret'] : []),
    ...Object.entries(RULES).filter(([rule]) => settings[rule as keyof typeof RULES]).map(([, text]) => text)
  ]);

  const finding = ({ result }: NightAction) => result?.turned ? ', who joined the pack'
    : result?.isEvil !== undefined ? `, who is ${result.isEvil ? '' : 'not '}on the side of the wolves`
    : result?.isSeer !== undefined ? `, who is ${result.isSeer ? '' : 'not '}the Seer` : '';
  section(room.status === 'ended' ? 'What everyone did:' : 'What you did:', night_actions.map(a =>
    `round ${a.round}: ${room.status === 'ended' ? `${number(a.actor_id)}, ` : ''}${a.action_type.replaceAll('_', ' ')}: ${number(a.target_id)}${finding(a)}`));
  section(settings.anonymousVoting && room.status !== 'ended' ? 'Your votes:' : 'Votes:', votes.map(v => `round ${v.round}: ${number(v.voter_id)} for ${number(v.target_id)}`));
  section('What happened and what people said, oldest first:', logs.map(log => `round ${log.round}: ${describeEntry(log)}`));

  section('You can:', [
    ...moves.map(({ name, does, who, count, nobody, says }) => {
      const choice = who && who.map(p => players.indexOf(p) + 1).join('|');
      return `${name}${says ? ' <text>' : ''}${choice ? ` <${choice}>` : ''}${count === 2 ? ` <${choice}>` : ''}: ${does}${nobody ? `; "${name} nobody": ${nobody}` : ''}`;
    }),
    'look: read all of this again',
    'leave: leave the game'
  ]);
  return lines.join('\n');
}
