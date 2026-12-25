import deLocale from '@/i18n/locales/de';
import enLocale from '@/i18n/locales/en';
import frLocale from '@/i18n/locales/fr';
import trLocale from '@/i18n/locales/tr';
import type { LanguageCode, RoleId } from '@/types/game';
import { GAME_FACTS } from './tokens';

const LOCALES = { en: enLocale, tr: trLocale, de: deLocale, fr: frLocale } as const;

export interface MarketingCopy {
  mechHookTitle: string;
  mechHookSub: string;
  mechHookPunch: string;
  emoHookPunch: string;
  tvTitle: string;
  tvSub: string;
  rolesTitle: string;
  rolesSub: string;
  wolfPhoneLabel: string;
  villagerPhoneLabel: string;
  dawnTitle: string;
  dawnSub: string;
  voteTitle: string;
  flexTitle: string;
  ctaBadge: string;
  nightMathHook: string;
  nightMathReveal: string;
  nightMathProof: string;
  nightMathClose: string;
  roleSecretPrompt: string;
  roleCta: string;
  thumbHeadline: string;
  thumbSub: string;
}

const COPY_MAP: Record<LanguageCode, MarketingCopy> = {
  en: {
    mechHookTitle: 'One is hunting. One is asleep.',
    mechHookSub: 'Same table. Same screen. Nobody can tell.',
    mechHookPunch: 'Everyone looks innocent.',
    emoHookPunch: 'Trust is the first casualty.',
    tvTitle: 'The village is your table.',
    tvSub: 'Open on a TV. Scan with your phone. No moderator sits out.',
    rolesTitle: `${GAME_FACTS.roleCount} woodcut roles.`,
    rolesSub: 'Your secret stays on your glass.',
    wolfPhoneLabel: 'WEREWOLF',
    villagerPhoneLabel: 'VILLAGER (ASLEEP)',
    dawnTitle: 'Dawn breaks.',
    dawnSub: 'Someone does not wake.',
    voteTitle: 'Who hangs?',
    flexTitle: 'No moderator. No downloads. No trust.',
    ctaBadge: 'Free · Open Source · Play in Browser',
    nightMathHook: 'Spot the Werewolf.',
    nightMathReveal: 'You cannot.',
    nightMathProof: 'Sleepers do sums on a screen just as dark.',
    nightMathClose: 'Across the table, nobody can tell.',
    roleSecretPrompt: 'Turn the page.',
    roleCta: 'Play in your browser',
    thumbHeadline: 'Trust No One',
    thumbSub: 'No moderator · 21 roles · Free in browser',
  },
  tr: {
    mechHookTitle: 'Biri avlanıyor. Biri uyuyor.',
    mechHookSub: 'Aynı masa. Aynı ekran. Kimse anlayamaz.',
    mechHookPunch: 'Herkes masum görünür.',
    emoHookPunch: 'İlk ölen güvendir.',
    tvTitle: 'Köy senin masan.',
    tvSub: 'TV’de aç. Telefonla tara. Kimse hakem olup dışarıda kalmaz.',
    rolesTitle: `${GAME_FACTS.roleCount} ahşap baskı rol.`,
    rolesSub: 'Sırrın yalnız senin ekranında kalır.',
    wolfPhoneLabel: 'KURTADAM',
    villagerPhoneLabel: 'KÖYLÜ (UYUYOR)',
    dawnTitle: 'Şafak söker.',
    dawnSub: 'Biri uyanmaz.',
    voteTitle: 'Kim asılacak?',
    flexTitle: 'Hakem yok. İndirme yok. Güven yok.',
    ctaBadge: 'Ücretsiz · Açık Kaynak · Tarayıcıda Oyna',
    nightMathHook: 'Kurtadamı bul.',
    nightMathReveal: 'Bulamazsın.',
    nightMathProof: 'Uyuyanlar da karanlık ekranda toplama çözer.',
    nightMathClose: 'Masadan bakınca ayırt edemezsin.',
    roleSecretPrompt: 'Sayfayı çevir.',
    roleCta: 'Tarayıcıda ücretsiz oyna',
    thumbHeadline: 'Kimseye Güvenme',
    thumbSub: 'Hakem yok · 21 rol · Tarayıcıda ücretsiz',
  },
  de: {
    mechHookTitle: 'Einer jagt. Einer schläft.',
    mechHookSub: 'Gleicher Tisch. Gleicher Bildschirm.',
    mechHookPunch: 'Alle wirken unschuldig.',
    emoHookPunch: 'Vertrauen stirbt zuerst.',
    tvTitle: 'Das Dorf ist dein Tisch.',
    tvSub: 'Auf dem TV öffnen. Mit dem Handy scannen.',
    rolesTitle: `${GAME_FACTS.roleCount} Rollen.`,
    rolesSub: 'Dein Geheimnis bleibt bei dir.',
    wolfPhoneLabel: 'WERWOLF',
    villagerPhoneLabel: 'DORF (SCHLÄFT)',
    dawnTitle: 'Morgengrauen.',
    dawnSub: 'Jemand wacht nicht auf.',
    voteTitle: 'Wer hängt?',
    flexTitle: 'Keine Leitung. Kein Download. Kein Vertrauen.',
    ctaBadge: 'Kostenlos · Open Source · Im Browser',
    nightMathHook: 'Finde den Werwolf.',
    nightMathReveal: 'Unmöglich.',
    nightMathProof: 'Schlafende rechnen auf ebenso dunklem Bildschirm.',
    nightMathClose: 'Vom Tisch aus sieht es keiner.',
    roleSecretPrompt: 'Seite wenden.',
    roleCta: 'Im Browser spielen',
    thumbHeadline: 'Trau Niemandem',
    thumbSub: '21 Rollen · Kostenlos im Browser',
  },
  fr: {
    mechHookTitle: 'L’un chasse. L’autre dort.',
    mechHookSub: 'Même table. Même écran. Aucun indice.',
    mechHookPunch: 'Tout le monde a l’air innocent.',
    emoHookPunch: 'La confiance meurt d’abord.',
    tvTitle: 'Le village est votre table.',
    tvSub: 'Ouvrez sur la télé. Scannez avec votre téléphone.',
    rolesTitle: `${GAME_FACTS.roleCount} rôles gravés.`,
    rolesSub: 'Votre secret reste sur votre écran.',
    wolfPhoneLabel: 'LOUP-GAROU',
    villagerPhoneLabel: 'VILLAGEOIS (DORT)',
    dawnTitle: 'L’aube se lève.',
    dawnSub: 'Quelqu’un ne se réveille pas.',
    voteTitle: 'Qui sera pendu ?',
    flexTitle: 'Sans meneur. Sans téléchargement.',
    ctaBadge: 'Gratuit · Open Source · Navigateur',
    nightMathHook: 'Trouvez le Loup-Garou.',
    nightMathReveal: 'Impossible.',
    nightMathProof: 'Les dormeurs calculent sur un écran aussi sombre.',
    nightMathClose: 'De loin, impossible à voir.',
    roleSecretPrompt: 'Tournez la page.',
    roleCta: 'Jouer dans le navigateur',
    thumbHeadline: 'Ne Faites Confiance',
    thumbSub: '21 rôles · Gratuit dans le navigateur',
  },
};

