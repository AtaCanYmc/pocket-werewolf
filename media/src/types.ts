import type { LanguageCode, RoleId } from '@/types/game';
import type { SoundName } from '@/utils/sounds';

export type CompositionId =
  | 'launch-trailer'
  | 'vertical-trailer-30'
  | 'vertical-trailer-15'
  | 'night-math'
  | 'role-spotlight'
  | 'thumbnail';

export type FormatId = '16:9' | '9:16' | '1:1' | 'thumb-yt' | 'thumb-short';

export type TrailerOpening = 'mechanic' | 'emotion';

export type MediaSoundName = SoundName | 'tap' | 'sonic_logo' | 'drum_pulse';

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
  opening: TrailerOpening;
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
