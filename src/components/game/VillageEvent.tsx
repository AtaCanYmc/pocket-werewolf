import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { describeLog } from '@/utils/gameEvents';

/** The special rule of this night or day, what the snow showed in the morning, who is in a second vote, and who is condemned. */
export default function VillageEvent() {
  const { room, players, logs } = useGame();
  const { t } = useTranslation();
  if (!room) return null;

  const { status, settings, round } = room;
  const isDay = status === 'day' || status === 'voting';
  const rule = isDay ? settings?.dayEvent : status === 'night' ? settings?.nightEvent : undefined;
  const tracks = isDay && logs?.find(l => l.event?.key === 'snowTracks' && l.round === round);

  const runoff = status === 'voting' && settings?.runoff && logs?.find(l => l.event?.key === 'runoff' && l.round === round);

  const condemned = status === 'voting' && settings?.condemned && players.find(p => p.id === settings.condemned);

  return (
    <>
      {tracks && <p className="woodcut-ask">{describeLog(tracks, t)}</p>}
      {rule && <p className="woodcut-ask"><strong>{t(`events.${rule}`)}</strong></p>}
      {runoff && <p className="woodcut-ask" role="status"><strong>{describeLog(runoff, t)}</strong></p>}
      {condemned && <p className="woodcut-ask" role="status"><strong>{t('lastWord.others', { player: condemned.name })}</strong></p>}
    </>
  );
}
