import type { ReactNode } from 'react';
import type { CompositionId, CompositionMeta, RenderOptions } from '../types';
import { getLaunchTrailerMeta, LaunchTrailer } from './LaunchTrailer';
import { getNightMathMeta, NightMathShort } from './NightMathShort';
import { getRoleSpotlightMeta, RoleSpotlight } from './RoleSpotlight';
import { getProfileCoverMeta, ProfileCover } from './ProfileCover';
import { getSocialStillsMeta, SocialStills } from './SocialStills';
import { getThumbnailMeta, Thumbnail } from './Thumbnail';
import { getVerticalTrailerMeta, VerticalTrailer } from './VerticalTrailer';
import { getVoicedReelMeta, VoicedReel } from './VoicedReel';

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
    label: 'Launch Trailer (52s · 16:9)',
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
  'reel-types': {
    id: 'reel-types',
    label: 'Reel — Four Types (29s · TR voice)',
    defaultFormat: '9:16',
    getMeta: () => getVoicedReelMeta('reel-types'),
    render: (frame, options) => <VoicedReel id="reel-types" frame={frame} options={options} />,
  },
  'reel-confession': {
    id: 'reel-confession',
    label: 'Reel — The Confession (21s · TR voice)',
    defaultFormat: '9:16',
    getMeta: () => getVoicedReelMeta('reel-confession'),
    render: (frame, options) => <VoicedReel id="reel-confession" frame={frame} options={options} />,
  },
  'reel-hunter': {
    id: 'reel-hunter',
    label: 'Reel — The Last Shot (22s · TR voice)',
    defaultFormat: '9:16',
    getMeta: () => getVoicedReelMeta('reel-hunter'),
    render: (frame, options) => <VoicedReel id="reel-hunter" frame={frame} options={options} />,
  },
  'reel-ghost': {
    id: 'reel-ghost',
    label: 'Reel — The Ghost (23s · TR voice)',
    defaultFormat: '9:16',
    getMeta: () => getVoicedReelMeta('reel-ghost'),
    render: (frame, options) => <VoicedReel id="reel-ghost" frame={frame} options={options} />,
  },
  'reel-lovers': {
    id: 'reel-lovers',
    label: 'Reel — The Lovers (28s · TR voice)',
    defaultFormat: '9:16',
    getMeta: () => getVoicedReelMeta('reel-lovers'),
    render: (frame, options) => <VoicedReel id="reel-lovers" frame={frame} options={options} />,
  },
  'reel-tells': {
    id: 'reel-tells',
    label: 'Reel — Three Signs (24s · TR voice)',
    defaultFormat: '9:16',
    getMeta: () => getVoicedReelMeta('reel-tells'),
    render: (frame, options) => <VoicedReel id="reel-tells" frame={frame} options={options} />,
  },
  'reel-evening': {
    id: 'reel-evening',
    label: 'Reel — The Evening (25s · TR voice)',
    defaultFormat: '9:16',
    getMeta: () => getVoicedReelMeta('reel-evening'),
    render: (frame, options) => <VoicedReel id="reel-evening" frame={frame} options={options} />,
  },
  'reel-narrator': {
    id: 'reel-narrator',
    label: 'Reel — The Narrator (25s · TR voice)',
    defaultFormat: '9:16',
    getMeta: () => getVoicedReelMeta('reel-narrator'),
    render: (frame, options) => <VoicedReel id="reel-narrator" frame={frame} options={options} />,
  },
  'reel-story': {
    id: 'reel-story',
    label: 'Reel — One Is the Wolf (26s · TR voice)',
    defaultFormat: '9:16',
    getMeta: () => getVoicedReelMeta('reel-story'),
    render: (frame, options) => <VoicedReel id="reel-story" frame={frame} options={options} />,
  },
  'reel-countdown': {
    id: 'reel-countdown',
    label: 'Reel — New Year Countdown (22s · TR, no voice)',
    defaultFormat: '9:16',
    getMeta: () => getVoicedReelMeta('reel-countdown'),
    render: (frame, options) => <VoicedReel id="reel-countdown" frame={frame} options={options} />,
  },
  'reel-tombala': {
    id: 'reel-tombala',
    label: 'Reel — Not Tombala Again (24s · TR, no voice)',
    defaultFormat: '9:16',
    getMeta: () => getVoicedReelMeta('reel-tombala'),
    render: (frame, options) => <VoicedReel id="reel-tombala" frame={frame} options={options} />,
  },
  'reel-tv': {
    id: 'reel-tv',
    label: 'Reel — On the TV Tonight (TR)',
    defaultFormat: '9:16',
    getMeta: () => getVoicedReelMeta('reel-tv'),
    render: (frame, options) => <VoicedReel id="reel-tv" frame={frame} options={options} />,
  },
  'reel-cards': {
    id: 'reel-cards',
    label: 'Reel — Cards of Paper and Plastic (TR)',
    defaultFormat: '9:16',
    getMeta: () => getVoicedReelMeta('reel-cards'),
    render: (frame, options) => <VoicedReel id="reel-cards" frame={frame} options={options} />,
  },
  'reel-ai': {
    id: 'reel-ai',
    label: 'Reel — The AI Fooled the Village (TR)',
    defaultFormat: '9:16',
    getMeta: () => getVoicedReelMeta('reel-ai'),
    render: (frame, options) => <VoicedReel id="reel-ai" frame={frame} options={options} />,
  },
  'reel-how-to': {
    id: 'reel-how-to',
    label: 'Reel — How to Play (TR)',
    defaultFormat: '9:16',
    getMeta: () => getVoicedReelMeta('reel-how-to'),
    render: (frame, options) => <VoicedReel id="reel-how-to" frame={frame} options={options} />,
  },
  'post-how-to': {
    id: 'post-how-to',
    label: 'Post — How to Play (6 slides · TR)',
    defaultFormat: '4:5',
    getMeta: () => getSocialStillsMeta('post-how-to'),
    render: (frame, options) => <SocialStills id="post-how-to" frame={frame} options={options} />,
  },
  'post-who': {
    id: 'post-who',
    label: 'Post — Who Is Who (TR)',
    defaultFormat: '4:5',
    getMeta: () => getSocialStillsMeta('post-who'),
    render: (frame, options) => <SocialStills id="post-who" frame={frame} options={options} />,
  },
  'post-riddle': {
    id: 'post-riddle',
    label: 'Post — The Riddle (2 slides · TR)',
    defaultFormat: '4:5',
    getMeta: () => getSocialStillsMeta('post-riddle'),
    render: (frame, options) => <SocialStills id="post-riddle" frame={frame} options={options} />,
  },
  'post-jester': {
    id: 'post-jester',
    label: 'Post — The Jester (3 slides · TR)',
    defaultFormat: '4:5',
    getMeta: () => getSocialStillsMeta('post-jester'),
    render: (frame, options) => <SocialStills id="post-jester" frame={frame} options={options} />,
  },
  'post-tv': {
    id: 'post-tv',
    label: 'Post — The TV (4 slides · TR)',
    defaultFormat: '4:5',
    getMeta: () => getSocialStillsMeta('post-tv'),
    render: (frame, options) => <SocialStills id="post-tv" frame={frame} options={options} />,
  },
  'post-decks': {
    id: 'post-decks',
    label: 'Post — Decks (6 slides · TR)',
    defaultFormat: '4:5',
    getMeta: () => getSocialStillsMeta('post-decks'),
    render: (frame, options) => <SocialStills id="post-decks" frame={frame} options={options} />,
  },
  'post-print': {
    id: 'post-print',
    label: 'Post — Cards to Print (5 slides · TR)',
    defaultFormat: '4:5',
    getMeta: () => getSocialStillsMeta('post-print'),
    render: (frame, options) => <SocialStills id="post-print" frame={frame} options={options} />,
  },
  'post-plaques': {
    id: 'post-plaques',
    label: 'Post — 3D Plaques (5 slides · TR)',
    defaultFormat: '4:5',
    getMeta: () => getSocialStillsMeta('post-plaques'),
    render: (frame, options) => <SocialStills id="post-plaques" frame={frame} options={options} />,
  },
  'post-bingo': {
    id: 'post-bingo',
    label: 'Post — Village Bingo (TR)',
    defaultFormat: '3:4',
    getMeta: () => getSocialStillsMeta('post-bingo'),
    render: (frame, options) => <SocialStills id="post-bingo" frame={frame} options={options} />,
  },
  'post-dilemma': {
    id: 'post-dilemma',
    label: 'Post — The Seer’s Dilemma (TR)',
    defaultFormat: '3:4',
    getMeta: () => getSocialStillsMeta('post-dilemma'),
    render: (frame, options) => <SocialStills id="post-dilemma" frame={frame} options={options} />,
  },
  'post-evening': {
    id: 'post-evening',
    label: 'Post — Just One Game (TR)',
    defaultFormat: '3:4',
    getMeta: () => getSocialStillsMeta('post-evening'),
    render: (frame, options) => <SocialStills id="post-evening" frame={frame} options={options} />,
  },
  'post-suspects': {
    id: 'post-suspects',
    label: 'Post — Whom Do You Hang? (TR)',
    defaultFormat: '3:4',
    getMeta: () => getSocialStillsMeta('post-suspects'),
    render: (frame, options) => <SocialStills id="post-suspects" frame={frame} options={options} />,
  },
  'post-roles': {
    id: 'post-roles',
    label: 'Post — All 21 Roles (TR)',
    defaultFormat: '3:4',
    getMeta: () => getSocialStillsMeta('post-roles'),
    render: (frame, options) => <SocialStills id="post-roles" frame={frame} options={options} />,
  },
  'post-tips': {
    id: 'post-tips',
    label: 'Post — First Game (6 slides · TR)',
    defaultFormat: '3:4',
    getMeta: () => getSocialStillsMeta('post-tips'),
    render: (frame, options) => <SocialStills id="post-tips" frame={frame} options={options} />,
  },
  'post-wolf': {
    id: 'post-wolf',
    label: 'Post — You Are the Wolf (6 slides · TR)',
    defaultFormat: '3:4',
    getMeta: () => getSocialStillsMeta('post-wolf'),
    render: (frame, options) => <SocialStills id="post-wolf" frame={frame} options={options} />,
  },
  'post-mixups': {
    id: 'post-mixups',
    label: 'Post — Roles People Mix Up (6 slides · TR)',
    defaultFormat: '3:4',
    getMeta: () => getSocialStillsMeta('post-mixups'),
    render: (frame, options) => <SocialStills id="post-mixups" frame={frame} options={options} />,
  },
  'post-night': {
    id: 'post-night',
    label: 'Post — The Story of a Night (6 slides · TR)',
    defaultFormat: '3:4',
    getMeta: () => getSocialStillsMeta('post-night'),
    render: (frame, options) => <SocialStills id="post-night" frame={frame} options={options} />,
  },
  'post-excuses': {
    id: 'post-excuses',
    label: 'Post — Five Excuses (7 slides · TR)',
    defaultFormat: '3:4',
    getMeta: () => getSocialStillsMeta('post-excuses'),
    render: (frame, options) => <SocialStills id="post-excuses" frame={frame} options={options} />,
  },
  'post-cover': {
    id: 'post-cover',
    label: 'Post — Profile Cover (3 posts · TR)',
    defaultFormat: '3:4',
    getMeta: getProfileCoverMeta,
    render: frame => <ProfileCover frame={frame} />,
  },
  stories: {
    id: 'stories',
    label: 'Stories (13 · TR)',
    defaultFormat: '9:16',
    getMeta: () => getSocialStillsMeta('stories'),
    render: (frame, options) => <SocialStills id="stories" frame={frame} options={options} />,
  },
  thumbnail: {
    id: 'thumbnail',
    label: 'Thumbnail / Cover',
    defaultFormat: 'thumb-yt',
    getMeta: getThumbnailMeta,
    render: (frame, options) => <Thumbnail frame={frame} options={options} />,
  },
};
