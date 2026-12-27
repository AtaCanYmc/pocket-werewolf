import type { CSSProperties, ReactNode } from 'react';
import { DEFAULT_PRESETS, ROLES } from '@/config/roles';
import tr from '@/i18n/locales/tr';
import type { RoleDeckItem, RoleId } from '@/types/game';
import { FACTION_MARKS } from '@/woodcut/cuts';
import RoleCut from '@/woodcut/RoleCut';
import WolfAndSun from '@/woodcut/WolfAndSun';
import { CAST } from '../cast';
import { BigHead, RoleCard, Title } from '../components/Cuts';
import { PhoneFrame, TvFrame } from '../components/DeviceFrames';
import { WoodcutStage } from '../components/WoodcutStage';
import plaquesAll from '../plaques/all.webp';
import plaquesFan from '../plaques/fan.webp';
import plaquesNames from '../plaques/names.webp';
import plaqueRelief from '../plaques/relief.webp';
import { captureUrl, FONTS, FORMAT_SPECS, FPS, GAME_FACTS } from '../tokens';
import type { CompositionMeta, FormatId, RenderOptions } from '../types';

export type StillsId = 'post-how-to' | 'post-who' | 'post-riddle' | 'post-jester' | 'post-tv' | 'post-decks' | 'post-print' | 'post-plaques' | 'stories';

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

const person = (name: string) => CAST.find(who => who.name === name)!;

/** One wolf, and only the wolf lies. That leaves Cem: if Cem told the truth, Ece would be lying too. */
const RIDDLE = [
  ['Ece', '“Kurt ya Cem ya Fikret.”'],
  ['Cem', '“Kurt, Ada.”'],
  ['Ada', '“Ece doğru söylüyor.”'],
  ['Fikret', '“Ben kurt değilim.”'],
];

const tv = (name: string) => <TvFrame src={captureUrl('tr', name)} alt="" width={940} height={529} />;

const DECK_NOTES: Record<number, string> = {
  4: 'Tek kurt, kısa oyun. İlk kez oynayanlara.',
  6: 'Kör Minyon kurttan yana, ama kurdu tanımıyor.',
  8: 'Kurtlar artık iki kişi. Cadı ve Avcı da masada.',
  10: 'Bilen Minyon kurtları tanıyor, kurtlar onu tanımıyor.',
};

/** The deck that a new room deals to this many players */
function Deck({ deck }: { deck: RoleDeckItem[] }) {
  const height = deck.length > 4 ? 300 : 370;
  const width = deck.length > 4 ? 216 : 300;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '26px 18px', width: deck.length > 4 ? '940px' : '660px' }}>
      {deck.map(({ role, count }) => (
        <div key={role} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', width: `${width}px` }}>
          <RoleCard role={role} height={height} border={6} />
          <p style={{ margin: 0, fontFamily: FONTS.body, fontSize: '32px', fontWeight: 700, lineHeight: 1.15 }}>
            {count > 1 && `${count} `}{ROLES[role].name.replace(/ \(.*/, '')}
          </p>
        </div>
      ))}
    </div>
  );
}

