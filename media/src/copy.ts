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
  emoHookTitle: string;
  emoHookPunch: string;
  tvTitle: string;
  tvSub: string;
  rolesTitle: string;
  rolesSub: string;
  nightTitle: string;
  nightSub: string;
  wolfPhoneLabel: string;
  villagerPhoneLabel: string;
  dawnTitle: string;
  dawnSub: string;
  voteTitle: string;
  voteSub: string;
  twistsTitle: string;
  twistHunter: string;
  twistJester: string;
  twistWhiteWolf: string;
  flexTitle: string;
  flexItems: [string, string, string];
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
    emoHookTitle: 'Your friends are not who they seem.',
    emoHookPunch: 'Trust is the first casualty.',
    tvTitle: 'The village is your table.',
    tvSub: 'Open on a TV. Scan with your phone. No moderator sits out.',
    rolesTitle: `${GAME_FACTS.roleCount} woodcut roles.`,
    rolesSub: 'Your secret stays on your glass.',
    nightTitle: 'Night falls.',
    nightSub: 'Sleeping villagers solve sums. Every finger moves.',
    wolfPhoneLabel: 'WEREWOLF',
    villagerPhoneLabel: 'VILLAGER (ASLEEP)',
    dawnTitle: 'Dawn breaks.',
    dawnSub: 'Someone does not wake.',
    voteTitle: 'Who hangs?',
    voteSub: 'Accuse. Defend. Mark your suspects.',
    twistsTitle: 'Every role bends the night.',
    twistHunter: 'Hunter fires on death',
    twistJester: 'Jester wins if hanged',
    twistWhiteWolf: 'White Wolf hunts the pack',
    flexTitle: 'No moderator. No downloads. No trust.',
    flexItems: ['TV Village Square', 'Bots for Empty Seats', 'Shared Phone & Print Cards'],
    ctaBadge: 'Free · Open Source · Play in Browser',
    nightMathHook: 'Spot the Werewolf.',
    nightMathReveal: 'You cannot.',
    nightMathProof: 'Sleepers do sums on the exact same dark screen.',
    nightMathClose: 'Same screen. Same tap. Zero leaks.',
    roleSecretPrompt: 'Turn the page.',
    roleCta: 'Play in your browser',
    thumbHeadline: 'Trust No One',
    thumbSub: 'No moderator · 21 roles · Free in browser',
  },
  tr: {
    mechHookTitle: 'Biri avlanıyor. Biri uyuyor.',
    mechHookSub: 'Aynı masa. Aynı ekran. Kimse anlayamaz.',
    mechHookPunch: 'Herkes masum görünür.',
    emoHookTitle: 'Arkadaşların göründüğü gibi değil.',
    emoHookPunch: 'İlk ölen güvendir.',
    tvTitle: 'Köy senin masan.',
    tvSub: 'TV’de aç. Telefonla tara. Kimse hakem olup dışarıda kalmaz.',
    rolesTitle: `${GAME_FACTS.roleCount} ahşap baskı rol.`,
    rolesSub: 'Sırrın yalnız senin ekranında kalır.',
    nightTitle: 'Gece çöker.',
    nightSub: 'Uyuyan köylüler toplama yapar. Herkesin parmağı oynar.',
    wolfPhoneLabel: 'KURTADAM',
    villagerPhoneLabel: 'KÖYLÜ (UYUYOR)',
    dawnTitle: 'Şafak söker.',
    dawnSub: 'Biri uyanmaz.',
    voteTitle: 'Kim asılacak?',
    voteSub: 'Suçla. Savun. Şüphelilerini işaretle.',
    twistsTitle: 'Her rol geceyi tersine çevirir.',
    twistHunter: 'Avcı ölürken vurur',
    twistJester: 'Soytarı asılırsa kazanır',
    twistWhiteWolf: 'Beyaz Kurt sürüyü avlar',
    flexTitle: 'Hakem yok. İndirme yok. Güven yok.',
    flexItems: ['TV Köy Meydanı', 'Eksik Yere Bot', 'Ortak Telefon ve Kartlar'],
    ctaBadge: 'Ücretsiz · Açık Kaynak · Tarayıcıda Oyna',
    nightMathHook: 'Kurtadamı bul.',
    nightMathReveal: 'Bulamazsın.',
    nightMathProof: 'Uyuyanlar aynı karanlık ekranda toplama çözer.',
    nightMathClose: 'Aynı ekran. Aynı ses. Sıfır ipucu.',
    roleSecretPrompt: 'Sayfayı çevir.',
    roleCta: 'Tarayıcıda ücretsiz oyna',
    thumbHeadline: 'Kimseye Güvenme',
    thumbSub: 'Hakem yok · 21 rol · Tarayıcıda ücretsiz',
  },
  de: {
    mechHookTitle: 'Einer jagt. Einer schläft.',
    mechHookSub: 'Gleicher Tisch. Gleicher Bildschirm.',
    mechHookPunch: 'Alle wirken unschuldig.',
    emoHookTitle: 'Deine Freunde lügen.',
    emoHookPunch: 'Vertrauen stirbt zuerst.',
    tvTitle: 'Das Dorf ist dein Tisch.',
    tvSub: 'Auf dem TV öffnen. Mit dem Handy scannen.',
    rolesTitle: `${GAME_FACTS.roleCount} Rollen.`,
    rolesSub: 'Dein Geheimnis bleibt bei dir.',
    nightTitle: 'Die Nacht bricht an.',
    nightSub: 'Schlafende rechnen. Jeder Finger tippt.',
    wolfPhoneLabel: 'WERWOLF',
    villagerPhoneLabel: 'DORF (SCHLÄFT)',
    dawnTitle: 'Morgengrauen.',
    dawnSub: 'Jemand wacht nicht auf.',
    voteTitle: 'Wer hängt?',
    voteSub: 'Beschuldige. Verteidige dich. Stimme ab.',
    twistsTitle: 'Jede Rolle bricht die Regeln.',
    twistHunter: 'Jäger schießt im Tod',
    twistJester: 'Narr gewinnt am Galgen',
    twistWhiteWolf: 'Weißer Wolf jagt Wölfe',
    flexTitle: 'Keine Leitung. Kein Download. Kein Vertrauen.',
    flexItems: ['TV-Dorfplatz', 'Bots für leere Plätze', 'Handy & Druckkarten'],
    ctaBadge: 'Kostenlos · Open Source · Im Browser',
    nightMathHook: 'Finde den Werwolf.',
    nightMathReveal: 'Unmöglich.',
    nightMathProof: 'Schlafende lösen Aufgaben auf demselben Bildschirm.',
    nightMathClose: 'Gleicher Bildschirm. Kein Verrat.',
    roleSecretPrompt: 'Seite wenden.',
    roleCta: 'Im Browser spielen',
    thumbHeadline: 'Trau Niemandem',
    thumbSub: '21 Rollen · Kostenlos im Browser',
  },
  fr: {
    mechHookTitle: 'L’un chasse. L’autre dort.',
    mechHookSub: 'Même table. Même écran. Aucun indice.',
    mechHookPunch: 'Tout le monde a l’air innocent.',
    emoHookTitle: 'Vos amis vous mentent.',
    emoHookPunch: 'La confiance meurt d’abord.',
    tvTitle: 'Le village est votre table.',
    tvSub: 'Ouvrez sur la télé. Scannez avec votre téléphone.',
    rolesTitle: `${GAME_FACTS.roleCount} rôles gravés.`,
    rolesSub: 'Votre secret reste sur votre écran.',
    nightTitle: 'La nuit tombe.',
    nightSub: 'Les dormeurs calculent. Chaque doigt bouge.',
    wolfPhoneLabel: 'LOUP-GAROU',
    villagerPhoneLabel: 'VILLAGEOIS (DORT)',
    dawnTitle: 'L’aube se lève.',
    dawnSub: 'Quelqu’un ne se réveille pas.',
    voteTitle: 'Qui sera pendu ?',
    voteSub: 'Accusez. Défendez-vous. Votez.',
    twistsTitle: 'Chaque rôle brise les règles.',
    twistHunter: 'Le Chasseur tire en mourant',
    twistJester: 'Le Bouffon gagne pendu',
    twistWhiteWolf: 'Le Loup Blanc trahit la meute',
    flexTitle: 'Sans meneur. Sans téléchargement.',
    flexItems: ['Place du village TV', 'Bots intégrés', 'Téléphone partagé & cartes'],
    ctaBadge: 'Gratuit · Open Source · Navigateur',
    nightMathHook: 'Trouvez le Loup-Garou.',
    nightMathReveal: 'Impossible.',
    nightMathProof: 'Les dormeurs font des additions sur le même écran.',
    nightMathClose: 'Même écran. Zéro fuite.',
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
