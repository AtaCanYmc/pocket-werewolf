import { ReactNode, useState } from 'react';
import CupidPanel from '@/components/game/CupidPanel';
import DreamMathMinigame from '@/components/game/DreamMathMinigame';
import { GhostVictim } from '@/components/game/GhostGuess';
import TownChat from '@/components/game/TownChat';
import VillageEvent from '@/components/game/VillageEvent';
import WhiteWolfHunt from '@/components/game/WhiteWolfHunt';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { NightActionType, Player, RoleId } from '@/types/game';
import { haptics } from '@/utils/haptics';
import { nightFeedback } from '@/utils/nightFeedback';
import { Choice, Lines } from '@/woodcut/Lines';
import { PageBody } from '@/woodcut/Page';
import Sheet from '@/woodcut/Sheet';

const PASS = 'pass';
/** Whom the pack knows. A Dream Wolf stays unknown, and a White Wolf looks like a Werewolf. */
const PACK: RoleId[] = ['Werewolf', 'ShadowWolf', 'AlphaWolf'];

interface Task {
  type: NightActionType;
  /** One sentence: what to choose */
  ask: string;
  targets: Player[];
  /** Whether the first choice is final */
  isFinal?: boolean;
}

/**
 * The night. Whoever has a task chooses a line, everyone else solves sums in lines that look
 * the same. Seen from across the table no page may differ from the others: the title, the light
 * and the feedback are equal for all, and only the small text tells what this player does.
 */
