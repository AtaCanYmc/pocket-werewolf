import { RoleDefinition, RoleId, RolePreset } from '@/types/game';

/**
 * Helper to resolve public assets correctly across base URLs (e.g. GitHub Pages or subpaths).
 */
export function getAssetPath(path: string): string {
  const base = import.meta.env?.BASE_URL || './';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  return `${cleanBase}${cleanPath}`;
}

/**
 * Pocket Werewolf - Role Definitions, Assets, and Presets
 */
export const ROLES: Record<RoleId, RoleDefinition> = {
  Werewolf: {
    id: 'Werewolf',
    name: 'Kurtadam',
    team: 'evil',
    color: 'text-rose-400 border-rose-500/30 bg-rose-950/20',
    glowColor: 'blood',
    description: 'Geceleri diğer kurtadamlarla birlikte bir köylüyü avlar. Köylüleri kandırıp hayatta kalmaya çalışın.',
    nightOrder: 2,
    hasNightAction: true,
    actionPrompt: 'Bu gece kimi avlamak istiyorsunuz?',
    actionType: 'werewolf_kill',
    targetScope: 'alive_villagers',
  },
  Villager: {
    id: 'Villager',
    name: 'Köylü',
    team: 'good',
    color: 'text-emerald-400 border-emerald-500/30 bg-emerald-950/20',
    glowColor: 'emerald',
    description: 'Geceleri uyur. Gündüzleri tartışmalara katılarak kurtadamları tespit etmeye ve asmaya çalışır.',
    nightOrder: null,
    hasNightAction: false,
    actionPrompt: null,
    actionType: null,
  },
  Seer: {
    id: 'Seer',
    name: 'Gözcü (Kahin)',
    team: 'good',
    color: 'text-indigo-400 border-indigo-500/30 bg-indigo-950/20',
    glowColor: 'mystic',
    description: 'Her gece bir oyuncunun zihnini okuyarak onun Masum mu yoksa Kurtadam mı olduğunu öğrenir.',
    nightOrder: 1,
    hasNightAction: true,
    actionPrompt: 'Bu gece kimin rolünü görmek istiyorsunuz?',
    actionType: 'seer_inspect',
    targetScope: 'alive_others',
  },
  Doctor: {
    id: 'Doctor',
    name: 'Doktor',
    team: 'good',
    color: 'text-sky-400 border-sky-500/30 bg-sky-950/20',
    glowColor: 'mystic',
    description: 'Her gece bir oyuncuyu (kendisi dahil) korur. Kurtlar o oyuncuya saldırırsa oyuncu ölmez.',
    nightOrder: 3,
    hasNightAction: true,
    actionPrompt: 'Bu gece kimi korumak istiyorsunuz?',
    actionType: 'doctor_heal',
    targetScope: 'alive_all',
  },
  Witch: {
    id: 'Witch',
    name: 'Cadı',
    team: 'good',
    color: 'text-purple-400 border-purple-500/30 bg-purple-950/20',
    glowColor: 'mystic',
    description: 'Oyun boyunca 1 kez İyileştirme İksiri (kurtların hedefi kurtarır) ve 1 kez Zehir İksiri (birini öldürür) kullanabilir.',
    nightOrder: 4,
    hasNightAction: true,
    actionPrompt: 'İksirlerinizi kullanmak ister misiniz?',
    actionType: 'witch_potion',
    targetScope: 'witch_choice',
  },
  Hunter: {
    id: 'Hunter',
    name: 'Avcı',
    team: 'good',
    color: 'text-amber-400 border-amber-500/30 bg-amber-950/20',
    glowColor: 'emerald',
    description: 'Öldürüldüğünde (gece veya asılarak), son nefesinde yanında bir oyuncuyu daha vurup götürebilir.',
    nightOrder: null,
    hasNightAction: false,
    actionPrompt: null,
    actionType: 'hunter_shot',
  },
  Sorceress: {
    id: 'Sorceress',
    name: 'Büyücü',
    team: 'evil',
    color: 'text-pink-400 border-pink-500/30 bg-pink-950/20',
    glowColor: 'blood',
    description: 'Kurtadamların müttefikidir. Her gece seçtiği bir kişinin Gözcü olup olmadığını öğrenir.',
    nightOrder: 1,
    hasNightAction: true,
    actionPrompt: 'Bu gece kimin Gözcü olduğunu test etmek istiyorsunuz?',
    actionType: 'sorceress_inspect',
    targetScope: 'alive_others',
  },
  BlindMinion: {
    id: 'BlindMinion',
    name: 'Kör Minyon',
    team: 'evil',
    color: 'text-rose-400 border-rose-500/30 bg-rose-950/20',
    glowColor: 'blood',
    description: 'Kurtlar kazanırsa kazanır, ancak kurtların kim olduğunu bilmez ve gece uyanmaz.',
    nightOrder: null,
    hasNightAction: false,
    actionPrompt: null,
    actionType: null,
  },
  KnowingMinion: {
    id: 'KnowingMinion',
    name: 'Bilen Minyon',
    team: 'evil',
    color: 'text-rose-400 border-rose-500/30 bg-rose-950/20',
    glowColor: 'blood',
    description: 'Kurtların kim olduğunu bilir, ancak kurtlar onun kim olduğunu bilmez. Kurtlar kazanırsa kazanır.',
    nightOrder: null,
    hasNightAction: false,
    actionPrompt: null,
    actionType: null,
  },
  DreamWolf: {
    id: 'DreamWolf',
    name: 'Rüya Kurdu',
    team: 'evil',
    color: 'text-rose-400 border-rose-500/30 bg-rose-950/20',
    glowColor: 'blood',
    description: 'Kurtadamdır fakat diğer kurtlardan biri ölene kadar geceleri uyanmaz.',
    nightOrder: null,
    hasNightAction: false,
    actionPrompt: null,
    actionType: null,
  },
  ShadowWolf: {
    id: 'ShadowWolf',
    name: 'Gölge Kurt',
    team: 'evil',
    color: 'text-rose-400 border-rose-500/30 bg-rose-950/20',
    glowColor: 'blood',
    description: 'Kurtlarla birlikte avlanır. Ona bakan Gözcü, kurtların tarafında olmadığını görür.',
    nightOrder: 2,
    hasNightAction: true,
    actionPrompt: 'Bu gece kimi avlamak istiyorsunuz?',
    actionType: 'werewolf_kill',
    targetScope: 'alive_villagers',
  },
  Jester: {
    id: 'Jester',
    name: 'Soytarı',
    team: 'neutral',
    color: 'text-amber-400 border-amber-500/30 bg-amber-950/20',
    glowColor: 'amber',
    description: 'Hiçbir takımdan değildir. Oylamayla infaz edilirse tek başına kazanır.',
    nightOrder: null,
    hasNightAction: false,
    actionPrompt: null,
    actionType: null,
  },
  Survivor: {
    id: 'Survivor',
    name: 'Hayatta Kalan',
    team: 'neutral',
    color: 'text-amber-400 border-amber-500/30 bg-amber-950/20',
    glowColor: 'amber',
    description: 'Hiçbir takımdan değildir. Oyun bittiğinde hayattaysa kazananla birlikte o da kazanır.',
    nightOrder: null,
    hasNightAction: false,
    actionPrompt: null,
    actionType: null,
  },
  Bodyguard: {
    id: 'Bodyguard',
    name: 'Muhafız',
    team: 'good',
    color: 'text-sky-400 border-sky-500/30 bg-sky-950/20',
    glowColor: 'mystic',
    description: 'Her gece başka bir oyuncuyu korur. Kurtlar o oyuncuya saldırırsa onun yerine kendisi ölür.',
    nightOrder: 3,
    hasNightAction: true,
    actionPrompt: 'Bu gece kimin önüne geçmek istiyorsunuz?',
    actionType: 'bodyguard_guard',
    targetScope: 'alive_others',
  },
  Mayor: {
    id: 'Mayor',
    name: 'Muhtar',
    team: 'good',
    color: 'text-emerald-400 border-emerald-500/30 bg-emerald-950/20',
    glowColor: 'emerald',
    description: 'Gündüz kimliğini açıklayabilir. Açıkladıktan sonra oyu iki sayılır, ama kurtlar da kim olduğunu öğrenir.',
    nightOrder: null,
    hasNightAction: false,
    actionPrompt: null,
    actionType: null,
  },
  Medium: {
    id: 'Medium',
    name: 'Medyum',
    team: 'good',
    color: 'text-emerald-400 border-emerald-500/30 bg-emerald-950/20',
    glowColor: 'emerald',
    description: 'Ölülerin sohbette yazdıklarını okur, ama onlara cevap veremez.',
    nightOrder: null,
    hasNightAction: false,
    actionPrompt: null,
    actionType: null,
  },
  Cupid: {
    id: 'Cupid',
    name: 'Aşk Tanrısı',
    team: 'good',
    color: 'text-pink-400 border-pink-500/30 bg-pink-950/20',
    glowColor: 'pink',
    description: 'İlk gece iki kişiyi birbirine âşık eder. Biri ölürse öteki de ölür.',
    nightOrder: 0,
    hasNightAction: true,
    actionPrompt: 'Birbirine âşık olacak iki kişiyi seç',
    actionType: 'cupid_link',
  },
  SerialKiller: {
    id: 'SerialKiller',
    name: 'Seri Katil',
    team: 'neutral',
    color: 'text-amber-400 border-amber-500/30 bg-amber-950/20',
    glowColor: 'amber',
    description: 'Hiçbir takımdan değildir. Her gece birini öldürür. Son iki kişiden biri olursa tek başına kazanır.',
    nightOrder: 2,
    hasNightAction: true,
    actionPrompt: 'Bu gece kimi öldürmek istiyorsun?',
    actionType: 'serial_kill',
    targetScope: 'alive_others',
  }
};

