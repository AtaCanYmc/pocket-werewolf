import type { ReactNode } from 'react';
import { ROLES } from '@/config/roles';
import type { RoleId } from '@/types/game';
import Head from '@/woodcut/Head';
import RoleCut from '@/woodcut/RoleCut';
import WolfAndSun from '@/woodcut/WolfAndSun';
import { PhoneFrame, TvFrame } from '../components/DeviceFrames';
import { KnifeWipe } from '../components/KnifeWipe';
import { SonicLogoEndcard } from '../components/SonicLogoEndcard';
import { WoodcutStage } from '../components/WoodcutStage';
import { getMarketingCopy, getStoryCopy } from '../copy';
import { captureUrl, FONTS, FORMAT_SPECS, FPS } from '../tokens';
import type { AudioCue, CompositionMeta, RenderOptions, SubtitleCue } from '../types';

/** The same people as in `media/scripts/capture.mjs`. The game draws a head from the ID. */
const CAST = ['Ada', 'Bora', 'Cem', 'Deniz', 'Ece', 'Fikret', 'Gizem', 'Hakan'].map((name, seat) => ({ name, id: `00000000-0000-4000-8000-00000000000${seat + 1}` }));
const [ADA, , CEM, , ECE, FIKRET] = CAST;
const SPEAKERS = [ECE, CEM, ADA, FIKRET];
/** Everyone who votes for Fikret, in the order of the captured vote */
const VOTERS = [0, 1, 3, 4, 7].map(seat => CAST[seat]);
const ALL_ROLES = Object.keys(ROLES) as RoleId[];

/** First frame of each scene. Everything falls on a beat of 15 frames. */
const AT = {
  cast: 0, wolfAmong: 75, phones: 120, noClue: 225, hunt: 300, dawn: 390, dead: 450, talk: 540, vote: 780,
  tally: 885, hanged: 960, relief: 1005, jester: 1050, wanted: 1110, wins: 1155, wolf: 1230, wolfIs: 1275, roles: 1320, end: 1440,
} as const;
const TOTAL_FRAMES = 1560; // 52 s
const LINE_FRAMES = 60;

/** Which phone is touched on which frame. The wolf's, the first, is one of them. */
const TAPS = [[135, 3], [150, 6], [157, 1], [172, 0], [187, 5], [195, 2], [210, 7], [217, 4], [232, 1], [247, 6], [255, 3], [270, 0], [277, 5], [285, 2]];

