import React, { useState } from 'react';
import { Ban } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';

/** Shows the host who was removed from the lobby, and lets them back in. */
export default function BlockedPlayers() {
  const { isHost, blockedPlayers, unblockPlayer } = useGame();
  const { t } = useTranslation();
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const unblock = async (id: string) => {
    haptics.tap();
    setIsSaving(true);
    await unblockPlayer(id);
    setIsSaving(false);
  };

  if (!isHost || blockedPlayers.length === 0) return null;

  return (
    <section aria-label={t('blocked.title')} className="mt-3 space-y-2">
      <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
        <Ban className="w-3.5 h-3.5" aria-hidden="true" />
        {t('blocked.title')}
      </h4>
      <ul className="space-y-2">
        {blockedPlayers.map(p => (
          <li key={p.id} className="flex items-center justify-between gap-3 pl-3 rounded-xl bg-surface-light border border-surface-border">
            <span className="truncate text-sm text-slate-700 dark:text-slate-300">{p.name}</span>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => unblock(p.id)}
              aria-label={`${t('blocked.unblock')}: ${p.name}`}
              className="touch-target flex-shrink-0 px-3 text-xs font-semibold text-indigo-700 dark:text-indigo-300 disabled:opacity-40"
            >
              {t('blocked.unblock')}
            </button>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-slate-600 dark:text-slate-400">{t('blocked.hint')}</p>
    </section>
  );
}
