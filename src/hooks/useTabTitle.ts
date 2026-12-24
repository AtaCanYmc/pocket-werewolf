import { useEffect } from 'react';
import { useTranslation } from '@/context/LanguageContext';
import { Room } from '@/types/game';

/** Shows the phase in the browser tab, for players who talk to each other in another one. */
export function useTabTitle(room: Room | null): void {
  const { t } = useTranslation();
  const phase = room && t(`spectator.phase.${room.status}`, { round: room.round });

  useEffect(() => {
    if (!phase) return;
    const original = document.title;
    document.title = `${phase} · Pocket Werewolf`;
    return () => { document.title = original; };
  }, [phase]);
}
