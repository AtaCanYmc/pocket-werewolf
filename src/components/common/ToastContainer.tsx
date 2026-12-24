import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from '@/context/LanguageContext';
import { useToast } from '@/context/ToastContext';
import { X } from 'lucide-react';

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
      className="fixed inset-auto top-[max(1rem,var(--sat))] right-4 left-4 sm:left-auto w-auto sm:w-96 z-[9999] m-0 p-0 border-0 bg-transparent text-inherit overflow-visible flex flex-col gap-2.5 pointer-events-none"
    >
      {toasts.map(toast => (
        <div
          key={toast.id}
          className="woodcut-toast pointer-events-auto"
          data-type={toast.type}
          role="alert"
        >
          <p className="flex-1 min-w-0 break-words">
            {toast.message}
          </p>
          <button
            onClick={() => dismissToast(toast.id)}
            className="touch-target grid place-items-center flex-none"
            aria-label={t('modals.close')}
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
