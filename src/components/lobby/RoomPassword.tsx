import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';

/** Lets the host set, change or remove the password that new players need. */
export default function RoomPassword() {
  const { room, isHost, setRoomPassword } = useGame();
  const { t } = useTranslation();
  const [password, setPassword] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const hasPassword = Boolean(room?.has_password);

  const save = async (next: string) => {
    haptics.tap();
    setIsSaving(true);
    if (await setRoomPassword(next)) setPassword('');
    setIsSaving(false);
  };

  if (!isHost && !hasPassword) return null;

  return (
    <div className="space-y-2">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
        {t(hasPassword ? 'roomPassword.on' : 'roomPassword.title')}
      </p>
      {isHost && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (password.trim()) save(password);
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              maxLength={50}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck="false"
              aria-label={t(hasPassword ? 'roomPassword.change' : 'roomPassword.title')}
              placeholder={t(hasPassword ? 'roomPassword.change' : 'roomPassword.placeholder')}
              className="touch-target flex-1 min-w-[10rem] px-3 rounded-xl bg-surface-light border border-surface-border text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 text-sm focus:outline-none focus:border-slate-500"
            />
            <button
              type="submit"
              disabled={isSaving || !password.trim()}
              className="touch-target px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold transition-colors"
            >
              {t('roomPassword.save')}
            </button>
            {hasPassword && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => save('')}
                className="touch-target px-4 rounded-xl bg-surface-light border border-surface-border text-slate-700 dark:text-slate-300 text-xs font-semibold"
              >
                {t('roomPassword.remove')}
              </button>
            )}
          </form>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">{t('roomPassword.hint')}</p>
        </>
      )}
    </div>
  );
}
