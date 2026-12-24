import { useTranslation } from '@/context/LanguageContext';
import { Mark, usePlayerNotes } from '@/hooks/usePlayerNotes';

/** Shows how this player marked someone. */
export function MarkBadge({ mark }: { mark: Mark | undefined }) {
  const { t } = useTranslation();
  return mark ? <span className="woodcut-tag">{t(`notes.${mark}`)}</span> : null;
}

/** A private notebook for the current game. Closed by default, as neighbours can see the screen. */
export function Notebook() {
  const { text, setText } = usePlayerNotes();
  const { t } = useTranslation();

  return (
    <details className="max-w-3xl w-full mx-auto mt-3 px-3 sm:px-4 text-xs text-slate-600 dark:text-slate-400">
      <summary className="touch-target flex items-center justify-center cursor-pointer hover:text-slate-900 dark:hover:text-white">
        {t('notes.title')}
      </summary>
      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        maxLength={2000}
        rows={5}
        aria-label={t('notes.title')}
        aria-describedby="notes-hint"
        placeholder={t('notes.placeholder')}
        className="w-full p-3 rounded-xl bg-surface-light border border-surface-border text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
      />
      <p id="notes-hint" className="mt-1 text-center">{t('notes.hint')}</p>
    </details>
  );
}
