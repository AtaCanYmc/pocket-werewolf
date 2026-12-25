import { useState } from 'react';

/** Hands a link to another app, or copies it where the browser cannot do that. */
export function useShareLink(link: { title: string; text: string; url: string }) {
  const [copied, setCopied] = useState<boolean>(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link.url);
    } catch {
      return; // The browser does not allow it
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
