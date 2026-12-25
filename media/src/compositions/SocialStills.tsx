import type { ReactNode } from 'react';
import type { RoleId } from '@/types/game';
import WolfAndSun from '@/woodcut/WolfAndSun';
import { RoleCard, Title } from '../components/Cuts';
import { PhoneFrame } from '../components/DeviceFrames';
import { WoodcutStage } from '../components/WoodcutStage';
import { captureUrl, FONTS, FORMAT_SPECS, FPS, GAME_FACTS } from '../tokens';
import type { CompositionMeta, FormatId, RenderOptions } from '../types';

export type StillsId = 'post-how-to' | 'post-who' | 'stories';

interface Still {
  title: string;
  note?: string;
  picture: ReactNode;
  isNight?: boolean;
}

/** The upper part of a phone, so that its text can be read in a feed */
const phone = (name: string, width: number, height: number, label?: string) => <PhoneFrame src={captureUrl('tr', name)} alt="" width={width} height={height} label={label} />;
const wolfAndSun = (width: number, height: number) => (
  <div className="media-cover" style={{ width: `${width}px`, height: `${height}px`, border: '6px solid var(--ink)', overflow: 'hidden' }}><WolfAndSun /></div>
);

const TYPES: [RoleId, string][] = [
  ['Werewolf', '“Ben köylüyüm” der.'],
  ['Seer', 'Bilir, kimse inanmaz.'],
  ['Doctor', 'Yanlış kişiyi korur.'],
  ['Jester', 'Asılmak için uğraşır.'],
];

/** Turkish pictures for Instagram. Every frame is one of them. */
const STILLS: Record<StillsId, { title: string; format: FormatId; stills: Still[] }> = {
  'post-how-to': {
    title: 'Post — How to play (6 slides)',
    format: '4:5',
    stills: [
      { title: 'Kartlar evde mi kaldı?', note: 'Vampir Köylü’yü telefonla oynayın.', picture: wolfAndSun(860, 640), isNight: true },
      { title: '1. Biri oda açsın.', note: `${GAME_FACTS.playUrl}. İndirme yok, üyelik yok.`, picture: phone('phone-menu', 420, 820), isNight: true },
      { title: '2. Herkes odaya gelsin.', note: 'Karekodla ya da dört harfli kodla. En az 3 kişi.', picture: phone('phone-lobby', 520, 795) },
      { title: '3. Geceyi telefonlar yönetsin.', note: 'Uyuyanlar da ekrana dokunur, kurt belli olmaz.', picture: <div style={{ display: 'flex', gap: '28px' }}>{phone('phone-night-wolf', 430, 700)}{phone('phone-night-villager', 430, 700)}</div>, isNight: true },
      { title: '4. Gündüz kimi asacaksınız?', note: 'Tartışın, oy verin. Yanlış kişi de olabilir.', picture: phone('story-voting', 520, 768) },
      { title: 'Bu akşam deneyin.', note: 'Ücretsiz. Bağlantı profilde. Grubuna gönder.', picture: wolfAndSun(860, 640), isNight: true },
    ],
  },
  'post-who': {
    title: 'Post — Who is who in your group',
    format: '4:5',
    stills: [{
      title: 'Grubunda kim hangisi?',
      picture: (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 430px)', gap: '30px 24px' }}>
          {TYPES.map(([role, line]) => (
            <div key={role} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
              <RoleCard role={role} height={410} />
              <p style={{ margin: 0, fontFamily: FONTS.body, fontSize: '37px', fontWeight: 700, lineHeight: 1.2 }}>{line}</p>
            </div>
          ))}
        </div>
      ),
    }],
  },
  // The lower part stays empty for Instagram's own sticker: a poll, a quiz and a link
  stories: {
    title: 'Stories (3)',
    format: '9:16',
    stills: [
      { title: 'Bu akşam kim yalan söylüyor?', picture: wolfAndSun(900, 640), isNight: true },
      { title: 'Biri kurt, biri uyuyor. Hangisi kurt?', picture: <div style={{ display: 'flex', gap: '28px' }}>{phone('phone-night-villager', 440, 640, 'A')}{phone('phone-night-wolf', 440, 640, 'B')}</div>, isNight: true },
      { title: 'Kartlar evde mi kaldı?', note: '3 kişi yeter. İndirme yok, ücretsiz.', picture: phone('phone-lobby', 480, 600) },
    ],
  },
};

export function getSocialStillsMeta(id: StillsId): CompositionMeta {
  const { title, format, stills } = STILLS[id];
  const { width, height } = FORMAT_SPECS[format];
  return {
    id,
    title,
    fps: FPS,
    totalFrames: stills.length,
    width,
    height,
    thumbnailFrame: 0,
    audioCues: [],
    subtitles: [],
    requiredCaptures: ['phone-menu', 'phone-lobby', 'phone-night-wolf', 'phone-night-villager', 'story-voting'],
    isStills: true,
  };
}

export function SocialStills({ id, frame, options }: { id: StillsId; frame: number; options: RenderOptions }) {
  const { format, stills } = STILLS[id];
  const { width, height } = FORMAT_SPECS[format];
  const { title, note, picture, isNight } = stills[frame] ?? stills[0];
  const isStory = format === '9:16';

  return (
    <WoodcutStage width={width} height={height} phase={isNight ? 'night' : 'day'} showSafeZones={options.showSafeZones}>
      <div style={{ position: 'absolute', inset: isStory ? '260px 80px 640px' : '70px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: '32px', textAlign: 'center' }}>
        <Title size={isStory ? 122 : 112}>{title}</Title>
        {picture}
        {note && <p style={{ margin: 0, fontFamily: FONTS.body, fontSize: '42px', fontWeight: 700, lineHeight: 1.25, textWrap: 'balance' }}>{note}</p>}
      </div>
    </WoodcutStage>
  );
}
