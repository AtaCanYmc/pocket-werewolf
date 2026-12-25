import type { ReactNode } from 'react';
import type { CompositionId, CompositionMeta, RenderOptions } from '../types';
import { getLaunchTrailerMeta, LaunchTrailer } from './LaunchTrailer';
import { getNightMathMeta, NightMathShort } from './NightMathShort';
import { getRoleSpotlightMeta, RoleSpotlight } from './RoleSpotlight';
import { getThumbnailMeta, Thumbnail } from './Thumbnail';
import { getVerticalTrailerMeta, VerticalTrailer } from './VerticalTrailer';

export interface RegisteredComposition {
  id: CompositionId;
  label: string;
  defaultFormat: RenderOptions['format'];
  getMeta: (options: RenderOptions) => CompositionMeta;
  render: (frame: number, options: RenderOptions) => ReactNode;
}

export const COMPOSITIONS: Record<CompositionId, RegisteredComposition> = {
  'launch-trailer': {
    id: 'launch-trailer',
    label: 'Official Launch Trailer (48s · 16:9)',
    defaultFormat: '16:9',
    getMeta: getLaunchTrailerMeta,
    render: (frame, options) => <LaunchTrailer frame={frame} options={options} />,
  },
  'vertical-trailer-30': {
    id: 'vertical-trailer-30',
    label: 'Vertical Trailer (30s · 9:16)',
    defaultFormat: '9:16',
    getMeta: options => getVerticalTrailerMeta(options, 30),
    render: (frame, options) => <VerticalTrailer frame={frame} options={options} seconds={30} />,
  },
  'vertical-trailer-15': {
    id: 'vertical-trailer-15',
    label: 'Vertical Trailer (15s · 9:16)',
    defaultFormat: '9:16',
    getMeta: options => getVerticalTrailerMeta(options, 15),
    render: (frame, options) => <VerticalTrailer frame={frame} options={options} seconds={15} />,
  },
  'night-math': {
    id: 'night-math',
    label: 'Pilot #2 — Night Math (22s · 9:16)',
    defaultFormat: '9:16',
    getMeta: getNightMathMeta,
    render: (frame, options) => <NightMathShort frame={frame} options={options} />,
  },
  'role-spotlight': {
    id: 'role-spotlight',
    label: 'Pilot #3/#4 — Role Spotlight (20s · 9:16)',
    defaultFormat: '9:16',
    getMeta: getRoleSpotlightMeta,
    render: (frame, options) => <RoleSpotlight frame={frame} options={options} />,
  },
  thumbnail: {
    id: 'thumbnail',
    label: 'Thumbnail / Cover',
    defaultFormat: 'thumb-yt',
    getMeta: getThumbnailMeta,
    render: (frame, options) => <Thumbnail frame={frame} options={options} />,
  },
};
