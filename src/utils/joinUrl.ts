/** The address of this app without a query. Keeps a subpath, such as the one on GitHub Pages. */
export const appUrl = () => window.location.href.split(/[?#]/)[0].replace(/\/$/, '');

export const joinUrl = (code: string): string => `${appUrl()}/?code=${code}`;

/** The address to type in by hand */
export const shortAppUrl = (): string => appUrl().replace(/^https?:\/\//, '');