// Default role deck presets. With normal bots in every seat, the village wins about
// 47%, 41%, 55% and 56% of the games with these decks, from small to large.
export const DEFAULT_PRESETS: RolePreset[] = [
  {
    id: 'quick_4',
    minPlayers: 4,
    deck: [
      { role: 'Werewolf', count: 1 },
      { role: 'Doctor', count: 1 },
      { role: 'Seer', count: 1 },
      { role: 'Villager', count: 1 }
    ]
  },
  {
    id: 'classic_6',
    minPlayers: 6,
    deck: [
      { role: 'Werewolf', count: 1 },
      { role: 'BlindMinion', count: 1 },
      { role: 'Doctor', count: 1 },
      { role: 'Seer', count: 1 },
      { role: 'Villager', count: 2 }
    ]
  },
  {
    id: 'mystery_8',
    minPlayers: 8,
    deck: [
      { role: 'Werewolf', count: 2 },
      { role: 'Doctor', count: 1 },
      { role: 'Seer', count: 1 },
      { role: 'Witch', count: 1 },
      { role: 'Hunter', count: 1 },
      { role: 'Villager', count: 2 }
    ]
  },
  {
    id: 'chaos_10',
    minPlayers: 10,
    deck: [
      { role: 'Werewolf', count: 2 },
      { role: 'Doctor', count: 1 },
      { role: 'Seer', count: 1 },
      { role: 'Witch', count: 1 },
      { role: 'Hunter', count: 1 },
      { role: 'KnowingMinion', count: 1 },
      { role: 'Villager', count: 3 }
    ]
  }
];
