import type { LanguageCode, RoleId } from '@/types/game';
import type { SoundName } from '@/utils/sounds';

export type CompositionId =
  | 'launch-trailer'
  | 'vertical-trailer-30'
  | 'vertical-trailer-15'
  | 'night-math'
  | 'role-spotlight'
  | 'reel-types'
  | 'reel-confession'
  | 'reel-hunter'
  | 'reel-ghost'
  | 'reel-lovers'
  | 'reel-tells'
  | 'reel-evening'
  | 'reel-narrator'
  | 'reel-story'
  | 'reel-countdown'
  | 'reel-tombala'
  | 'reel-tv'
  | 'reel-cards'
  | 'reel-ai'
  | 'reel-how-to'
  | 'post-how-to'
  | 'post-who'
  | 'post-riddle'
  | 'post-jester'
  | 'post-tv'
  | 'post-decks'
  | 'post-print'
  | 'post-plaques'
  | 'post-cover'
  | 'post-bingo'
  | 'post-dilemma'
  | 'post-evening'
  | 'post-suspects'
  | 'post-roles'
  | 'post-tips'
  | 'post-wolf'
  | 'post-mixups'
  | 'post-night'
  | 'post-excuses'
  | 'stories'
  | 'thumbnail';

export type FormatId = '16:9' | '9:16' | '3:4' | '4:5' | '1:1' | 'thumb-yt' | 'thumb-short';

export type MediaSoundName = SoundName | 'tap' | 'page_turn' | 'sonic_logo' | 'drum_pulse';

export interface AudioCue {
  frame: number;
  sound: MediaSoundName;
  gain?: number;
  pan?: number;
}

export interface SubtitleCue {
  startFrame: number;
  endFrame: number;
  text: string;
}

export interface RenderOptions {
  composition: CompositionId;
  format: FormatId;
  lang: LanguageCode;
  role: RoleId;
  showSafeZones: boolean;
}

export interface CompositionMeta {
  id: CompositionId;
  title: string;
  fps: number;
  totalFrames: number;
  width: number;
  height: number;
  thumbnailFrame: number;
  audioCues: AudioCue[];
  subtitles: SubtitleCue[];
  requiredCaptures: string[];
  /** A recording in `media/vo/` that the scenes are timed to */
  voiceover?: string;
  /** Every frame is a picture of its own, and there is no video */
  isStills?: boolean;
}

export interface MediaRenderHandle {
  setFrame: (frame: number) => Promise<void>;
  getMeta: () => CompositionMeta;
  checkOverflow: () => { ok: boolean; issues: string[] };
}

declare global {
  interface Window {
    __MEDIA_RENDER__?: MediaRenderHandle;
  }
}
