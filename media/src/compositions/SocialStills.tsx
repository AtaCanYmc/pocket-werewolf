import type { ReactNode } from 'react';
import { DEFAULT_PRESETS, ROLES } from '@/config/roles';
import type { RoleDeckItem, RoleId } from '@/types/game';
import WolfAndSun from '@/woodcut/WolfAndSun';
import { CAST } from '../cast';
import { BigHead, RoleCard, Title } from '../components/Cuts';
import { PhoneFrame, TvFrame } from '../components/DeviceFrames';
import { CardBack, CardSheet, PaperCard } from '../components/PaperCards';
import { WoodcutStage } from '../components/WoodcutStage';
import plaquesAll from '../plaques/all.webp';
import plaquesFan from '../plaques/fan.webp';
import plaquesNames from '../plaques/names.webp';
import plaqueRelief from '../plaques/relief.webp';
import { captureUrl, FONTS, FORMAT_SPECS, FPS, GAME_FACTS } from '../tokens';
import type { CompositionMeta, FormatId, RenderOptions } from '../types';

export type StillsId = 'post-how-to' | 'post-who' | 'post-riddle' | 'post-jester' | 'post-tv' | 'post-decks' | 'post-print' | 'post-plaques' | 'post-bingo' | 'post-dilemma' | 'post-evening' | 'post-suspects' | 'post-roles' | 'post-tips' | 'post-wolf' | 'post-mixups' | 'post-night' | 'post-excuses' | 'stories';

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

/** The same rule. If Deniz were the wolf, Gizem would be lying too, and if it were Gizem, Bora would. That leaves Bora. */
const STORY_RIDDLE = [
  ['Bora', '“Kurt, Deniz.”'],
  ['Deniz', '“Bora yalan söylüyor.”'],
  ['Gizem', '“Deniz kurt değil.”'],
];

/** What each person says about the wolf */
const Claims = ({ lines }: { lines: string[][] }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '26px', width: '900px' }}>
      {lines.map(([name, line]) => (
        <div key={name} style={{ display: 'flex', alignItems: 'center', gap: '36px', textAlign: 'left' }}>
          <BigHead who={person(name)} width={190} />
          <p style={{ margin: 0, fontFamily: FONTS.body, fontSize: '48px', fontWeight: 700, lineHeight: 1.2 }}>
            <span style={{ display: 'block', fontSize: '36px', fontWeight: 400 }}>{name}</span>
            {line}
          </p>
        </div>
      ))}
    </div>
);

const faces = (names: string[], width: number) => (
  <div style={{ display: 'flex', gap: '40px' }}>{names.map(name => <BigHead key={name} who={person(name)} width={width} />)}</div>
);
const cards = (roles: RoleId[], height: number) => <div style={{ display: 'flex', gap: '40px' }}>{roles.map(role => <RoleCard key={role} role={role} height={height} />)}</div>;

/** Everyone in the cast, and a cross over those who are gone */
const village = (dead: string[] = []) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 212px)', gap: '60px 28px' }}>{CAST.map(who => <BigHead key={who.id} who={who} width={212} isAlive={!dead.includes(who.name)} />)}</div>
);

const BINGO = ['Ben köylüyüm.', 'Çok sessizsin.', 'Çok konuşuyorsun.', 'Neden bana bakıyorsun?', 'Gözcü benim!', 'Hayır, Gözcü benim!', 'Kurt olsam söylerdim.', 'Ben demiştim.', 'Bir el daha!'];
const Bingo = () => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 300px)', gridAutoRows: '300px', gap: '8px', padding: '8px', background: 'var(--ink)' }}>
    {BINGO.map(line => (
      <p key={line} style={{ margin: 0, padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--paper)', fontFamily: FONTS.body, fontSize: '40px', fontWeight: 700, lineHeight: 1.2 }}>{line}</p>
    ))}
  </div>
);

