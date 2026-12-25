import ChoiceSheet from '@/components/game/ChoiceSheet';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';

/** Lets a living Jailer choose by day whom to lock up in the coming night. */
export default function Jail() {
  const { room, players, me, nightActions, jailPlayer } = useGame();
  const { t } = useTranslation();
  if (!room || me?.role !== 'Jailer' || !me.is_alive) return null;

  const jailed = nightActions.filter(a => a.actor_id === me.id && a.action_type === 'jail');
  const choice = jailed.find(a => a.round === room.round);
  const last = jailed.find(a => a.round === room.round - 1 && a.result?.jailed);
  const others = players.filter(p => p.is_alive && p.id !== me.id);
  const prisoner = others.find(p => p.id === choice?.target_id);

  return (
    <ChoiceSheet
      label={prisoner ? t('jail.chosen', { name: prisoner.name }) : t('jail.open')}
      title={t('jail.title')}
      ask={t('jail.ask')}
      targets={others}
      chosenId={choice?.target_id}
      excluded={last?.target_id ? { id: last.target_id, reason: t('jail.lastNight') } : undefined}
      onChoose={targetId => {
        haptics.selection();
        return jailPlayer(targetId);
      }}
    />
  );
}
