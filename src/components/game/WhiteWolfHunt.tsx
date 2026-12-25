import ChoiceSheet from '@/components/game/ChoiceSheet';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { RoleId } from '@/types/game';
import { nightFeedback } from '@/utils/nightFeedback';

/** Lets the White Wolf kill another wolf every second night. */
export default function WhiteWolfHunt({ pack }: { pack: RoleId[] }) {
  const { room, players, me, nightActions, submitNightAction } = useGame();
  const { t } = useTranslation();
  if (!room || me?.role !== 'WhiteWolf') return null;

  const wolves = players.filter(p => p.is_alive && p.id !== me.id && p.role && pack.includes(p.role));
  if (wolves.length === 0) return null;
  if (room.round % 2 !== 0) return <p className="woodcut-hint">{t('whiteWolf.notTonight')}</p>;

  const choice = nightActions.find(a => a.actor_id === me.id && a.round === room.round && a.action_type === 'white_kill');
  const victim = wolves.find(p => p.id === choice?.target_id);
  return (
    <ChoiceSheet
      label={victim ? t('whiteWolf.chosen', { name: victim.name }) : t('whiteWolf.open')}
      title={t('whiteWolf.title')}
      ask={t('whiteWolf.ask')}
      targets={wolves}
      chosenId={choice?.target_id}
      onChoose={async targetId => {
        nightFeedback();
        await submitNightAction('white_kill', targetId);
      }}
    />
  );
}