export function getLaunchTrailerMeta(options: RenderOptions): CompositionMeta {
  const story = getStoryCopy(options.lang);
  const spec = FORMAT_SPECS['16:9'];
  const cue = (frame: number, sound: AudioCue['sound'], gain: number): AudioCue => ({ frame, sound, gain });

  const audioCues: AudioCue[] = [
    ...CAST.map((_, i) => cue(i * 7, 'tap', 0.7)),
    cue(AT.wolfAmong, 'night', 1),
    cue(AT.phones, 'call', 0.6),
    ...TAPS.map(([frame], i) => cue(frame, 'tap', i % 3 ? 0.45 : 0.65)),
    cue(AT.noClue, 'drum_pulse', 0.6),
    cue(AT.hunt, 'call', 0.6), cue(AT.hunt + 45, 'tap', 1), cue(AT.hunt + 52, 'drum_pulse', 0.7),
    cue(AT.dawn, 'dawn', 1), cue(AT.dead, 'call', 0.5), cue(AT.dead + 15, 'death', 0.85),
    ...SPEAKERS.map((_, i) => cue(AT.talk + i * LINE_FRAMES, 'call', 0.7)),
    ...SPEAKERS.map((_, i) => cue(AT.talk + i * LINE_FRAMES + 30, 'tap', 0.4)),
    cue(AT.vote, 'call', 0.6),
    ...VOTERS.map((_, i) => cue(AT.vote + 15 + i * 15, 'drum_pulse', 0.4 + i * 0.1)),
    cue(AT.tally, 'call', 0.6),
    // After the strike the sound stops, until the page turns
    cue(AT.hanged + 15, 'death', 1),
    cue(AT.jester, 'page_turn', 1), cue(AT.jester + 6, 'alone', 0.9),
    cue(AT.wanted, 'drum_pulse', 0.6), cue(AT.wins, 'call', 0.7),
    cue(AT.wolf, 'night', 0.9), cue(AT.wolfIs, 'wolves', 1),
    ...ALL_ROLES.map((_, i) => cue(AT.roles + i * 3, 'tap', 0.35 + i * 0.02)),
    cue(AT.roles + 75, 'drum_pulse', 0.8),
    cue(AT.end, 'sonic_logo', 1),
  ];

  const line = (startFrame: number, endFrame: number, text: string): SubtitleCue => ({ startFrame, endFrame, text });
  const subtitles = [
    line(AT.cast, AT.wolfAmong, story.friends),
    line(AT.wolfAmong, AT.phones, story.oneIsWolf),
    line(AT.phones, AT.noClue, story.whichOne),
    line(AT.noClue, AT.hunt, `${story.noClue} ${story.noClueWhy}`),
    line(AT.hunt, AT.dawn, story.hunts),
    line(AT.dawn, AT.dead, story.dawn),
    line(AT.dead, AT.talk, story.dead),
    ...SPEAKERS.map((who, i) => line(AT.talk + i * LINE_FRAMES, AT.talk + (i + 1) * LINE_FRAMES, `${who.name}: ${story.lines[i]}`)),
    line(AT.vote, AT.hanged, story.vote),
    line(AT.relief, AT.jester, story.relief),
    line(AT.jester, AT.wanted, story.jester),
    line(AT.wanted, AT.wins, story.wanted),
    line(AT.wins, AT.wolf, story.wins),
    line(AT.wolf, AT.wolfIs, story.andWolf),
    line(AT.wolfIs, AT.roles, story.wolfIs),
    line(AT.roles, AT.end, `${story.roles} ${story.noModerator}`),
    line(AT.end + 24, TOTAL_FRAMES, `pocketwerewolf.com.tr. ${getMarketingCopy(options.lang).ctaBadge}`),
  ];

  return {
    id: 'launch-trailer',
    title: 'Launch Trailer',
    fps: FPS,
    totalFrames: TOTAL_FRAMES,
    width: spec.width,
    height: spec.height,
    thumbnailFrame: AT.wolfAmong + 30,
    audioCues,
    subtitles,
    requiredCaptures: ['phone-night-wolf', 'phone-night-villager', 'story-night', 'tv-dawn', 'story-tv-voting', 'story-tv-end'],
  };
}

function Title({ children, size = 150 }: { children: ReactNode; size?: number }) {
  return (
    <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: `${size}px`, fontWeight: 800, lineHeight: 0.95, textWrap: 'balance' }}>
      {children}
    </h1>
  );
}

const Note = ({ children }: { children: ReactNode }) => (
  <p style={{ margin: 0, fontFamily: FONTS.body, fontSize: '44px', fontWeight: 700, lineHeight: 1.25, textWrap: 'balance' }}>{children}</p>
);

/** A head as wide as its box, because the game gives it a fixed size. */
function BigHead({ who, width, isAlive = true }: { who: (typeof CAST)[number]; width: number; isAlive?: boolean }) {
  return (
    <div className="media-head" style={{ width: `${width}px`, height: `${Math.round((width * 106) / 112)}px`, flex: 'none' }}>
      <Head id={who.id} avatar="" isAlive={isAlive} />
    </div>
  );
}

/** One picture and its words, next to each other */
function Spread({ picture, children }: { picture: ReactNode; children: ReactNode }) {
  return (
    <div style={{ position: 'absolute', inset: '70px 120px', display: 'flex', alignItems: 'center', gap: '100px' }}>
      <div style={{ flex: 'none' }}>{picture}</div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '36px' }}>{children}</div>
    </div>
  );
}