const EVENING = [['21.00', 'Bir el oynayıp kalkarız.'], ['21.40', 'Rövanş isterim.'], ['23.10', 'Hadi, son el.'], ['00.30', 'Bu gerçekten son el.'], ['02.00', 'Sen kurt muydun?!']];
const Rows = ({ rows }: { rows: string[][] }) => (
  <div style={{ width: '920px', borderBottom: '6px solid var(--ink)' }}>
    {rows.map(([time, line]) => (
      <div key={time} style={{ display: 'flex', alignItems: 'center', gap: '44px', height: '158px', borderTop: '6px solid var(--ink)', textAlign: 'left' }}>
        <span style={{ flex: 'none', width: '210px', fontFamily: FONTS.display, fontSize: '84px', fontWeight: 800 }}>{time}</span>
        <span style={{ fontFamily: FONTS.body, fontSize: '46px', fontWeight: 700 }}>{line}</span>
      </div>
    ))}
  </div>
);

const SUSPECTS = [['Ece', 'Hiç konuşmadı.'], ['Hakan', 'Herkesi suçladı.'], ['Deniz', '“Bana güvenin” dedi.'], ['Ada', 'Rolünü görünce gülümsedi.']];

const Dilemma = () => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '44px' }}>
    <RoleCard role="Seer" height={480} />
    <div style={{ display: 'flex', gap: '30px' }}>
      {[['A', 'Söylerim. Kurtlar gece beni yer.'], ['B', 'Susarım. Köy yanlış kişiyi asabilir.']].map(([letter, line]) => (
        <div key={letter} style={{ boxSizing: 'border-box', width: '450px', padding: '26px 28px 32px', border: '6px solid var(--ink)' }}>
          <Title size={96}>{letter}</Title>
          <p style={{ margin: '14px 0 0', fontFamily: FONTS.body, fontSize: '40px', fontWeight: 700, lineHeight: 1.2 }}>{line}</p>
        </div>
      ))}
    </div>
  </div>
);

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
        picture: <Claims lines={RIDDLE} />,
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
  'post-bingo': {
    title: 'Post — Village Bingo',
    format: '3:4',
    stills: [
      { title: 'Köy bingosu', note: 'Bu akşam kaçını duyarsınız? Kaydet.', picture: <Bingo /> },
    ],
  },
  'post-dilemma': {
    title: 'Post — The Seer’s Dilemma',
    format: '3:4',
    stills: [
      { title: 'Gözcüsün. Kurdu buldun. Söyler misin?', note: 'A mı, B mi? Yoruma yaz.', picture: <Dilemma />, isNight: true },
    ],
  },
  'post-evening': {
    title: 'Post — Just One Game',
    format: '3:4',
    stills: [
      { title: '“Bir el oynayıp kalkarız.”', note: 'Siz saat kaçta kalkıyorsunuz?', picture: <Rows rows={EVENING} />, isNight: true },
    ],
  },
  'post-suspects': {
    title: 'Post — Whom Do You Hang?',
    format: '3:4',
    stills: [
      { title: 'Kimi asarsın?', note: 'Tek oyun var. Yoruma yaz.', picture: <Claims lines={SUSPECTS} /> },
    ],
  },
  'post-roles': {
    title: 'Post — All 21 Roles',
    format: '3:4',
    stills: [
      { title: '21 rol var. Sana hep hangisi geliyor?', note: 'Yoruma yaz.', picture: <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '16px', width: '940px' }}>{(Object.keys(ROLES) as RoleId[]).map(role => <RoleCard key={role} role={role} height={196} border={4} />)}</div>, isNight: true },
    ],
  },
  'post-tips': {
    title: 'Post — First Game (6 slides)',
    format: '3:4',
    stills: [
      { title: 'İlk kez mi oynuyorsun?', note: '4 taktik. Kaydır, kaydet.', picture: village(), isNight: true },
      { title: '1. Susma.', note: 'Köylüysen konuş. Sessiz kalan şüphe çeker.', picture: <BigHead who={person('Deniz')} width={720} /> },
      { title: '2. “Neden?” diye sor.', note: 'Suçlayan gerekçesini de söylesin. Söylemiyorsa aklında tut.', picture: faces(['Ada', 'Bora'], 430) },
      { title: '3. Oyları aklında tut.', note: 'Kim kime oy verdi? Kurtlar birbirini kollayabilir.', picture: phone('phone-voting', 500, 880) },
      { title: '4. Rolünü hemen söyleme.', note: 'Gözcü olduğunu öğrenen kurt, gece sana gelir.', picture: <RoleCard role="Seer" height={820} />, isNight: true },
      { title: 'Hazırsın.', note: 'Önce botlarla dene. Alıştırma oyunu her adımı anlatır.', picture: phone('phone-menu', 480, 880), isNight: true },
    ],
  },
  'post-wolf': {
    title: 'Post — You Are the Wolf (6 slides)',
    format: '3:4',
    stills: [
      { title: 'Kurt çıktın. Sakin ol.', note: '4 adımda hayatta kal.', picture: <RoleCard role="Werewolf" height={840} />, isNight: true },
      { title: '1. Gülümseme.', note: 'Rolünü yeni gördün. Şimdi herkes yüzlere bakıyor.', picture: <BigHead who={person('Ece')} width={720} /> },
      { title: '2. İlk suçlayan olma.', note: 'İkinci ol. Birinin şüphesine katılmak daha az göze batar.', picture: faces(['Fikret', 'Hakan'], 430) },
      { title: '3. Öteki kurdu savunma.', note: 'Köy onu asacaksa sen de oy ver. Sana güvenirler.', picture: <div style={{ display: 'flex', gap: '40px' }}><BigHead who={person('Cem')} width={430} isAlive={false} /><BigHead who={person('Ece')} width={430} /></div> },
      { title: '4. Hikâyeni gece hazırla.', note: 'Sabah “Neden o?” diye soracaklar.', picture: phone('phone-night-wolf', 480, 840), isNight: true },
      { title: 'Köy hâlâ uyuyor.', note: 'Kurt olunca hemen belli eden arkadaşına gönder.', picture: wolfAndSun(900, 760), isNight: true },
    ],
  },
  'post-mixups': {
    title: 'Post — Roles People Mix Up (6 slides)',
    format: '3:4',
    stills: [
      { title: 'Bu rolleri karıştırma.', note: '4 çift. Kaydır, kaydet.', picture: cards(['Doctor', 'Witch'], 640), isNight: true },
      { title: 'Doktor mu, Cadı mı?', note: 'Doktor her gece birini korur. Cadı’nın bütün oyunda bir şifa, bir de zehir iksiri var.', picture: cards(['Doctor', 'Witch'], 640) },
      { title: 'Gözcü mü, Büyücü mü?', note: 'Gözcü kurdu arar. Büyücü, kurtlar için Gözcü’yü arar.', picture: cards(['Seer', 'Sorceress'], 640), isNight: true },
      { title: 'Kör mü, Bilen mi?', note: 'İki minyon da kurtlardan yana. Kurtların kim olduğunu yalnız Bilen Minyon bilir.', picture: cards(['BlindMinion', 'KnowingMinion'], 640) },
      { title: 'Kurt mu, Beyaz Kurt mu?', note: 'İkisi birlikte avlanır. Ama Beyaz Kurt tek başına kazanmak ister, öteki kurtları da öldürebilir.', picture: cards(['Werewolf', 'WhiteWolf'], 640), isNight: true },
      { title: 'Hangisi hâlâ karışık?', note: 'Yoruma yaz, anlatalım. 21 rolün hepsi sitemizde.', picture: wolfAndSun(900, 760), isNight: true },
    ],
  },
  'post-night': {
    title: 'Post — The Story of a Night (6 slides)',
    format: '3:4',
    stills: [
      { title: 'Sekiz kişi uyudu.', note: 'Bir gecenin hikâyesi. Kaydır.', picture: village(), isNight: true },
      { title: 'Yedi kişi uyandı.', note: 'Gizem artık yok.', picture: village(['Gizem']) },
      { title: 'Fikret, “Kurt, Cem” dedi.', note: 'Cem itiraz etti. Kimse dinlemedi.', picture: faces(['Fikret', 'Cem'], 430) },
      { title: 'Köy, Cem’i astı.', note: 'Altı kişi kaldı.', picture: <BigHead who={person('Cem')} width={720} isAlive={false} /> },
      { title: 'Cem, Doktor’du.', note: 'Bu gece kimseyi koruyan yok.', picture: <RoleCard role="Doctor" height={820} /> },
      { title: 'Fikret gülümsedi.', note: 'Senin köyünde de oldu mu? Yoruma yaz.', picture: <RoleCard role="Werewolf" height={820} />, isNight: true },
    ],
  },
  'post-excuses': {
    title: 'Post — Five Excuses (7 slides)',
    format: '3:4',
    stills: [
      { title: 'Oynamamak için 5 bahane', note: 'Hepsinin çözümü var. Kaydır.', picture: faces(['Deniz', 'Hakan'], 430), isNight: true },
      { title: '“Kişi eksik.”', note: 'Boş yerlere botlar oturur.', picture: village() },
      { title: '“Telefonumun şarjı bitti.”', note: 'Bir telefonu sırayla kullanın. Araya giren sayfa rolleri saklar.', picture: faces(['Ada', 'Bora'], 430), isNight: true },
      { title: '“Aynı yerde değiliz.”', note: 'Bağlantıyı gönder, görüntülü konuşurken oynayın.', picture: phone('phone-lobby', 500, 880) },
      { title: '“Vaktimiz yok.”', note: 'Tek Gece: bir gece, bir oylama. 5-10 dakika.', picture: wolfAndSun(900, 760), isNight: true },
      { title: '“Kuralları bilmiyorum.”', note: 'Botlarla alıştırma oyunu her adımı anlatır.', picture: phone('phone-menu', 480, 880) },
      { title: 'Başka bahanen var mı?', note: 'Yoruma yaz, çözelim. Hep bahane bulan arkadaşına gönder.', picture: <BigHead who={person('Hakan')} width={720} />, isNight: true },
    ],
  },
  // The lower part stays empty for Instagram's own sticker: a poll, a quiz and a link
  stories: {
    title: 'Stories (13)',
    format: '9:16',
    stills: [
      { title: 'Bu akşam kim yalan söylüyor?', picture: wolfAndSun(900, 640), isNight: true },
      { title: 'Biri kurt, biri uyuyor. Hangisi kurt?', picture: <div style={{ display: 'flex', gap: '28px' }}>{phone('phone-night-villager', 440, 640, 'A')}{phone('phone-night-wolf', 440, 640, 'B')}</div>, isNight: true },
      { title: 'Kartlar evde mi kaldı?', note: '3 kişi yeter. İndirme yok, ücretsiz.', picture: phone('phone-lobby', 480, 600) },
      { title: 'Yalan söylerken yüzün belli eder mi?', picture: faces(['Ada', 'Fikret'], 430) },
      { title: 'Bu hangi rol?', note: 'Her gece birinin tarafını öğrenir.', picture: <RoleCard role="Seer" height={640} />, isNight: true },
      { title: 'Hangisini çekmek istersin?', picture: cards(['Werewolf', 'Villager'], 610) },
      { title: 'Kurt sensin. İlk gece kimi yersin?', picture: <RoleCard role="Werewolf" height={600} />, isNight: true },
      { title: 'Kurt kim?', note: 'Biri kurt. Yalnız kurt yalan söylüyor.', picture: <Claims lines={STORY_RIDDLE} />, isNight: true },
      { title: 'Grubunun Soytarısı kim?', note: 'Asılmak için uğraşır. Asarsanız kazanır.', picture: <RoleCard role="Jester" height={540} /> },
      { title: 'Sevgilin kurt çıktı. Onu ele verir misin?', picture: faces(['Ece', 'Hakan'], 430), isNight: true },
      { title: 'Oyunda ne kadar yalancısın?', picture: <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 200px)', gap: '34px 24px' }}>{CAST.map(who => <BigHead key={who.id} who={who} width={200} />)}</div> },
      { title: 'Köy bu akşam toplanıyor.', note: 'Geç kalanı kurt yer.', picture: wolfAndSun(900, 600), isNight: true },
      { title: 'Bu akşam telefonsuz oynayın.', note: '27 rol kartı. Yazdır, kes, dağıt.', picture: <div style={{ display: 'flex', alignItems: 'center' }}><PaperCard role="Seer" width={265} turn={-7} /><PaperCard role="Werewolf" width={345} /><PaperCard role="Jester" width={265} turn={7} /></div>, isNight: true },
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
