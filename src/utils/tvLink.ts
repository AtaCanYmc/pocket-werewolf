import { appUrl } from '@/utils/joinUrl';

/** The address that turns a browser into a TV. With the code of a waiting TV it is for the host's phone. */
export const tvUrl = (code?: string): string => `${appUrl()}/?tv${code ? `=${code}` : ''}`;

const param = () => new URLSearchParams(window.location.search).get('tv');

export const isTvLink = (): boolean => param() === '';
export const tvCodeFromUrl = (): string | null => param()?.trim().toUpperCase() || null;

/** Takes the TV out of the address, so that it does not come back with a reload. */
export function forgetTvLink(): void {
  const url = new URL(window.location.href);
  url.searchParams.delete('tv');
  window.history.replaceState({}, '', url);
}
