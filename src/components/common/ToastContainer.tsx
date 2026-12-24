import React, { useLayoutEffect, useRef } from 'react';
import { useTranslation } from '@/context/LanguageContext';
import { useToast, ToastType } from '@/context/ToastContext';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const ICONS: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />,
  error: <AlertCircle className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0" />,
  warning: <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0" />,
  info: <Info className="w-5 h-5 text-sky-700 dark:text-sky-400 shrink-0" />
};

const BORDERS: Record<ToastType, string> = {
  success: 'border-emerald-500/30 bg-emerald-100 dark:bg-emerald-950/80 text-emerald-900 dark:text-emerald-100',
  error: 'border-rose-500/30 bg-rose-100 dark:bg-rose-950/80 text-rose-900 dark:text-rose-100',
  warning: 'border-amber-500/30 bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-100',
  info: 'border-sky-500/30 bg-sky-100 dark:bg-sky-950/80 text-sky-900 dark:text-sky-100'
};

export default function ToastContainer() {
  const { toasts, dismissToast } = useToast();
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const newest = toasts.at(-1)?.id;

  // Only a popover can lie above an open dialog, and the one shown last is on top.
  // Older browsers without popovers keep the plain box.
  useLayoutEffect(() => {
    const box = ref.current;
    if (!newest || !box?.showPopover) return;
    box.popover = 'manual';
    if (box.matches(':popover-open')) box.hidePopover();
    box.showPopover();
  }, [newest]);

  if (toasts.length === 0) return null;

  return (
    <div
      ref={ref}
      aria-live="polite"
      aria-atomic="true"
      className="fixed inset-auto top-4 right-4 left-4 sm:left-auto w-auto sm:w-96 z-[9999] m-0 p-0 border-0 bg-transparent overflow-visible flex flex-col gap-2.5 pointer-events-none"
    >
      {toasts.map(toast => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-xl backdrop-blur-md transition-all duration-300 animate-in fade-in slide-in-from-top-2 ${BORDERS[toast.type]}`}
          role="alert"
        >
          <div className="pt-0.5">{ICONS[toast.type]}</div>
          <p className="flex-1 text-xs sm:text-sm font-medium leading-snug break-words">
            {toast.message}
          </p>
          <button
            onClick={() => dismissToast(toast.id)}
            className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0"
            aria-label={t('modals.close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