const ROLE_HOOKS: Partial<Record<RoleId, Record<'en' | 'tr', { hook: string; tactic: string }>>> = {
  Jester: {
    en: {
      hook: 'You do not want to survive.',
      tactic: 'Act just guilty enough to get hanged.',
    },
    tr: {
      hook: 'Hayatta kalmak istemezsin.',
      tactic: 'Asılacak kadar şüpheli davran, tek başına kazan.',
    },
  },
  WhiteWolf: {
    en: {
      hook: 'You hunt with the pack. Then you betray them.',
      tactic: 'Every second night, eliminate another wolf.',
    },
    tr: {
      hook: 'Sürüyle avlanırsın. Sonra onlara ihanet edersin.',
      tactic: 'İki gecede bir başka kurdu da öldür.',
    },
  },
};

/** The launch trailer tells one game. `lines` are said by Ece, Cem, Ada and Fikret. */
export interface StoryCopy {
  friends: string;
  oneIsWolf: string;
  whichOne: string;
  noClue: string;
  noClueWhy: string;
  hunts: string;
  dawn: string;
  dead: string;
  lines: [string, string, string, string];
  vote: string;
  relief: string;
  jester: string;
  wanted: string;
  wins: string;
  andWolf: string;
  wolfIs: string;
  roles: string;
  noModerator: string;
}

