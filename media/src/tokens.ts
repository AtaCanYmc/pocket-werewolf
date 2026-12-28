import { ROLES } from '@/config/roles';
import type { FormatId } from './types';

/** Exact Woodcut Almanac palette from src/woodcut/woodcut.css. */
export const PALETTE = {
  day: {
    ink: '#16211f',
    paper: '#b9c8c0',
    red: '#a3231f',
    onRed: '#ffffff',
  },
  night: {
    ink: '#cbd8d1',
    paper: '#0f1a1b',
    red: '#e2574c',
    onRed: '#0f1a1b',
  },
} as const;

export const FONTS = {
  display: "'Grenze Gotisch', Georgia, serif",
  body: "'Atkinson Hyperlegible', system-ui, sans-serif",
} as const;

export const FORMAT_SPECS: Record<FormatId, { width: number; height: number; label: string }> = {
  '16:9': { width: 1920, height: 1080, label: '16:9 (1920×1080)' },
  '9:16': { width: 1080, height: 1920, label: '9:16 (1080×1920)' },
  '3:4': { width: 1080, height: 1440, label: '3:4 (1080×1440)' },
  '4:5': { width: 1080, height: 1350, label: '4:5 (1080×1350)' },
  '1:1': { width: 1080, height: 1080, label: '1:1 (1080×1080)' },
  'thumb-yt': { width: 1280, height: 720, label: 'YouTube Thumb (1280×720)' },
  'thumb-short': { width: 1080, height: 1920, label: 'Short Cover (1080×1920)' },
};

/** Safe-zone insets for vertical social platforms (YouTube Shorts, Instagram Reels, TikTok). */
export const SAFE_ZONES_9_16 = {
  top: 140,
  bottom: 340,
  left: 64,
  right: 160,
} as const;

/** Verified product facts derived directly from the repository. */
export const GAME_FACTS = {
  roleCount: Object.keys(ROLES).length,
  playUrl: 'pocketwerewolf.com.tr',
  siteUrl: 'about.pocketwerewolf.com.tr',
  minPlayers: 3,
  maxTvPlayers: 16,
  languages: ['tr', 'en', 'fr', 'de'] as const,
} as const;

export const FPS = 30;

export function captureUrl(lang: string, name: string): string {
  return `/captures/${lang}/${name}.png`;
}