export default function NightPhase() {
  const { room, players, me, isHost, nightActions, canHunt, packTargetId, nightProgress, logs, submitNightAction, resolveNight, loading } = useGame();
  const { t } = useTranslation();
  // The choice that the database has not answered yet
  const [sending, setSending] = useState<string | null>(null);
  const [isPackOpen, setIsPackOpen] = useState<boolean>(false);

  if (!room || !me) return null;

  const round = room.round || 1;
  const actionOf = (type: NightActionType) =>
    nightActions.find(a => a.actor_id === me.id && a.round === round && a.action_type === type);
  const living = players.filter(p => p.is_alive);
  const others = living.filter(p => p.id !== me.id);

  const taskOf = (): Task | null => {
    if (canHunt) return { type: 'werewolf_kill', ask: t('night.wolfSubtitle'), targets: others };
    switch (me.role) {
      case 'Seer': return { type: 'seer_inspect', ask: t('night.seerSubtitle'), targets: others, isFinal: true };
      case 'Sorceress': return { type: 'sorceress_inspect', ask: t('night.sorceressSubtitle'), targets: others, isFinal: true };
      case 'Doctor': return {
        type: 'doctor_heal',
        ask: t('night.doctorSubtitle'),
        targets: room.settings?.allowSelfProtect === false ? others : living
      };
      case 'Bodyguard': return { type: 'bodyguard_guard', ask: t('night.bodyguardSubtitle'), targets: others };
      case 'SerialKiller': return { type: 'serial_kill', ask: t('night.serialKillerSubtitle'), targets: others };
      case 'Witch': return {
        type: 'witch_kill',
        ask: t(me.witch_used_kill ? 'night.witchUsedPoison' : 'night.witchPoison'),
        targets: me.witch_used_kill ? [] : others
      };
      default: return null;
    }
  };

  const choose = async (type: NightActionType, targetId: string | null) => {
    if (sending !== null) return;
    nightFeedback();
    setSending(`${type}:${targetId ?? PASS}`);
    await submitNightAction(type, targetId);
    setSending(null);
  };

  const choice = (type: NightActionType, target: Player | null, label: string, isFinal = false, extra?: ReactNode) => {
    const action = actionOf(type);
    const isSending = sending === `${type}:${target?.id ?? PASS}`;
    return (
      <Choice
        key={`${type}:${target?.id ?? PASS}`}
        head={target ?? undefined}
        label={label}
        isSending={isSending}
        isChosen={!sending?.startsWith(type) && action !== undefined && action.target_id === (target?.id ?? null)}
        disabled={isFinal && action !== undefined}
        // Only the choice to turn someone can be taken back with a second tap
        onChoose={() => choose(type, type === 'alpha_turn' && action?.target_id === target?.id ? null : target?.id ?? null)}
      >
        {extra}
      </Choice>
    );
  };

  const renderTask = (task: Task) => {
    const { type, targets, isFinal } = task;
    const result = isFinal ? actionOf(type)?.result : undefined;
    const isInspected = Boolean(result?.targetId);
    const finding = type === 'seer_inspect'
      ? t(result?.isEvil ? 'night.seerFoundEvil' : 'night.seerNotEvil')
      : t(result?.isSeer ? 'night.sorceressFoundSeer' : 'night.sorceressNotSeer');
    const victim = me.role === 'Witch' && !me.witch_used_save ? players.find(p => p.id === packTargetId) : undefined;
    const hasTurned = nightActions.some(a => a.actor_id === me.id && a.result?.turned);
    // Like can_turn() in the database
    const recruit = me.role === 'AlphaWolf' && !hasTurned
      ? others.find(p => p.id === packTargetId && !p.is_revealed && !(p.role && PACK.includes(p.role))) : undefined;
    const packMessages = logs?.filter(l => l.type === 'chat' && l.target_role === 'Werewolf').length ?? 0;

    return (
      <>
        <p className="woodcut-ask" role="status">
          {isInspected
            ? <>{result?.targetName} <strong>{finding}</strong></>
            : task.ask}
        </p>
        <Lines count={targets.length + (victim || recruit ? 2 : 1)} label={t('lobby.players')}>
          {victim && choice('witch_heal', victim, t('night.witchSaveBtn', { name: victim.name }))}
          {recruit && choice('alpha_turn', recruit, t('night.alphaTurnBtn', { name: recruit.name }))}
          {targets.map(p => choice(type, p, p.name, isFinal, (
            <>
              {p.id === me.id && <span className="woodcut-tag">{t('lobby.you')}</span>}
              {canHunt && p.role && PACK.includes(p.role) && <span className="woodcut-tag">{t('night.wolfTeammate')}</span>}
            </>
          )))}
          {!(type === 'witch_kill' && me.witch_used_kill) && choice(type, null, t('night.skipActionTitle'), isFinal)}
        </Lines>
        <WhiteWolfHunt pack={PACK} />
        <div className="woodcut-hint">
          {canHunt ? (
            <button type="button" onClick={() => setIsPackOpen(true)}>{t('night.packChat', { count: packMessages })}</button>
          ) : isInspected && t(type === 'seer_inspect' ? 'night.seerHint' : 'night.sorceressHint')}
          {me.role === 'AlphaWolf' && <p>{t(hasTurned ? 'night.alphaUsedTurn' : 'night.alphaHint')}</p>}
          {me.role === 'Witch' && me.witch_used_save && t('night.witchUsedSave')}
        </div>
      </>
    );
  };

  const task = me.is_alive && !me.in_jail ? taskOf() : null;
  const isReady = nightProgress !== null && nightProgress !== undefined && nightProgress.completed >= nightProgress.required;

  return (
    <PageBody
      actions={isHost && nightProgress && (
        <button
          type="button"
          className="woodcut-button"
          data-main
          disabled={!isReady || loading}
          onClick={() => {
            haptics.impact();
            resolveNight();
          }}
        >
          {loading ? t('night.resolvingBtn') : isReady
            ? t('night.advanceDawnBtn')
            : t('night.advanceDawnBtnDisabled', { completed: nightProgress.completed, total: nightProgress.required })}
        </button>
      )}
    >
      <h2 className="woodcut-title">{t('night.title')}</h2>
      {/* The same for everyone, like the title */}
      <VillageEvent />
      {me.is_alive && me.in_jail && <p className="woodcut-ask">{t('night.inJail')}</p>}
      {!me.is_alive ? <GhostVictim />
        : task ? renderTask(task)
        : me.role === 'Cupid' && round === 1 ? <CupidPanel />
        : <DreamMathMinigame sleepers={others} />}
      {isPackOpen && canHunt && (
        <Sheet title={t('voting.chatBtn')} onClose={() => setIsPackOpen(false)}>
          <div className="woodcut-recut woodcut-chat"><TownChat channel="werewolf" /></div>
        </Sheet>
      )}
    </PageBody>
  );
}