const STORY_MAP: Record<LanguageCode, StoryCopy> = {
  en: {
    friends: 'Eight friends.',
    oneIsWolf: 'One is a wolf.',
    whichOne: 'Which one?',
    noClue: 'You can’t tell.',
    noClueWhy: 'Sleeping villagers tap too: they do sums.',
    hunts: 'The wolf has chosen.',
    dawn: 'Dawn breaks.',
    dead: 'Someone does not wake.',
    lines: ['“Cem is too quiet.”', '“I’m listening.”', '“I say it’s Fikret.”', '“Fine. Hang me.”'],
    vote: 'Who hangs?',
    relief: 'The village is safe.',
    jester: 'Fikret was the Jester.',
    wanted: 'That was the plan.',
    wins: 'And wins alone.',
    andWolf: 'And the wolf?',
    wolfIs: 'Ada. Still at the table.',
    roles: `${GAME_FACTS.roleCount} roles.`,
    noModerator: 'No moderator. No downloads. No trust.',
  },
  tr: {
    friends: 'Sekiz arkadaş.',
    oneIsWolf: 'Biri kurt.',
    whichOne: 'Hangisi?',
    noClue: 'Bulamazsın.',
    noClueWhy: 'Uyuyan köylüler de dokunur: toplama yaparlar.',
    hunts: 'Kurt avını seçti.',
    dawn: 'Şafak söktü.',
    dead: 'Biri uyanmadı.',
    lines: ['“Cem çok sessiz.”', '“Dinliyorum.”', '“Bence Fikret.”', '“İyi. Asın beni.”'],
    vote: 'Kim asılacak?',
    relief: 'Köy kurtuldu.',
    jester: 'Fikret Soytarıydı.',
    wanted: 'Planı buydu.',
    wins: 'Tek başına kazandı.',
    andWolf: 'Peki ya kurt?',
    wolfIs: 'Ada. Hâlâ masada.',
    roles: `${GAME_FACTS.roleCount} rol.`,
    noModerator: 'Hakem yok. İndirme yok. Güven yok.',
  },
  de: {
    friends: 'Acht Freunde.',
    oneIsWolf: 'Einer ist ein Wolf.',
    whichOne: 'Wer?',
    noClue: 'Du siehst es nicht.',
    noClueWhy: 'Auch Schlafende tippen: Sie rechnen.',
    hunts: 'Der Wolf hat gewählt.',
    dawn: 'Der Morgen graut.',
    dead: 'Jemand wacht nicht auf.',
    lines: ['„Cem ist so still.“', '„Ich höre zu.“', '„Ich sage: Fikret.“', '„Gut. Hängt mich.“'],
    vote: 'Wer hängt?',
    relief: 'Das Dorf ist sicher.',
    jester: 'Fikret war der Narr.',
    wanted: 'Genau das war der Plan.',
    wins: 'Und gewinnt allein.',
    andWolf: 'Und der Wolf?',
    wolfIs: 'Ada. Noch am Tisch.',
    roles: `${GAME_FACTS.roleCount} Rollen.`,
    noModerator: 'Keine Leitung. Kein Download. Kein Vertrauen.',
  },
  fr: {
    friends: 'Huit amis.',
    oneIsWolf: 'Un loup parmi eux.',
    whichOne: 'Lequel ?',
    noClue: 'Impossible à dire.',
    noClueWhy: 'Les dormeurs touchent aussi l’écran : ils calculent.',
    hunts: 'Le loup a choisi.',
    dawn: 'L’aube se lève.',
    dead: 'Quelqu’un ne se réveille pas.',
    lines: ['« Cem ne dit rien. »', '« J’écoute. »', '« Moi, je dis Fikret. »', '« Allez, pendez-moi. »'],
    vote: 'Qui sera pendu ?',
    relief: 'Le village est sauvé.',
    jester: 'Fikret était le Bouffon.',
    wanted: 'C’était son plan.',
    wins: 'Et gagne seul.',
    andWolf: 'Et le loup ?',
    wolfIs: 'Ada. Toujours à table.',
    roles: `${GAME_FACTS.roleCount} rôles.`,
    noModerator: 'Sans meneur. Sans téléchargement. Sans confiance.',
  },
};

export function getStoryCopy(lang: LanguageCode): StoryCopy {
  return STORY_MAP[lang];
}

export function getMarketingCopy(lang: LanguageCode): MarketingCopy {
  return COPY_MAP[lang];
}

export function getRoleInfo(lang: LanguageCode, role: RoleId) {
  const locale = LOCALES[lang];
  const rolesTable = locale.roles as unknown as Record<RoleId, { name: string; teamName: string; desc: string }>;
  const entry = rolesTable[role];
  const teamLabel = entry.teamName;
  const custom = ROLE_HOOKS[role]?.[lang === 'tr' ? 'tr' : 'en'];
  return {
    name: entry.name,
    desc: entry.desc,
    teamLabel,
    hook: custom?.hook ?? entry.name,
    tactic: custom?.tactic ?? entry.desc,
  };
}
