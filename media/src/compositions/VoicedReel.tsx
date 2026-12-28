import type { ReactNode } from 'react';
import { ROLES } from '@/config/roles';
import type { RoleId } from '@/types/game';
import Sign, { type SignName } from '@/woodcut/Sign';
import WolfAndSun from '@/woodcut/WolfAndSun';
import { CAST } from '../cast';
import { AiHead, BigHead, RoleCard, Title } from '../components/Cuts';
import { PhoneFrame, TvFrame } from '../components/DeviceFrames';
import { KnifeWipe } from '../components/KnifeWipe';
import { Clock, Fireworks, Snow, TombalaCard } from '../components/NewYear';
import { CardBack, CardSheet, PaperCard } from '../components/PaperCards';
import { SonicLogoEndcard } from '../components/SonicLogoEndcard';
import { WoodcutStage } from '../components/WoodcutStage';
import { getMarketingCopy } from '../copy';
import plaquesFan from '../plaques/fan.webp';
import { captureUrl, FONTS, FORMAT_SPECS, FPS, GAME_FACTS } from '../tokens';
import type { AudioCue, CompositionMeta, RenderOptions } from '../types';

export type ReelId = 'reel-types' | 'reel-confession' | 'reel-hunter' | 'reel-ghost' | 'reel-lovers' | 'reel-tells' | 'reel-evening' | 'reel-narrator' | 'reel-story' | 'reel-countdown' | 'reel-tombala' | 'reel-tv' | 'reel-cards' | 'reel-ai' | 'reel-how-to';

interface Scene {
  /** Second at which it begins. In a recording, its first word is spoken there. */
  at: number;
  /** The words on the screen. With a voice they are also the spoken ones, so a reel works without sound. */
  text: string;
  /** `frame` counts from the start of the scene. */
  picture: (frame: number) => ReactNode;
  isNight?: boolean;
  /** The same page goes on: no cut before it */
  isSamePage?: boolean;
  sound?: AudioCue['sound'];
  gain?: number;
}

interface Reel {
  title: string;
  scenes: Scene[];
  /** Second at which the story is done and the logo comes */
  end: number;
  /** Second of the cover picture */
  cover: number;
  /** Only sounds. Then no recording is needed, and there is room for music from Instagram. */
  hasNoVoice?: boolean;
  isSnowing?: boolean;
}

const [ADA, BORA, CEM, DENIZ, ECE, FIKRET, GIZEM, HAKAN] = CAST;
const TYPES = [DENIZ, CEM, ADA, FIKRET];
const ALL_ROLES = Object.keys(ROLES) as RoleId[];
const END_FRAMES = 90;