/** A paper card of the website's page with cards to print (site/CardsPage.tsx), in its proportions of 63 x 88 mm */
function PaperCard({ role, width, turn = 0 }: { role: RoleId; width: number; turn?: number }) {
  const mm = width / 63;
  const { name, desc } = (tr.roles as unknown as Record<RoleId, { name: string; desc: string }>)[role];
  return (
    <div style={{ ...PAPER, boxSizing: 'border-box', flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', width: `${width}px`, height: `${88 * mm}px`, padding: `${4 * mm}px ${3.5 * mm}px`, border: '3px solid #16211f', textAlign: 'center', transform: `rotate(${turn}deg)` }}>
      <div className="media-role" style={{ flex: 'none', width: `${37 * mm}px`, height: `${52 * mm}px` }}><RoleCut role={role} /></div>
      <p style={{ display: 'flex', alignItems: 'center', gap: `${1.5 * mm}px`, margin: `${2 * mm}px 0 ${mm}px`, fontFamily: FONTS.display, fontSize: `${5.6 * mm}px`, fontWeight: 800, lineHeight: 1 }}>
        <svg viewBox="0 0 24 24" width={4 * mm} height={4 * mm} aria-hidden="true"><path fill="currentColor" d={FACTION_MARKS[ROLES[role].team]} /></svg>
        {name}
      </p>
      <p style={{ margin: 0, fontFamily: FONTS.body, fontSize: `${2.9 * mm}px`, lineHeight: 1.25, textWrap: 'balance' }}>{desc}</p>
    </div>
  );
}

const PAPER = { '--ink': '#000', '--paper': '#fff', '--red': '#a3231f', background: '#fff', color: '#000' } as CSSProperties;

const CardBack = ({ width, turn = 0 }: { width: number; turn?: number }) => (
  <div className="media-cover" style={{ ...PAPER, boxSizing: 'border-box', flex: 'none', width: `${width}px`, height: `${(width * 88) / 63}px`, padding: `${width / 16}px`, border: '3px solid #16211f', overflow: 'hidden', transform: `rotate(${turn}deg)` }}><WolfAndSun /></div>
);

/** The first page that the website prints */
const CardSheet = ({ card }: { card: number }) => (
  <div style={{ background: '#fff', border: '6px solid var(--ink)', padding: '20px', display: 'grid', gridTemplateColumns: `repeat(3, ${card}px)` }}>
    {(Object.keys(ROLES) as RoleId[]).slice(0, 9).map(role => <PaperCard key={role} role={role} width={card} />)}
  </div>
);

/** Pictures of the 3D models for a printer, drawn from the files on Printables. They are not photos of a print. */
const plaque = (src: string, width: number) => <img src={src} alt="" style={{ width: `${width}px` }} />;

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
  'post-riddle': {
    title: 'Post — The riddle (2 slides)',
    format: '4:5',
    stills: [
      {
        title: 'Kurt kim?',
        note: 'Biri kurt. Yalnız kurt yalan söylüyor.',
        picture: (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '26px', width: '900px' }}>
            {RIDDLE.map(([name, line]) => (
              <div key={name} style={{ display: 'flex', alignItems: 'center', gap: '36px', textAlign: 'left' }}>
                <BigHead who={person(name)} width={190} />
                <p style={{ margin: 0, fontFamily: FONTS.body, fontSize: '48px', fontWeight: 700, lineHeight: 1.2 }}>
                  <span style={{ display: 'block', fontSize: '36px', fontWeight: 400 }}>{name}</span>
                  {line}
                </p>
              </div>
            ))}
          </div>
        ),
        isNight: true,
      },
      { title: 'Kurt, Cem.', note: 'Cem doğru söyleseydi kurt Ada olurdu. O zaman Ece de yalan söylemiş olurdu.', picture: <BigHead who={person('Cem')} width={720} /> },
    ],
  },
  'post-jester': {
    title: 'Post — The Jester (3 slides)',
    format: '4:5',
    stills: [
      { title: '“Asın beni.”', note: 'Bunu diyeni sakın asmayın.', picture: <RoleCard role="Jester" height={860} />, isNight: true },
      { title: 'O, Soytarı.', note: 'Köy onu asarsa oyun biter ve tek başına kazanır.', picture: phone('phone-role-jester', 470, 860) },
      { title: 'Peki ya blöfse?', note: 'Kurt da “Asın beni” diyebilir. Asar mısın?', picture: <div style={{ display: 'flex', gap: '28px' }}><RoleCard role="Jester" height={600} /><RoleCard role="Werewolf" height={600} /></div>, isNight: true },
    ],
  },
  'post-tv': {
    title: 'Post — The TV (4 slides)',
    format: '4:5',
    stills: [
      { title: 'Televizyon köy meydanı olsun.', note: 'Roller telefonda, oylar televizyonda.', picture: tv('tv-voting') },
      { title: '1. TV’de adresi aç.', note: `${GAME_FACTS.playUrl}/?tv. Çıkan kodu oda kuranın telefonu okutsun.`, picture: wolfAndSun(860, 640), isNight: true },
      { title: '2. Herkes odaya gelsin.', note: 'TV’deki karekodla ya da dört harfli kodla.', picture: tv('tv-lobby') },
      { title: '3. Oyları birlikte izleyin.', note: 'Yaşayanların rolü TV’de görünmez.', picture: tv('story-tv-voting') },
    ],
  },
  'post-decks': {
    title: 'Post — A deck for every table (6 slides)',
    format: '4:5',
    stills: [
      {
        title: 'Kaç kişisiniz?',
        note: 'Hangi roller lazım? Kaydır, kaydet.',
        picture: <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 280px)', gap: '34px 30px' }}>{CAST.slice(0, 6).map(who => <BigHead key={who.id} who={who} width={280} />)}</div>,
        isNight: true,
      },
      ...DEFAULT_PRESETS.map(({ minPlayers, deck }) => ({ title: `${minPlayers} kişi`, note: DECK_NOTES[minPlayers], picture: <Deck deck={deck} /> })),
      { title: 'Saymakla uğraşma.', note: 'Oyun, gelen kişi sayısına göre desteyi kendi kurar. Bağlantı profilde.', picture: phone('phone-lobby', 520, 795), isNight: true },
    ],
  },
  'post-print': {
    title: 'Post — Cards to print (5 slides)',
    format: '4:5',
    stills: [
      { title: 'Bu akşam telefonsuz oynayın.', note: '27 rol kartı, ücretsiz. Yazdır, kes, dağıt.', picture: <div style={{ display: 'flex', alignItems: 'center' }}><PaperCard role="Seer" width={265} turn={-7} /><PaperCard role="Werewolf" width={360} /><PaperCard role="Jester" width={265} turn={7} /></div>, isNight: true },
      { title: '1. Yazdır.', note: 'Üç sayfa kart çıkar. Kalın kâğıt seç, ölçek %100 kalsın.', picture: <CardSheet card={205} /> },
      { title: '2. Arkasını da bas.', note: 'Dördüncü sayfa arka yüz. Basmazsan ışıkta rol görünebilir.', picture: <div style={{ display: 'flex', gap: '40px' }}><PaperCard role="Werewolf" width={430} /><CardBack width={430} /></div>, isNight: true },
      { title: '3. Kes, karıştır, dağıt.', note: 'Oyuncu sayısı kadar kart seç. Bir kişi oynamaz, geceyi yönetir.', picture: <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '34px', width: '900px' }}>{[-4, 3, -2, 4, -3].map(turn => <CardBack key={turn} width={255} turn={turn} />)}<PaperCard role="Werewolf" width={255} turn={2} /></div> },
      { title: 'Kartlar sitemizde.', note: `${GAME_FACTS.siteUrl}/cards`, picture: wolfAndSun(860, 640), isNight: true },
    ],
  },
  'post-plaques': {
    title: 'Post — Plaques for a 3D printer (5 slides)',
    format: '4:5',
    stills: [
      { title: '3D yazıcın var mı?', note: 'Vampir Köylü rollerini kendin bas.', picture: plaque(plaquesFan, 900) },
      { title: '21 rol, 21 plaka.', note: 'Her biri 5 x 7 santim, 3 milimetre kalın.', picture: plaque(plaquesAll, 920) },
      { title: 'Resimler kabartma.', note: 'Tek renk de basılır, iki renk de. Destek gerekmez.', picture: plaque(plaqueRelief, 940) },
      { title: 'Türkçesi de var, İngilizcesi de.', note: 'Hepsini aynı filamentle bas, arkaları aynı kalsın.', picture: plaque(plaquesNames, 940) },
      { title: 'Dosyalar Printables’ta.', note: '“Werewolf Role Plaques” diye ara.', picture: wolfAndSun(860, 640), isNight: true },
    ],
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
    requiredCaptures: ['phone-menu', 'phone-lobby', 'phone-role-jester', 'phone-night-wolf', 'phone-night-villager', 'story-voting', 'tv-lobby', 'tv-voting', 'story-tv-voting'],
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
