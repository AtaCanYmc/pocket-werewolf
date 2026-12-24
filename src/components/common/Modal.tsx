import React, { useLayoutEffect, useRef } from 'react';

interface ModalProps {
  label: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * A native modal dialog. The browser keeps the focus inside it, closes it with
 * Escape and gives the focus back to the button that opened it.
 */
export default function Modal({ label, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      // Escape. The close event can arrive much later, so do not wait for it.
      onCancel={e => { e.preventDefault(); onClose(); }}
      // A browser may close the dialog without asking. Strict Mode closes and
      // reopens it, so check that it is really closed.
      onClose={e => { if (!e.currentTarget.open) onClose(); }}
      className="fixed inset-0 z-50 m-0 w-full h-full max-w-none max-h-none border-0 flex items-center justify-center p-3 sm:p-4 bg-black/80 text-inherit backdrop-blur-sm animate-fade-in"
    >
      {children}
    </dialog>
  );
}