const heads = (people: typeof CAST, columns: number, width: number) => (
  <div style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, ${width}px)`, gap: '18px' }}>
    {people.map(who => (
      <div key={who.id} style={{ borderBottom: '8px solid var(--ink)' }}><BigHead who={who} width={width} /></div>
    ))}
  </div>
);
const head = (who: (typeof CAST)[number], isAlive = true) => () => <BigHead who={who} width={760} isAlive={isAlive} />;
const role = (id: RoleId) => () => <RoleCard role={id} height={960} />;
const phone = (name: string, width = 440) => <PhoneFrame src={captureUrl('tr', name)} alt="" width={width} height={Math.round((width * 1688) / 780)} />;
const tv = (name: string) => () => <TvFrame src={captureUrl('tr', name)} alt="" width={856} height={482} />;

/** Phones side by side. When they are touched, each moves in its turn. */
const phones = (names: string[], width: number, isTouched: boolean) => (frame: number) => (
  <div style={{ display: 'flex', gap: '24px' }}>
    {names.map((name, i) => (
      <div key={i} style={{ transform: isTouched && Math.floor(frame / 5) % names.length === (i * 3) % names.length ? 'translateY(22px)' : undefined }}>
        {phone(name, width)}
      </div>
    ))}
  </div>
);

/** A television on its stand, with a drawing or a picture of the game on it */
const tvSet = (screen: ReactNode, below?: ReactNode) => () => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
    <div style={{ width: '856px', height: '490px', border: '14px solid var(--ink)', boxSizing: 'border-box', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{screen}</div>
    <div style={{ width: '90px', height: '34px', background: 'var(--ink)' }} />
    <div style={{ width: '340px', height: '14px', background: 'var(--ink)' }} />
    {below && <div style={{ marginTop: '70px' }}>{below}</div>}
  </div>
);
/** `zoom` 1 shows the whole page. Above that, `left` is the part of the zoomed page that is cut off, so that a phone can show the rest large enough to read. */
const onScreen = (name: string, zoom = 1, left = 0) => (
  <div style={{ width: '100%', height: '100%', overflow: 'hidden' }}>
    <img src={captureUrl('tr', name)} alt="" style={{ display: 'block', maxWidth: 'none', width: `${zoom * 100}%`, marginLeft: `${-left * zoom * 100}%` }} />
  </div>
);

const sign = (name: SignName) => () => <div className="media-sign"><Sign name={name} /></div>;

/** Two people who look at each other, with or without a heart between them */
const pair = (left: (typeof CAST)[number], right: (typeof CAST)[number], { heart = false, dead = [] as typeof CAST } = {}) => () => (
  <div style={{ position: 'relative', display: 'flex', gap: '16px' }}>
    <BigHead who={left} width={420} isAlive={!dead.includes(left)} />
    <div style={{ transform: 'scaleX(-1)' }}><BigHead who={right} width={420} isAlive={!dead.includes(right)} /></div>
    {heart && <div className="media-heart"><Sign name="cupid_link" /></div>}
  </div>
);

/** Everybody looks at a phone of their own */
const heldPhones = () => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 208px)', gap: '56px 8px' }}>
    {CAST.map(who => (
      <div key={who.id} style={{ display: 'flex', alignItems: 'center' }}>
        <BigHead who={who} width={164} />
        <div style={{ width: '44px', height: '84px', border: '6px solid var(--ink)', background: 'var(--red)', boxSizing: 'border-box', transform: 'rotate(12deg)' }} />
      </div>
    ))}
  </div>
);

/** The table at New Year's Eve. With every number one more is gone. */
const GONE = [GIZEM, BORA, DENIZ, HAKAN, ECE];
const table = (gone: number) => () => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 250px)', gap: '12px 60px' }}>
    {CAST.map(who => (
      <div key={who.id} style={{ borderBottom: '8px solid var(--ink)' }}><BigHead who={who} width={250} isAlive={!GONE.slice(0, gone).includes(who)} /></div>
    ))}
  </div>
);
const SURVIVORS = CAST.filter(who => !GONE.includes(who));

/** A phone with an empty battery */
const emptyPhone = () => (
  <div style={{ width: '440px', height: '860px', border: '14px solid var(--ink)', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <div style={{ width: '220px', height: '110px', border: '12px solid var(--ink)', boxSizing: 'border-box', padding: '10px' }}><div style={{ width: '20px', height: '100%', background: 'var(--red)' }} /></div>
    <div style={{ width: '14px', height: '46px', background: 'var(--ink)' }} />
  </div>
);

const fan = () => (
  <div style={{ display: 'flex', alignItems: 'center' }}><PaperCard role="Seer" width={250} turn={-7} /><PaperCard role="Werewolf" width={340} /><PaperCard role="Jester" width={250} turn={7} /></div>
);

/** Backs of cards. While they are shuffled, they change places. */
const TURNS = [-6, 4, -3, 7, -5, 3];
const backs = (isShuffled: boolean) => (frame: number) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 240px)', gap: '40px' }}>
    {TURNS.map((_, i) => <CardBack key={i} width={240} turn={isShuffled ? TURNS[(i + Math.floor(frame / 4)) % TURNS.length] : 0} />)}
  </div>
);

/** The Seer of a trial game between models and bots, whom nobody else in the cast stands for */
const DARA = { name: 'Dara', id: '00000000-0000-4000-8000-000000000009' };
const ai = () => <AiHead width={760} />;
const daraAndAi = () => (
  <div style={{ display: 'flex', gap: '16px' }}><BigHead who={DARA} width={420} /><AiHead width={420} /></div>
);
/** A table at which one player is an AI */
const tableWithAi = () => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 250px)', gap: '30px' }}>
    {[ADA, BORA, CEM, DENIZ, null, FIKRET].map(who => (
      <div key={who?.id ?? 'ai'} style={{ borderBottom: '8px solid var(--ink)' }}>{who ? <BigHead who={who} width={250} /> : <AiHead width={250} />}</div>
    ))}
  </div>
);

const REELS: Record<ReelId, Reel> = {
  'reel-types': {
    title: 'Reel — Four people in every group',
    end: 25.6,
    cover: 2,
    scenes: [
      { at: 0, text: 'Vampir Köylü oynayan her grupta bu 4 kişi vardır.', picture: () => heads(TYPES, 2, 400), sound: 'drum_pulse' },
      { at: 4.4, text: '1. Hiç konuşmayan.', picture: head(DENIZ), sound: 'call' },
      { at: 6.4, text: 'Kurt değil, sadece yoruldu.', picture: head(DENIZ), isSamePage: true, sound: 'tap' },
      { at: 8.64, text: '2. Herkesi suçlayan.', picture: head(CEM), sound: 'call' },
      { at: 10.8, text: 'İlk gece o ölür.', picture: head(CEM, false), isNight: true, isSamePage: true, sound: 'death' },
      { at: 12.48, text: '3. “Ben köylüyüm” diye yemin eden.', picture: head(ADA), sound: 'call' },
      { at: 15.52, text: 'Kesin kurt.', picture: role('Werewolf'), isNight: true, sound: 'wolves', gain: 0.7 },
      { at: 16.88, text: '4. “Asın beni” diyen.', picture: head(FIKRET), sound: 'call' },
      { at: 19.2, text: 'Sakın asma.', picture: head(FIKRET), isSamePage: true, sound: 'drum_pulse' },
      { at: 20.24, text: 'O, Soytarı.', picture: role('Jester'), sound: 'page_turn' },
      { at: 21.68, text: 'Senin grubunda kim hangisi?', picture: () => heads(TYPES, 2, 400), sound: 'call' },
      { at: 23.76, text: 'Gönder, kendileri bilsin.', picture: () => heads(TYPES, 2, 400), isSamePage: true, sound: 'tap' },
    ],
  },
  'reel-confession': {
    title: 'Reel — A wolf confesses',
    end: 18.2,
    cover: 2.5,
    scenes: [
      { at: 0, text: 'Dün gece en yakın arkadaşımı yedim.', picture: role('Werewolf'), isNight: true, sound: 'night' },
      { at: 3.56, text: 'Sabah en çok ben ağladım.', picture: pair(ECE, GIZEM, { dead: [GIZEM] }), sound: 'dawn', gain: 0.8 },
      { at: 5.84, text: '“Kim yaptı bunu?” dedim.', picture: head(ECE), sound: 'call' },
      { at: 7.68, text: 'Ve Bora’ya baktım.', picture: pair(ECE, BORA), sound: 'tap' },
      { at: 9.04, text: 'Herkes Bora’ya baktı.', picture: () => phone('phone-voting'), sound: 'call' },
      { at: 10.72, text: 'Astık.', picture: head(BORA, false), sound: 'death' },
      { at: 11.68, text: 'Köylüymüş.', picture: role('Villager'), sound: 'page_turn' },
      { at: 12.8, text: 'Tüh.', picture: head(ECE), sound: 'drum_pulse' },
      { at: 13.6, text: 'Bu gece sıra Cem’de.', picture: head(CEM), isNight: true, sound: 'wolves', gain: 0.7 },
      { at: 15.8, text: 'Ama sen bir şey duymadın.', picture: head(ECE), isNight: true, sound: 'tap' },
    ],
  },
  'reel-hunter': {
    title: 'Reel — The last shot of the Hunter',
    end: 19.2,
    cover: 1,
    scenes: [
      { at: 0, text: 'Beni asabilirsiniz.', picture: head(GIZEM), sound: 'drum_pulse' },
      { at: 1.52, text: 'Ama tek gitmem.', picture: head(GIZEM), isNight: true, isSamePage: true, sound: 'drum_pulse' },
      { at: 2.8, text: 'Ben Avcıyım.', picture: role('Hunter'), isNight: true, sound: 'page_turn' },
      { at: 4.4, text: 'Ölürken son bir atışım var.', picture: () => phone('phone-hunter'), isNight: true, sound: 'call' },
      { at: 6.56, text: 'Birinizi de yanımda götürürüm.', picture: () => heads(CAST.filter(who => who !== GIZEM).slice(0, 6), 3, 270), isNight: true, sound: 'call' },
      { at: 8.48, text: 'Şimdi iyi düşünün.', picture: head(GIZEM), sound: 'tap' },
      { at: 9.76, text: 'Hâlâ beni mi asıyorsunuz?', picture: head(GIZEM), isSamePage: true },
      { at: 11.6, text: 'Peki.', picture: head(GIZEM, false), isSamePage: true, sound: 'death', gain: 0.7 },
      { at: 13.36, text: 'Cem.', picture: head(CEM), isNight: true, sound: 'drum_pulse' },
      { at: 14.08, text: 'Seni hiç sevmemiştim.', picture: head(CEM, false), isNight: true, isSamePage: true, sound: 'death', gain: 0.7 },
      { at: 15.84, text: 'Aa! Cem kurtmuş.', picture: role('Werewolf'), isNight: true, sound: 'wolves', gain: 0.7 },
      { at: 17.68, text: 'Rica ederim.', picture: head(GIZEM, false), sound: 'dawn', gain: 0.8 },
    ],
  },
  'reel-ghost': {
    title: 'Reel — Dead, but still playing',
    end: 20.4,
    cover: 1,
    scenes: [
      { at: 0, text: 'İlk gece öldün.', picture: head(BORA, false), isNight: true, sound: 'death' },
      { at: 1.48, text: 'Telefonu bırakma!', picture: sign('ghost'), isNight: true, sound: 'call' },
      { at: 2.76, text: 'Ölülerin kendi sohbeti var.', picture: sign('ghost'), isNight: true, isSamePage: true, sound: 'tap' },
      { at: 4.64, text: 'Yaşayanlar göremez.', picture: () => heads(CAST.filter(who => who !== BORA).slice(0, 6), 3, 270), sound: 'call' },
      { at: 6.32, text: 'Sen kurdu tahmin et.', picture: role('Werewolf'), isNight: true, sound: 'wolves', gain: 0.6 },
      { at: 7.92, text: 'Onlar birbirini assın.', picture: head(CEM, false), sound: 'death', gain: 0.7 },
      { at: 9.72, text: 'Bir tek Medyum yazdıklarınızı okur.', picture: role('Medium'), isNight: true, sound: 'page_turn' },
      { at: 12.04, text: 'Ama o da cevap veremez.', picture: role('Medium'), isNight: true, isSamePage: true, sound: 'tap' },
      { at: 14.08, text: 'Yani kaybetmedin.', picture: sign('ghost'), isNight: true, sound: 'call' },
      { at: 15.4, text: 'Sadece dedikodu grubuna geçtin.', picture: () => <div style={{ display: 'flex', gap: '40px' }}>{[0, 1, 2].map(i => <div key={i} className="media-sign" style={{ width: '250px', height: '250px' }}><Sign name="ghost" /></div>)}</div>, isNight: true, isSamePage: true, sound: 'tap' },
      { at: 17.88, text: 'Hep ilk ölen arkadaşına gönder.', picture: head(BORA), sound: 'dawn', gain: 0.8 },
    ],
  },
  'reel-lovers': {
    title: 'Reel — The one you love is the wolf',
    end: 25,
    cover: 1,
    scenes: [
      { at: 0, text: 'Sevgilin kurt çıktı.', picture: pair(ECE, HAKAN, { heart: true }), isNight: true, sound: 'drum_pulse' },
      { at: 1.6, text: 'Ne yaparsın?', picture: pair(ECE, HAKAN, { heart: true }), isNight: true, isSamePage: true },
      { at: 2.88, text: 'İlk gece Aşk Tanrısı iki kişiyi bağladı:', picture: role('Cupid'), isNight: true, sound: 'night' },
      { at: 6.08, text: 'Ece ve Hakan.', picture: pair(ECE, HAKAN, { heart: true }), isNight: true, sound: 'call' },
      { at: 7.68, text: 'Biri ölürse, öbürü de ölür.', picture: pair(ECE, HAKAN, { dead: [ECE, HAKAN] }), isNight: true, isSamePage: true, sound: 'death', gain: 0.7 },
      { at: 10.16, text: 'Aynı gece Ece, Hakan’a baktı.', picture: head(ECE), isNight: true, sound: 'call' },
      { at: 12.72, text: 'Çünkü Ece, Gözcüydü.', picture: role('Seer'), isNight: true, sound: 'page_turn' },
      { at: 14.88, text: 'Hakan…', picture: head(HAKAN), isNight: true, sound: 'drum_pulse' },
      { at: 16.04, text: 'Hakan kurttu.', picture: role('Werewolf'), isNight: true, isSamePage: true, sound: 'wolves', gain: 0.7 },
      { at: 16.96, text: 'Söylerse, Hakan’ı asarlar.', picture: head(HAKAN, false), sound: 'dawn', gain: 0.7 },
      { at: 19.2, text: 'Ece de ölür.', picture: head(ECE, false), isSamePage: true, sound: 'death', gain: 0.7 },
      { at: 20.32, text: 'Susarsa, köyü kurtlar alır.', picture: () => <div style={{ width: '856px' }}><WolfAndSun /></div>, isNight: true, sound: 'night' },
      { at: 22.8, text: 'Sen olsan, söyler miydin?', picture: pair(ECE, HAKAN, { heart: true }), sound: 'call' },
    ],
  },
  'reel-tells': {
    title: 'Reel — Three signs of a wolf',
    end: 21.4,
    cover: 1,
    scenes: [
      { at: 0, text: 'Kurdu ele veren 3 hareket.', picture: role('Werewolf'), isNight: true, sound: 'wolves', gain: 0.7 },
      { at: 3.6, text: '1. Sana hemen hak verir.', picture: pair(BORA, CEM), sound: 'call' },
      { at: 6.32, text: '2. Oyunu en son verir.', picture: () => phone('phone-voting'), sound: 'call' },
      { at: 9.04, text: '3. Biri ölünce en çok o üzülür.', picture: pair(CEM, GIZEM, { dead: [GIZEM] }), sound: 'call' },
      { at: 12.56, text: 'Masada bunu yapan biri mi var?', picture: () => heads(CAST, 4, 200), sound: 'call' },
      { at: 14.48, text: 'Asın.', picture: head(CEM, false), sound: 'death' },
      { at: 15.36, text: 'Yanılırsanız, üzülmeyin.', picture: head(CEM, false), isSamePage: true, sound: 'tap' },
      { at: 17, text: 'Kurt çok sevinir.', picture: () => <div style={{ width: '856px' }}><WolfAndSun /></div>, isNight: true, sound: 'night' },
      { at: 18.44, text: 'Hep kurt çıkan arkadaşına gönder.', picture: head(BORA), sound: 'call' },
    ],
  },
  'reel-evening': {
    title: 'Reel — Everybody on their phones',
    end: 21.9,
    cover: 2.5,
    scenes: [
      { at: 0, text: 'Akşam buluşuyorsunuz.', picture: () => heads(CAST, 4, 200), sound: 'drum_pulse' },
      { at: 1.68, text: 'Yine herkes telefonuna bakacak.', picture: heldPhones, isSamePage: true, sound: 'tap' },
      { at: 3.84, text: 'Bari aynı oyuna baksın.', picture: () => phone('phone-menu'), isNight: true, sound: 'night', gain: 0.8 },
      { at: 5.84, text: 'Biri odayı açsın.', picture: head(ADA), sound: 'call' },
      { at: 7.2, text: 'Herkes katılsın.', picture: () => phone('phone-lobby'), sound: 'tap' },
      { at: 8.48, text: 'Rolleri telefon dağıtsın.', picture: phones(['phone-role-seer', 'phone-role-jester', 'phone-role-whitewolf'], 270, false), isNight: true, sound: 'page_turn' },
      { at: 10.24, text: 'Biriniz kurt.', picture: role('Werewolf'), isNight: true, sound: 'wolves', gain: 0.7 },
      { at: 11.84, text: 'Şimdi telefonları bırakın.', picture: () => heads(CAST, 4, 200), sound: 'dawn', gain: 0.8 },
      { at: 13.68, text: 'Birbirinize bakın.', picture: pair(ADA, FIKRET), sound: 'call' },
      { at: 15.04, text: 'Kim yalan söylüyor?', picture: pair(ADA, FIKRET), isNight: true, isSamePage: true, sound: 'drum_pulse' },
      { at: 16.8, text: 'Vampir Köylü.', picture: () => <div style={{ width: '856px' }}><WolfAndSun /></div>, isNight: true, sound: 'night' },
      { at: 18, text: 'Ücretsiz, indirme yok.', picture: () => <div style={{ width: '856px' }}><WolfAndSun /></div>, isNight: true, isSamePage: true, sound: 'tap' },
      { at: 19.92, text: 'Bu akşamki gruba gönder.', picture: () => heads(CAST, 4, 200), sound: 'call' },
    ],
  },
  'reel-narrator': {
    title: 'Reel — The worst role',
    end: 22.2,
    cover: 1.5,
    scenes: [
      {
        at: 0, text: 'Vampir Köylü’nün en kötü rolü hangisi?', sound: 'drum_pulse', isNight: true,
        picture: () => (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, auto)', gap: '14px' }}>
            {ALL_ROLES.slice(0, 20).map(id => <RoleCard key={id} role={id} height={216} border={5} />)}
          </div>
        ),
      },
      { at: 2.96, text: 'Anlatıcı.', picture: head(DENIZ), sound: 'death', gain: 0.7 },
      {
        at: 4.08, text: 'Herkes oynar, o izler.', sound: 'call',
        picture: () => (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '90px' }}>
            {heads(CAST.filter(who => who !== DENIZ).slice(0, 6), 3, 260)}
            <BigHead who={DENIZ} width={200} />
          </div>
        ),
      },
      { at: 6.16, text: 'Biz o işi telefona verdik.', picture: () => phone('phone-menu'), isNight: true, sound: 'night', gain: 0.8 },
      { at: 8.24, text: 'Televizyonda odayı aç.', picture: tv('tv-lobby'), sound: 'call' },
      {
        at: 9.84, text: 'Herkes karekodu okutsun.', sound: 'tap',
        picture: () => (
          <div style={{ width: '700px', height: '700px', border: '8px solid var(--ink)', overflow: 'hidden', boxSizing: 'border-box' }}>
            <img src={captureUrl('tr', 'tv-lobby')} alt="" style={{ display: 'block', width: '2784px', maxWidth: 'none', marginLeft: '-119px', marginTop: '-507px' }} />
          </div>
        ),
      },
      { at: 11.6, text: 'Geceyi telefonlar yönetsin.', picture: () => phone('phone-night-wolf'), isNight: true, sound: 'night', gain: 0.8 },
      { at: 13.44, text: 'Uyuyanlar da ekrana dokunur,', picture: phones(['phone-night-villager'], 440, false), isNight: true, sound: 'tap' },
      { at: 15.24, text: 'kimse kimseyi ele vermez.', picture: phones(['phone-night-villager', 'phone-night-wolf'], 410, true), isNight: true, sound: 'tap' },
      { at: 17.16, text: 'Artık kimse dışarıda kalmıyor.', picture: () => heads(CAST, 4, 200), sound: 'dawn', gain: 0.8 },
      { at: 19.16, text: 'İndirme yok.', picture: () => heads(CAST.slice(0, 3), 3, 270), sound: 'drum_pulse', gain: 0.5 },
      { at: 20.12, text: 'Ücretsiz.', picture: () => heads(CAST.slice(0, 3), 3, 270), isSamePage: true, sound: 'drum_pulse', gain: 0.6 },
      { at: 21.08, text: '3 kişi yeter.', picture: () => heads(CAST.slice(0, 3), 3, 270), isSamePage: true, sound: 'drum_pulse', gain: 0.7 },
    ],
  },
  'reel-story': {
    title: 'Reel — One of eight is the wolf',
    end: 22.95,
    cover: 3,
    scenes: [
      { at: 0, text: '8 arkadaş.', picture: () => heads(CAST, 4, 200), sound: 'drum_pulse' },
      { at: 1.44, text: 'Biri kurt.', picture: () => heads(CAST, 4, 200), isNight: true, isSamePage: true, sound: 'night' },
      { at: 2.48, text: 'Hangisi?', picture: () => heads(CAST, 4, 200), isNight: true, isSamePage: true },
      { at: 3.84, text: 'Gece herkesin ekranı karanlık.', picture: phones(['phone-night-wolf', 'phone-night-villager', 'phone-night-villager'], 270, false), isNight: true, sound: 'call' },
      { at: 6.16, text: 'Herkesin parmağı oynuyor.', picture: phones(['phone-night-wolf', 'phone-night-villager', 'phone-night-villager'], 270, true), isNight: true, isSamePage: true, sound: 'tap' },
      { at: 8.32, text: 'Sabah,', picture: () => <div style={{ width: '856px' }}><WolfAndSun hasWolf={false} /></div>, sound: 'dawn' },
      { at: 9.04, text: 'Sabah, biri uyanmadı.', picture: head(GIZEM, false), sound: 'death', gain: 0.8 },
      {
        at: 10.56, text: 'Ada, Fikret’i suçladı.', sound: 'call',
        picture: () => (
          <div style={{ display: 'flex', gap: '16px' }}>
            <BigHead who={ADA} width={420} />
            <div style={{ transform: 'scaleX(-1)' }}><BigHead who={FIKRET} width={420} /></div>
          </div>
        ),
      },
      { at: 12.48, text: 'Fikret: “İyi, asın beni.”', picture: head(FIKRET), sound: 'call' },
      { at: 15.28, text: 'Astılar.', picture: head(FIKRET, false), isSamePage: true, sound: 'death' },
      { at: 16.24, text: 'Ama Fikret Soytarıydı.', picture: role('Jester'), sound: 'page_turn' },
      { at: 18, text: 'Planı zaten buydu.', picture: tv('story-tv-end'), sound: 'alone', gain: 0.7 },
      { at: 19.68, text: 'Peki ya kurt?', picture: () => <div style={{ width: '856px' }}><WolfAndSun /></div>, isNight: true, sound: 'night' },
      { at: 21.04, text: 'Ada.', picture: head(ADA), isNight: true, sound: 'drum_pulse' },
      { at: 21.76, text: 'Hâlâ masada.', picture: role('Werewolf'), isNight: true, isSamePage: true, sound: 'wolves', gain: 0.7 },
    ],
  },
  'reel-countdown': {
    title: 'Reel — The countdown of New Year’s Eve',
    end: 18.6,
    cover: 1,
    hasNoVoice: true,
    isSnowing: true,
    scenes: [
      { at: 0, text: 'Yılbaşı gecesi. Biriniz kurt.', picture: () => <Clock minutesLeft={5} />, isNight: true, sound: 'night' },
      { at: 2.6, text: 'Masada 8 arkadaş var.', picture: table(0), sound: 'call' },
      { at: 4.8, text: 'Geri sayım başlıyor.', picture: () => <Clock minutesLeft={1} />, isNight: true, sound: 'wolves', gain: 0.7 },
      { at: 6.8, text: '5', picture: table(1), isNight: true, sound: 'drum_pulse', gain: 0.8 },
      { at: 7.8, text: '4', picture: table(2), isNight: true, isSamePage: true, sound: 'drum_pulse', gain: 0.8 },
      { at: 8.8, text: '3', picture: table(3), isNight: true, isSamePage: true, sound: 'drum_pulse', gain: 0.9 },
      { at: 9.8, text: '2', picture: table(4), isNight: true, isSamePage: true, sound: 'drum_pulse', gain: 0.9 },
      { at: 10.8, text: '1', picture: table(5), isNight: true, isSamePage: true, sound: 'death' },
      { at: 11.8, text: 'Mutlu yıllar!', picture: frame => <Fireworks frame={frame} />, sound: 'dawn', gain: 0.9 },
      { at: 13.8, text: 'Yeni yıla 3 kişi girdi.', picture: () => heads(SURVIVORS, 3, 270), sound: 'call' },
      { at: 16, text: 'Biri hâlâ kurt. Kim?', picture: () => heads(SURVIVORS, 3, 270), isNight: true, isSamePage: true, sound: 'wolves', gain: 0.7 },
    ],
  },
  'reel-tombala': {
    title: 'Reel — Not tombala again',
    end: 21.4,
    cover: 1.5,
    hasNoVoice: true,
    isSnowing: true,
    scenes: [
      { at: 0, text: 'Yılbaşında yine tombala mı?', picture: frame => <TombalaCard covered={Math.min(9, Math.floor(frame / 7))} />, sound: 'drum_pulse' },
      { at: 2.8, text: 'Dayın yine hile yapacak.', picture: head(FIKRET), sound: 'call' },
      { at: 5, text: 'Bu yıl herkes yalan söylesin.', picture: () => <div style={{ width: '856px' }}><WolfAndSun /></div>, isNight: true, sound: 'night' },
      { at: 7.6, text: 'Rolleri telefon dağıtır.', picture: phones(['phone-role-seer', 'phone-role-jester', 'phone-role-whitewolf'], 270, false), isNight: true, sound: 'page_turn' },
      { at: 9.8, text: 'Televizyon köy meydanı olur.', picture: tv('tv-lobby'), sound: 'call' },
      { at: 12.2, text: 'Dayın “ben köylüyüm” der.', picture: head(FIKRET), sound: 'tap' },
      { at: 14.4, text: 'Kesin kurt.', picture: role('Werewolf'), isNight: true, sound: 'wolves', gain: 0.7 },
      { at: 16.2, text: '3 kişi yeter. Ücretsiz, indirme yok.', picture: () => <Clock minutesLeft={0} />, isNight: true, sound: 'drum_pulse' },
      { at: 18.8, text: 'Yılbaşı grubuna gönder.', picture: frame => <Fireworks frame={frame} />, sound: 'dawn', gain: 0.8 },
    ],
  },
  'reel-tv': {
    title: 'Reel — On the TV tonight',
    end: 26.4,
    cover: 1,
    scenes: [
      { at: 0, text: 'Bu akşam televizyonda ne var?', picture: tvSet(<WolfAndSun />, heads(CAST.slice(0, 4), 4, 190)), isNight: true, sound: 'drum_pulse' },
      { at: 2.5, text: 'Cinayet.', picture: tvSet(onScreen('tv-dawn', 1.5), heads(CAST.slice(0, 4), 4, 190)), sound: 'death' },
      { at: 3.95, text: 'Şüpheliler koltukta oturuyor.', picture: () => heads(CAST, 4, 200), sound: 'call' },
      { at: 6.25, text: 'Biri kurt.', picture: () => heads(CAST, 4, 200), isNight: true, isSamePage: true, sound: 'wolves', gain: 0.15 },
      {
        at: 7.9, text: 'Televizyonun tarayıcısında bu adresi aç.', sound: 'tap',
        picture: tvSet(<p style={{ margin: 0, fontFamily: FONTS.body, fontSize: '58px', fontWeight: 700 }}>{GAME_FACTS.playUrl}/?tv</p>),
      },
      { at: 10.45, text: 'Çıkan kodu oda kuran okutsun.', picture: tvSet(onScreen('tv-pair'), <BigHead who={ADA} width={260} />), sound: 'tap' },
      { at: 12.6, text: 'Herkes telefonuyla katılsın.', picture: tvSet(onScreen('tv-lobby')), sound: 'call' },
      { at: 14.9, text: 'Rolün telefonda, gizli.', picture: phones(['phone-role-seer', 'phone-role-jester', 'phone-role-whitewolf'], 270, false), isNight: true, sound: 'page_turn' },
      { at: 17.2, text: 'Oylar televizyonda, herkesin önünde.', picture: tvSet(onScreen('story-tv-voting', 1.55, 0.35)), sound: 'drum_pulse' },
      { at: 20.35, text: 'Bu dizide finali siz yazıyorsunuz.', picture: tvSet(onScreen('story-tv-end')), sound: 'alone', gain: 0.7 },
      { at: 23.4, text: 'Televizyonu en büyük olan arkadaşına gönder.', picture: tvSet(<WolfAndSun />, heads(CAST.slice(0, 4), 4, 190)), isNight: true, sound: 'call' },
    ],
  },
  'reel-cards': {
    title: 'Reel — Cards of paper and plastic',
    end: 22.4,
    cover: 2.6,
    scenes: [
      { at: 0, text: 'Telefonun şarjı bitti.', picture: emptyPhone, isNight: true, sound: 'drum_pulse' },
      { at: 2, text: 'Köy bitmedi.', picture: fan, sound: 'call' },
      { at: 3.4, text: '27 kart, 21 rol.', picture: () => <CardSheet card={200} />, sound: 'page_turn' },
      { at: 5.7, text: 'Yazdır. Kes.', picture: () => <div style={{ display: 'flex', gap: '40px' }}><PaperCard role="Werewolf" width={400} /><CardBack width={400} /></div>, sound: 'tap' },
      { at: 7.4, text: 'Karıştır.', picture: backs(true), isNight: true, sound: 'page_turn' },
      { at: 8.35, text: 'Yüzü kapalı dağıt.', picture: backs(false), isNight: true, isSamePage: true, sound: 'tap' },
      { at: 9.85, text: 'Kurt, kartını görünce sakın gülme.', picture: () => <PaperCard role="Werewolf" width={680} />, isNight: true, sound: 'wolves', gain: 0.25 },
      { at: 12.65, text: 'Biri oynamasın, geceyi yönetsin.', picture: head(HAKAN), isNight: true, sound: 'night', gain: 0.3 },
      { at: 15.15, text: '3D yazıcın varsa plakaları da var.', picture: () => <img src={plaquesFan} alt="" style={{ display: 'block', width: '856px' }} />, sound: 'call' },
      { at: 17.95, text: 'Kartlar ücretsiz, adres burada.', picture: () => <><div style={{ display: 'flex', justifyContent: 'center' }}>{fan()}</div><p style={{ margin: '60px 0 0', fontFamily: FONTS.body, fontSize: '46px', fontWeight: 700 }}>{GAME_FACTS.siteUrl}/cards</p></>, sound: 'tap' },
      { at: 20.35, text: 'Yazıcısı olan arkadaşına gönder.', picture: fan, isNight: true, sound: 'dawn', gain: 0.3 },
    ],
  },
  // It happened in a trial game on 27 December 2026: a model as the Blind Minion talked the village out of believing the Seer
  'reel-ai': {
    title: 'Reel — The AI fooled the village',
    end: 26.2,
    cover: 1,
    scenes: [
      { at: 0, text: 'Yapay zekâ koca köyü kandırdı.', picture: ai, isNight: true, sound: 'drum_pulse', gain: 0.4 },
      { at: 2.95, text: 'Dara gözcüydü.', picture: head(DARA), sound: 'call', gain: 0.4 },
      { at: 4.3, text: 'Kötü olanı buldu, herkese söyledi.', picture: daraAndAi, sound: 'tap' },
      { at: 7.1, text: 'Yapay zekâ ne dedi?', picture: ai, sound: 'call', gain: 0.4 },
      { at: 8.8, text: '“Gerekçe yok.”', picture: ai, isSamePage: true, sound: 'tap' },
      { at: 10.05, text: 'Köy, Dara’yı astı.', picture: head(DARA, false), sound: 'death', gain: 0.4 },
      { at: 11.9, text: 'Oysa Dara haklıydı.', picture: role('Seer'), isNight: true, sound: 'alone', gain: 0.2 },
      { at: 13.65, text: 'Kötü olan, yapay zekânın ta kendisiydi.', picture: role('BlindMinion'), isNight: true, sound: 'wolves', gain: 0.25 },
      { at: 16.9, text: 'Sen de masana bir yapay zekâ oturt.', picture: tableWithAi, sound: 'page_turn', gain: 0.4 },
      { at: 19, text: 'Konuşur, oy verir, yalan söyler.', picture: tableWithAi, isSamePage: true, sound: 'tap' },
      { at: 21.6, text: 'Bilgisayarında kur, adımlar sitemizde.', picture: () => <><div style={{ display: 'flex', justifyContent: 'center' }}><AiHead width={600} /></div><p style={{ margin: '70px 0 0', fontFamily: FONTS.body, fontSize: '50px', fontWeight: 700 }}>{GAME_FACTS.siteUrl}</p></>, sound: 'tap' },
      { at: 24.05, text: 'Bakalım, onu yakalayabilecek misin?', picture: tableWithAi, isNight: true, sound: 'call', gain: 0.4 },
    ],
  },
  'reel-how-to': {
    title: 'Reel — How to play',
    end: 37.7,
    cover: 1,
    scenes: [
      { at: 0, text: 'Vampir Köylü’yü hiç oynamadın mı?', picture: () => <div className="media-cover" style={{ width: '856px', height: '800px', border: '8px solid var(--ink)', boxSizing: 'border-box', overflow: 'hidden' }}><WolfAndSun /></div>, isNight: true, sound: 'drum_pulse', gain: 0.4 },
      { at: 2.4, text: 'Hemen anlatayım.', picture: () => heads(CAST, 4, 200), sound: 'call', gain: 0.4 },
      { at: 3.95, text: 'Herkese gizli bir rol gelir.', picture: phones(['phone-role-seer', 'phone-role-jester', 'phone-role-whitewolf'], 270, false), isNight: true, sound: 'page_turn', gain: 0.4 },
      { at: 5.95, text: 'Çoğunuz köylüsünüz.', picture: () => heads(CAST, 4, 200), sound: 'tap' },
      { at: 7.65, text: 'Ama aranızda kurt var.', picture: role('Werewolf'), isNight: true, sound: 'wolves', gain: 0.25 },
      { at: 9.7, text: 'Gece olur. Kurtlar bir kurban seçer.', picture: () => phone('phone-night-wolf', 470), isNight: true, sound: 'night', gain: 0.2 },
      { at: 12.8, text: 'Gözcü, birinin tarafını öğrenir.', picture: role('Seer'), isNight: true, sound: 'page_turn', gain: 0.4 },
      { at: 15.1, text: 'Doktor, birini korur.', picture: role('Doctor'), isNight: true, sound: 'page_turn', gain: 0.4 },
      { at: 17, text: 'Sabah, biri eksik olabilir.', picture: head(GIZEM, false), sound: 'dawn', gain: 0.25 },
      { at: 19, text: 'Tartışın. Suçlayın. Yalan söyleyin.', picture: pair(ADA, FIKRET), sound: 'call', gain: 0.4 },
      { at: 22.2, text: 'Sonra oy verin.', picture: () => phone('phone-voting', 470), sound: 'drum_pulse', gain: 0.4 },
      { at: 23.65, text: 'En çok oyu alan, asılır.', picture: head(FIKRET, false), sound: 'death', gain: 0.4 },
      { at: 25.85, text: 'Bütün kötüleri bulursanız, köy kazanır.', picture: () => heads([ADA, CEM, HAKAN], 3, 270), sound: 'dawn', gain: 0.25 },
      { at: 28.7, text: 'Kurtların sayısı size yetişirse, kurtlar.', picture: role('Werewolf'), isNight: true, sound: 'wolves', gain: 0.25 },
      { at: 31.95, text: 'Üç kişi ve telefonlarınız yeter. Ücretsiz.', picture: phones(['phone-menu', 'phone-menu', 'phone-menu'], 270, true), sound: 'tap' },
      { at: 35.2, text: 'İlk kurbanın kim olsun? Ona gönder.', picture: () => heads(CAST, 4, 200), isNight: true, sound: 'call', gain: 0.4 },
    ],
  },
};

const toFrame = (second: number) => Math.round(second * FPS);

/** The reels are written and spoken in Turkish, whatever the language of the options. */
export function getVoicedReelMeta(id: ReelId): CompositionMeta {
  const { title, scenes, end, cover, hasNoVoice } = REELS[id];
  const { width, height } = FORMAT_SPECS['9:16'];
  const totalFrames = toFrame(end) + END_FRAMES;

  return {
    id,
    title,
    fps: FPS,
    totalFrames,
    width,
    height,
    thumbnailFrame: toFrame(cover),
    voiceover: hasNoVoice ? undefined : `tr/${id}.mp3`,
    audioCues: [
      ...scenes.flatMap(({ at, sound, gain = 0.6 }) => (sound ? [{ frame: toFrame(at), sound, gain }] : [])),
      { frame: toFrame(end), sound: 'sonic_logo', gain: 1 },
    ],
    subtitles: [
      ...scenes.map(({ at, text }, i) => ({ startFrame: toFrame(at), endFrame: toFrame(scenes[i + 1]?.at ?? end), text })),
      { startFrame: toFrame(end) + 24, endFrame: totalFrames, text: `pocketwerewolf.com.tr. ${getMarketingCopy('tr').ctaBadge}` },
    ],
    requiredCaptures: ['phone-menu', 'phone-hunter', 'phone-lobby', 'phone-voting', 'phone-role-seer', 'phone-role-jester', 'phone-role-whitewolf', 'phone-night-wolf', 'phone-night-villager', 'tv-pair', 'tv-lobby', 'tv-dawn', 'story-tv-voting', 'story-tv-end'],
  };
}

export function VoicedReel({ id, frame, options }: { id: ReelId; frame: number; options: RenderOptions }) {
  const { scenes, end, isSnowing } = REELS[id];
  const { width, height } = FORMAT_SPECS['9:16'];
  const endFrame = toFrame(end);
  const scene = scenes.filter(({ at }) => frame >= toFrame(at)).at(-1) ?? scenes[0];
  const local = frame - toFrame(scene.at);
  // Each line lands in two steps, like a press
  const press = frame === 0 || local >= 4 ? 1 : local >= 2 ? 1.03 : 1.07;

  return (
    <WoodcutStage width={width} height={height} phase={frame >= endFrame || scene.isNight ? 'night' : 'day'} showSafeZones={options.showSafeZones}>
      {frame >= endFrame ? (
        <SonicLogoEndcard localFrame={frame - endFrame} badgeText={getMarketingCopy('tr').ctaBadge} isVertical />
      ) : (
        <>
          {isSnowing && scene.isNight && <Snow frame={frame} width={width} height={height} />}
          <div style={{ position: 'absolute', inset: '150px 160px 360px 64px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '40px', textAlign: 'center' }}>
            <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${press})` }}><div style={{ background: isSnowing ? 'var(--paper)' : undefined }}>{scene.picture(local)}</div></div>
            <div data-safe-content="" style={{ height: '330px', display: 'flex', alignItems: 'center', background: isSnowing ? 'var(--paper)' : undefined }}><Title size={scene.text.length === 1 ? 340 : scene.text.length > 34 ? 96 : 118}>{scene.text}</Title></div>
          </div>
          {!scene.isSamePage && toFrame(scene.at) > 0 && <KnifeWipe localFrame={local} durationFrames={6} />}
        </>
      )}
    </WoodcutStage>
  );
}
