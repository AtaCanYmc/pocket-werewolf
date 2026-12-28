import type { PlayerActions } from '@/services/playerActions';
import type { NightActionType, Player, PlayerView } from '@/types/game';
import { votersOf } from '@/utils/votes';

/** Something the player may do now. The database checks it again. */
export interface Move {
  /** The word to type */
  name: string;
  does: string;
  /** Who can be chosen, for a move that needs someone */
  who?: Player[];
  /** How many of them, if not one */
  count?: 2;
  /** What choosing nobody means, where that is allowed */
  nobody?: string;
  /** Whether the move needs a text */
  says?: boolean;
  run: (ids: (string | null)[], text: string) => Promise<unknown>;
}

const PHRASES = {
  suspect: ['suspects', 'say "I suspect ..."'],
  trust: ['trusts', 'say "I trust ..."'],
  ask: ['asks', 'say "..., what do you know?"'],
  accuse: ['botClaimsSeer', 'say "I am the Seer. ... is on the side of the wolves!", true or not'],
  clear: ['seerClears', 'say "I am the Seer. ... is not on the side of the wolves.", true or not']
} as const;

/** Whom the pack knows, as in NightPhase.tsx */
const PACK = ['Werewolf', 'ShadowWolf', 'AlphaWolf'];

export function playerMoves(actions: PlayerActions) {
  const {
    advancePhase, endTurn, guessAsGhost, jailPlayer, linkLovers, resetToLobby, resolveHunterShot, resolveNightPhase,
    resolveVotingPhase, revealMayor, sayLastWord, sayPhrase, sendChatMessage, setReady, startGame, submitNightAction, submitVote
  } = actions;

  /** Everything this player may do now, as the pages of the app offer it. */
  function movesOf(view: PlayerView, me: Player): Move[] {
    const { room, players, night_actions: actions, votes } = view;
    const { settings } = room;
    const living = players.filter(p => p.is_alive);
    const others = living.filter(p => p.id !== me.id);
    const mine = actions.filter(a => a.actor_id === me.id);
    const moves: Move[] = [];

    const night = (name: string, type: NightActionType, does: string, who: Player[], nobody?: string) =>
      moves.push({ name, does, who, nobody, run: ([id]) => submitNightAction(room.id, type, id, room.round) });
    const next = (does: string, run: () => Promise<unknown>) => { if (me.is_host) moves.push({ name: 'next', does, run }); };
    const talk = () => {
      moves.push({ name: 'say', does: me.is_alive ? 'write to everyone' : 'write to the other dead', says: true, run: (_, text) => sendChatMessage(room.id, text) });
      if (!me.is_alive) {
        moves.push({ name: 'guess', does: 'name whom you suspect; the living do not learn it', who: living, run: ([id]) => guessAsGhost(room.id, 'ghost_suspect', id) });
        return;
      }
      for (const [name, [phrase, does]] of Object.entries(PHRASES)) {
        moves.push({ name, does, who: others, run: ([id]) => sayPhrase(room.id, phrase, id!) });
      }
      if (me.role === 'Jailer') {
        const last = mine.find(a => a.action_type === 'jail' && a.round === room.round - 1 && a.result?.jailed)?.target_id;
        moves.push({
          name: 'jail', does: 'lock someone up in the coming night', who: others.filter(p => p.id !== last), nobody: 'everyone goes free',
          run: ([id]) => jailPlayer(room.id, id)
        });
      }
    };

    switch (room.status) {
      case 'lobby':
        moves.push(me.is_ready
          ? { name: 'unready', does: 'you are not ready after all', run: () => setReady(room.id, false) }
          : { name: 'ready', does: 'you are ready to play', run: () => setReady(room.id, true) });
        next('deal the roles and start', () => startGame(room.id));
        break;

      case 'role_reveal':
        next('let the night fall', () => advancePhase(room.id, 'role_reveal', room.round));
        break;

      case 'night': {
        const tonight = mine.filter(a => a.round === room.round);
        if (!me.is_alive) {
          moves.push({ name: 'guess', does: 'guess whom the wolves take tonight; the living do not learn it', who: living, run: ([id]) => guessAsGhost(room.id, 'ghost_victim', id) });
        } else if (!me.in_jail) {
          const attacked = others.find(p => p.id === view.pack_target_id) ?? (me.role === 'Witch' ? living.find(p => p.id === view.pack_target_id) : undefined);
          if (view.can_hunt) {
            night('kill', 'werewolf_kill', 'choose the prey of the pack', others, 'you do not choose');
            moves.push({ name: 'pack', does: 'write to the other wolves', says: true, run: (_, text) => sendChatMessage(room.id, text, 'Werewolf') });
          }
          if (me.role === 'AlphaWolf' && attacked && !attacked.is_revealed && !PACK.includes(attacked.role ?? '') && !mine.some(a => a.result?.turned)) {
            night('turn', 'alpha_turn', 'make the prey a Werewolf instead of killing them, once per game', [attacked], 'the prey dies');
          }
          const pack = others.filter(p => PACK.includes(p.role ?? ''));
          if (me.role === 'WhiteWolf' && room.round % 2 === 0 && pack.length > 0) night('betray', 'white_kill', 'kill another wolf', pack, 'nobody of the pack');
          if (tonight.length === 0) {
            if (me.role === 'Seer') night('inspect', 'seer_inspect', 'learn whether someone is evil, final', others, 'you learn nothing');
            if (me.role === 'Sorceress') night('inspect', 'sorceress_inspect', 'learn whether someone is the Seer, final', others, 'you learn nothing');
          }
          if (me.role === 'Doctor') night('heal', 'doctor_heal', 'protect someone', settings.allowSelfProtect === false ? others : living, 'you protect nobody');
          if (me.role === 'Bodyguard') night('guard', 'bodyguard_guard', 'guard someone with your life', others, 'you guard nobody');
          if (me.role === 'SerialKiller') night('kill', 'serial_kill', 'kill someone', others, 'you kill nobody');
          if (me.role === 'Witch') {
            if (!me.witch_used_save && attacked) night('save', 'witch_heal', 'use your only healing potion on the prey of the wolves', [attacked], 'you keep the potion');
            if (!me.witch_used_kill) night('poison', 'witch_kill', 'use your only poison', others, 'you keep the poison');
          }
          if (me.role === 'Cupid' && room.round === 1) {
            moves.push({ name: 'link', does: 'make two players lovers, who die together', who: living, count: 2, nobody: 'no lovers', run: ([first, second = null]) => linkLovers(room.id, first, second) });
          }
        }
        if (view.night_progress && view.night_progress.completed >= view.night_progress.required) next('end the night', () => resolveNightPhase(room.id, room.round));
        break;
      }

      case 'hunter_shot':
        if (settings.pendingHunter?.hunterId === me.id) {
          moves.push({ name: 'shoot', does: 'take someone with you', who: living, nobody: 'you hold your fire', run: ([id]) => resolveHunterShot(room.id, id, room.round) });
        } else next('do not wait for the Hunter', () => resolveHunterShot(room.id, null, room.round));
        break;

      case 'dawn':
        next('start the day', () => advancePhase(room.id, 'dawn', room.round));
        break;

      case 'day': {
        talk();
        if (me.role === 'Mayor' && me.is_alive && !me.is_revealed) {
          moves.push({ name: 'reveal', does: 'tell everyone that you are the Mayor; your vote then counts twice', run: () => revealMayor(room.id) });
        }
        const speaker = settings.speakers?.[0];
        if (speaker === me.id) moves.push({ name: 'done', does: 'end your turn to speak', run: () => endTurn(room.id, me.id) });
        next('open the vote', () => advancePhase(room.id, 'day', room.round));
        break;
      }

      case 'voting': {
        const { condemned, court, runoff } = settings;
        if (condemned) {
          const hasSpoken = view.logs.some(l => l.event?.key === 'lastWord' && l.round === room.round);
          if (condemned === me.id && !hasSpoken) moves.push({ name: 'last', does: 'say one last sentence before you die', says: true, run: (_, text) => sayLastWord(room.id, text) });
          next('carry out the sentence', () => resolveVotingPhase(room.id, room.round));
          break;
        }
        talk();
        const vote = (name: string, does: string, who?: Player[], nobody?: string, id?: string | null) =>
          moves.push({ name, does, who, nobody, run: ([chosen]) => submitVote(room.id, who ? chosen : id ?? null, false, room.round) });
        if (me.is_alive && court?.stage === 'verdict' && court.accused !== me.id) {
          vote('guilty', 'the accused dies', undefined, undefined, court.accused);
          vote('innocent', 'the accused goes free');
        } else if (me.is_alive && court?.stage === 'accusing') {
          vote('vote', 'accuse someone; two voices start a trial', others.filter(p => p.id !== court.acquitted), 'you accuse nobody');
        } else if (me.is_alive && !court) {
          vote('vote', 'vote for who is executed', living.filter(p => !runoff || runoff.includes(p.id)), 'you want no execution');
        }
        if (court?.stage === 'defence' || view.votes_cast >= votersOf(room, players).length) next('go on', () => resolveVotingPhase(room.id, room.round));
        break;
      }

      case 'ended':
        next('back to the lobby', () => resetToLobby(room.id));
    }

    // A vote can be taken back, but only while one is cast
    const myVote = votes.find(v => v.voter_id === me.id && v.round === room.round);
    if (myVote && moves.some(m => ['vote', 'guilty'].includes(m.name))) {
      moves.push({ name: 'unvote', does: 'take your vote back', run: () => submitVote(room.id, null, true, room.round) });
    }
    return moves;
  }

  /**
   * Carries out a line such as `vote 3` or `say Good morning`. People go by their number in the
   * list of players. Throws an Error that says what was wrong, before anything is sent.
   */
  async function makeMove(line: string, view: PlayerView, me: Player): Promise<unknown> {
    const [, name, rest] = /^\s*(\S*)\s*([\s\S]*?)\s*$/.exec(line)!;
    const moves = movesOf(view, me);
    const move = moves.find(m => m.name === name.toLowerCase());
    if (!move) throw new Error(`You cannot do "${name}" now. You can: ${moves.map(m => m.name).join(', ') || 'only wait'}.`);
    if (move.says) {
      if (!rest) throw new Error(`Write what you want to say after "${move.name}".`);
      return move.run([], rest);
    }
    if (!move.who) return move.run([], '');
    if (move.nobody && rest.toLowerCase() === 'nobody') return move.run([null], '');

    const count = move.count ?? 1;
    const chosen = rest.split(/[\s,]+/).filter(Boolean).map(number => move.who!.find(p => p === view.players[Number(number) - 1]));
    if (chosen.length !== count || chosen.includes(undefined) || new Set(chosen).size < count) {
      const numbers = move.who.map(p => view.players.indexOf(p) + 1).join(', ');
      throw new Error(`"${move.name}" needs ${count === 2 ? 'two different numbers' : 'a number'} out of ${numbers}${move.nobody ? ', or "nobody"' : ''}.`);
    }
    return move.run(chosen.map(p => p!.id), '');
  }

  return { movesOf, makeMove };
}
