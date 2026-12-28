import TitleCut from '@/woodcut/TitleCut';
import { CAST } from '../cast';
import { BigHead, Title } from '../components/Cuts';
import { WoodcutStage } from '../components/WoodcutStage';
import { FONTS, FORMAT_SPECS, FPS, GAME_FACTS } from '../tokens';
import type { CompositionMeta } from '../types';

const { width: WIDTH, height: HEIGHT } = FORMAT_SPECS['3:4'];
const LANDSCAPE = 1100;

/** From left to right. Instagram puts the newest post on the left, so the first frame is the one on the right. */
const PARTS: { title?: string; note?: string }[] = [
  { title: 'Aranızda biri kurt.', note: 'Kim olduğunu saklıyor.' },
  {},
  { title: 'Bulun onu.', note: GAME_FACTS.playUrl },
];

const VILLAGE = [...CAST, { name: 'Dara', id: '00000000-0000-4000-8000-000000000009' }];

export function getProfileCoverMeta(): CompositionMeta {
  return {
    id: 'post-cover',
    title: 'Post — One picture across three posts',
    fps: FPS,
    totalFrames: PARTS.length,
    width: WIDTH,
    height: HEIGHT,
    thumbnailFrame: 0,
    audioCues: [],
    subtitles: [],
    requiredCaptures: [],
    isStills: true,
  };
}

/** The cover of the game, three posts wide: they lie next to each other in the grid of the profile. */
export function ProfileCover({ frame }: { frame: number }) {
  const part = PARTS.length - 1 - Math.min(frame, PARTS.length - 1);
  const { title, note } = PARTS[part];

  return (
    <WoodcutStage width={WIDTH} height={HEIGHT} phase="night" isBorderless>
      <div className="media-cover" style={{ position: 'absolute', top: 0, left: `${-part * WIDTH}px`, width: `${PARTS.length * WIDTH}px`, height: `${LANDSCAPE}px` }}>
        <TitleCut />
      </div>
      <div style={{ position: 'absolute', inset: `${LANDSCAPE}px 0 0`, background: 'var(--paper)', borderTop: '8px solid var(--ink)', display: 'flex', alignItems: 'end', justifyContent: 'space-evenly' }}>
        {VILLAGE.slice(part * 3, part * 3 + 3).map(who => <BigHead key={who.id} who={who} width={300} />)}
      </div>
      {title && (
        <div style={{ position: 'absolute', top: '200px', left: '110px', right: '110px', padding: '56px 40px 60px', boxSizing: 'border-box', border: '8px solid var(--ink)', background: 'var(--paper)', textAlign: 'center' }}>
          <Title size={170}>{title}</Title>
          <p style={{ margin: '36px 0 0', fontFamily: FONTS.body, fontSize: '54px', fontWeight: 700, lineHeight: 1.2 }}>{note}</p>
        </div>
      )}
    </WoodcutStage>
  );
}
