import React from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';

/** The rule that changes today's vote, in a room that plays with village events. */
export default function DayEvent() {
  const { room } = useGame();
  const { t } = useTranslation();
  if (!room?.settings?.dayEvent || (room.status !== 'day' && room.status !== 'voting')) return null;

  return (
    <p className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-500/50 text-xs sm:text-sm font-medium text-center text-amber-900 dark:text-amber-200">
      {t(`events.${room.settings.dayEvent}`)}
    </p>
  );
}
