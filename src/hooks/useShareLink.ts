import { useEffect, useState } from 'react';

/** The old way, for browsers inside other apps such as Instagram, which refuse the clipboard. */
function copyByHand(text: string): boolean {
  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = true;
  field.style.cssText = 'position: fixed; opacity: 0';
  const focused = document.activeElement as HTMLElement | null;
  // Nothing outside of an open dialog can be selected
  (focused?.closest('dialog, [role="dialog"]') ?? document.body).append(field);
  field.focus({ preventScroll: true });
  field.select();
  const isCopied = document.execCommand('copy');
  field.remove();
  focused?.focus();
  return isCopied;
}

/** Hands a link to another app, or copies it where the browser cannot do that. */
export function useShareLink(link: { title: string; text: string; url: string }) {
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link.url);
    } catch {
      if (!copyByHand(link.url)) return;
    }
    setCopied(true);
  };

  const share = async () => {
    try {
      await navigator.share(link);
    } catch {
      // Closed without sharing
    }
  };

  return { canShare: typeof Reflect.get(navigator, 'share') === 'function', copied, copy, share };
}