/** A picture over a line of words, both in the middle */
function Poster({ picture, children }: { picture: ReactNode; children: ReactNode }) {
  return (
    <div style={{ position: 'absolute', inset: '64px 90px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '48px', textAlign: 'center' }}>
      {picture}
      {children}
    </div>
  );
}

const RoleCard = ({ role, height }: { role: RoleId; height: number }) => (
  <div className="media-role" style={{ width: `${Math.round((height * 330) / 460)}px`, height: `${height}px`, border: '8px solid var(--ink)', boxSizing: 'border-box', overflow: 'hidden' }}>
    <RoleCut role={role} />
  </div>
);

export function LaunchTrailer({ frame, options }: { frame: number; options: RenderOptions }) {
  const { lang } = options;
  const story = getStoryCopy(lang);
  const { width, height } = FORMAT_SPECS['16:9'];
  const isNight = (frame >= AT.wolfAmong && frame < AT.dawn) || (frame >= AT.wolf && frame < AT.roles) || frame >= AT.end;
  const cuts = [AT.phones, AT.hunt, AT.dawn, AT.dead, AT.talk, AT.vote, AT.tally, AT.hanged, AT.jester, AT.wins, AT.wolf, AT.roles];
  const cut = cuts.filter(start => frame >= start).at(-1);

  let scene: ReactNode;
  if (frame < AT.phones) {
    scene = (
      <Poster picture={
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 204px)', gap: '14px' }}>
          {CAST.map((who, i) => (
            <div key={who.id} style={{ borderBottom: '8px solid var(--ink)', visibility: frame >= i * 7 ? 'visible' : 'hidden' }}>
              <BigHead who={who} width={204} />
            </div>
          ))}
        </div>
      }>
        <Title size={240}>{frame < AT.wolfAmong ? story.friends : story.oneIsWolf}</Title>
      </Poster>
    );
  } else if (frame < AT.hunt) {
    scene = (
      <Poster picture={
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 196px)', gap: '18px' }}>
          {CAST.map((who, seat) => {
            const isTouched = TAPS.some(([at, phone]) => phone === seat && frame >= at && frame < at + 8);
            return (
              <div key={who.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', transform: isTouched ? 'translateY(10px)' : undefined }}>
                <BigHead who={who} width={120} />
                <div style={{ outline: isTouched ? '10px solid var(--ink)' : undefined }}>
                  <PhoneFrame src={captureUrl(lang, seat === 0 ? 'phone-night-wolf' : 'phone-night-villager')} alt="" width={196} height={424} />
                </div>
              </div>
            );
          })}
        </div>
      }>
        <div style={{ height: '236px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
          <Title>{frame < AT.noClue ? story.whichOne : story.noClue}</Title>
          {frame >= AT.noClue && <Note>{story.noClueWhy}</Note>}
        </div>
      </Poster>
    );
  } else if (frame < AT.dawn) {
    scene = (
      <Spread picture={
        <div style={{ width: '860px', height: '900px', border: '8px solid var(--ink)', overflow: 'hidden' }}>
          <img src={captureUrl(lang, frame < AT.hunt + 45 ? 'phone-night-wolf' : 'story-night')} alt="" style={{ display: 'block', width: '100%', marginTop: '-900px' }} />
        </div>
      }>
        <Title>{story.hunts}</Title>
      </Spread>
    );
  } else if (frame < AT.dead) {
    const sunStep = Math.min(3, Math.floor((frame - AT.dawn) / 8));
    scene = (
      <>
        <div className="media-cover" style={{ position: 'absolute', inset: 0, transform: `translateY(${(3 - sunStep) * 90}px)` }}><WolfAndSun hasWolf={false} /></div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '34px 0 66px', textAlign: 'center', background: 'var(--paper)' }}><Title>{story.dawn}</Title></div>
      </>
    );
  } else if (frame < AT.talk) {
    scene = <Poster picture={<TvFrame src={captureUrl(lang, 'tv-dawn')} alt="" width={1280} height={720} />}><Title>{story.dead}</Title></Poster>;
  } else if (frame < AT.vote) {
    const turn = Math.floor((frame - AT.talk) / LINE_FRAMES);
    const isLeft = turn % 2 === 0;
    scene = (
      <div style={{ position: 'absolute', inset: '70px 120px', display: 'flex', flexDirection: isLeft ? 'row' : 'row-reverse', alignItems: 'center', gap: '90px' }}>
        <div style={{ transform: isLeft ? undefined : 'scaleX(-1)' }}><BigHead who={SPEAKERS[turn]} width={820} /></div>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '30px' }}>
          <Note>{SPEAKERS[turn].name}</Note>
          <Title size={132}>{story.lines[turn]}</Title>
        </div>
      </div>
    );
  } else if (frame < AT.tally) {
    const votes = Math.min(VOTERS.length, Math.max(0, Math.floor((frame - AT.vote) / 15)));
    scene = (
      <Spread picture={<BigHead who={FIKRET} width={820} />}>
        <Title size={132}>{story.vote}</Title>
        <div style={{ display: 'flex', gap: '14px', height: '136px' }}>
          {VOTERS.slice(0, votes).map(who => <BigHead key={who.id} who={who} width={136} />)}
        </div>
        <div style={{ alignSelf: 'flex-start', padding: '0 44px 18px', background: 'var(--red)', color: 'var(--on-red)', visibility: votes ? 'visible' : 'hidden' }}>
          <Title size={240}>{votes}</Title>
        </div>
      </Spread>
    );
  } else if (frame < AT.hanged) {
    scene = <Poster picture={<TvFrame src={captureUrl(lang, 'story-tv-voting')} alt="" width={1640} height={922} />}>{null}</Poster>;
  } else if (frame < AT.jester) {
    scene = (
      <Spread picture={<BigHead who={FIKRET} width={900} isAlive={frame < AT.hanged + 15} />}>
        {frame >= AT.relief && <Title>{story.relief}</Title>}
      </Spread>
    );
  } else if (frame < AT.wins) {
    scene = (
      <Spread picture={<RoleCard role="Jester" height={920} />}>
        <Title size={170}>{frame < AT.wanted ? story.jester : story.wanted}</Title>
      </Spread>
    );
  } else if (frame < AT.wolf) {
    scene = <Poster picture={<TvFrame src={captureUrl(lang, 'story-tv-end')} alt="" width={1280} height={720} />}><Title>{story.wins}</Title></Poster>;
  } else if (frame < AT.roles) {
    const isKnown = frame >= AT.wolfIs;
    scene = (
      <Spread picture={
        <div style={{ width: '820px', display: 'flex', justifyContent: 'center' }}>
          {isKnown ? <RoleCard role="Werewolf" height={920} /> : <BigHead who={ADA} width={820} />}
        </div>
      }>
        <Title size={170}>{isKnown ? story.wolfIs : story.andWolf}</Title>
      </Spread>
    );
  } else if (frame < AT.end) {
    const shown = Math.floor((frame - AT.roles) / 3) + 1;
    scene = (
      <Poster picture={
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, auto)', gap: '14px', justifyContent: 'center' }}>
          {ALL_ROLES.map((role, i) => (
            <div key={role} style={{ visibility: i < shown ? 'visible' : 'hidden' }}><RoleCard role={role} height={218} /></div>
          ))}
        </div>
      }>
        <Title size={150}>{story.roles}</Title>
        <div style={{ height: '60px' }}>{frame >= AT.roles + 75 && <Note>{story.noModerator}</Note>}</div>
      </Poster>
    );
  } else {
    scene = <SonicLogoEndcard localFrame={frame - AT.end} badgeText={getMarketingCopy(lang).ctaBadge} isVertical={false} />;
  }

  return (
    <WoodcutStage width={width} height={height} phase={isNight ? 'night' : 'day'} showSafeZones={options.showSafeZones}>
      {scene}
      {cut !== undefined && frame < AT.end && <KnifeWipe localFrame={frame - cut} durationFrames={8} direction={cut === AT.jester ? 'left' : 'up'} />}
    </WoodcutStage>
  );
}
