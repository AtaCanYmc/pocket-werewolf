import { LanguageCode } from '@/types/game';

export interface SiteText {
  languageName: string;
  /** Title of the browser tab and of search results */
  title: string;
  description: string;
  lede: string;
  play: string;
  terms: string;
  names: [string, string, string, string, string];
  night: { title: string; text: string; awake: string; hunt: string; asleep: string; sleep: string; same: string };
  dawn: { title: string; text: string; dead: string };
  day: { title: string; text: string; votes: string; ending: string };
  roles: { title: string; text: string; good: string; evil: string; neutral: string };
  table: { title: string; rows: [string, string][]; ai: string };
  end: { title: string; text: string };
  cards: { tabTitle: string; link: string; title: string; lede: string; print: string; notes: string[]; plaques: string; plaquesLink: string; phones: string };
  footer: { source: string; roles: string; devkit: string };
}

export const TEXTS: Record<LanguageCode, SiteText> = {
  tr: {
    languageName: 'Türkçe',
    title: 'Pocket Werewolf: arkadaşlarınla Kurtadam (Vampir Köylü) oyna',
    description: 'Kurtadam oyununu herkes kendi telefonundan oynar. Rolleri oyun dağıtır, geceyi oyun yönetir, kimse hakem olmaz. Ücretsiz, hesap gerekmez.',
    lede: 'Herkes kendi telefonundan oynar. Rolleri oyun dağıtır, geceyi oyun yönetir. Hakem yok, kimse dışarıda kalmaz.',
    play: 'Oyna',
    terms: 'Ücretsiz. Kurulum, hesap ve indirme yok: aç ve oyna.',
    names: ['Ada', 'Bora', 'Cem', 'Deniz', 'Ece'],
    night: {
      title: 'Gece çöker',
      text: 'Kurtlar bir kurban seçer. Gözcü birinin içini görür, Doktor birini korur. Köylülerse uyur ve toplama yapar: böylece masadaki bütün telefonlar aynı görünür, herkesin parmağı oynar, kimse yanındakinin rolünü anlayamaz.',
      awake: 'Kurtadamın telefonu', hunt: 'Kimi avlıyorsun?', asleep: 'Köylünün telefonu', sleep: '6 + 7 kaç eder?',
      same: 'Biri av peşinde, öbürü uyuyor. Uzaktan bakınca fark yok.'
    },
    dawn: {
      title: 'Biri uyanmaz',
      text: 'Şafakta oyun kimin öldüğünü söyler. İstersen bir telefon bunu bütün odaya sesli okur.',
      dead: 'Bora gece öldürüldü.'
    },
    day: {
      title: 'Kim yalan söylüyor?',
      text: 'Konuşun, suçlayın, kendinizi savunun. Sonra köy oy verir ve en çok oyu alan asılır.',
      votes: 'Oy: {count}',
      ending: 'Köy bütün tehlikeleri bulursa kazanır. Kurtlar köyün kalanına sayıca yetişirse köy onların olur.'
    },
    roles: {
      title: 'Yirmi bir rol', text: 'Desteyi kendin kur, hazır akşamlardan birini aç veya bırak oyun dengeli bir deste dağıtsın.',
      good: 'Köy', evil: 'Sürü', neutral: 'Kendi başına'
    },
    table: {
      title: 'Masan nasılsa öyle',
      rows: [
        ['Kişi eksik', 'Boş yerlere botlar oturur. Tek başına bile oynayabilirsin.'],
        ['Birinin telefonu yok', 'Bir telefonu sırayla kullanın. Arada çıkan sayfa rolleri saklar.'],
        ['Aynı odada değilsiniz', 'Bağlantıyı gönder, görüntülü konuşurken oynayın. Oyunun içinde de sohbet var.'],
        ['Evde televizyon var', 'Odayı TV’de aç: katılmak için QR kod, sonra süre, yaşayanlar ve oylar.'],
        ['Biri yarıda gitti', 'Yerine bir bot geçer, oyun bozulmaz.'],
        ['Vakit az', 'Tek Gece: bir gece, bir oylama, 5-10 dakika.'],
        ['Hiç oynamadın', 'Botlarla alıştırma oyunu her adımı anlatır.'],
        ['Yapay zekâ da oynasın', 'Oyunu bilgisayarında aç, Claude gibi bir modeli masaya oturt. Konuşur, oy verir, gizli rolleri göremez. Adları ve sohbeti o modelin şirketi görür.']
      ],
      ai: 'Yapay zekâyı masaya oturt (geliştiriciler için, İngilizce)'
    },
    end: { title: 'Köy toplanıyor', text: 'Odayı kur, kodu arkadaşlarına söyle. Üç kişiyle başlar.' },
    cards: {
      tabTitle: 'Yazdırılabilir Kurtadam (Vampir Köylü) kartları, ücretsiz',
      link: 'Kartları yazdır',
      title: 'Kartları yazdır',
      lede: 'Telefonsuz bir akşam için 27 rol kartı. Yazdır, kes, dağıt.',
      print: 'Yazdır',
      notes: [
        'Üç sayfa kart ve bir sayfa arka yüz çıkar. A4 ve Letter kâğıda sığar. Yazdırırken ölçeği %100 bırak, kalın kâğıt kullan.',
        'Arka yüz istersen son sayfayı kartların arkasına bas. Yoksa ışığa tutunca rol görünebilir.',
        '21 rolün hepsinden bir kart var, Kurtadam’dan üç, Köylü’den beş. Oyuncu sayısı kadar kart seç.',
        'Telefonsuz oyunda bir kişi oynamaz, geceyi yönetir. Medyum’un kartını ayır: ölülerin sohbeti yalnız oyunda var.'
      ],
      plaques: '3D yazıcın mı var? 21 rolün Türkçe ve İngilizce adlı plakaları da var.',
      plaquesLink: 'Plakaları Printables’tan indir',
      phones: 'Geceyi oyun yönetsin, sen de oyna. Odayı kur, kodu arkadaşlarına söyle.'
    },
    footer: { source: 'Açık kaynak, GPL-3.0', roles: 'Rollerin bütün kuralları', devkit: 'CLI, SDK ve MCP (npm)' }
  },
  en: {
    languageName: 'English',
    title: 'Pocket Werewolf: play Werewolf (Mafia) with friends',
    description: 'Play Werewolf (Mafia) with friends on your phones. The game deals the roles and runs the night, so nobody has to moderate. Free, no account needed.',
    lede: 'Everyone plays on their own phone. The game deals the roles and runs the night. No moderator, so nobody sits out.',
    play: 'Play',
    terms: 'Free. No setup, no account, no download: open it and play.',
    names: ['Ada', 'Bruno', 'Cleo', 'Dara', 'Gus'],
    night: {
      title: 'Night falls',
      text: 'The wolves choose a victim. The Seer looks into someone, the Doctor protects someone. The villagers sleep, and do sums: that way every phone at the table looks alike, every finger is busy, and nobody can tell what their neighbor is.',
      awake: 'A werewolf’s phone', hunt: 'Whom do you hunt?', asleep: 'A villager’s phone', sleep: 'How much is 6 + 7?',
      same: 'One is hunting, the other is asleep. From across the table they look the same.'
    },
    dawn: {
      title: 'Someone does not wake',
      text: 'At dawn the game says who died. If you like, one phone reads it out to the whole room.',
      dead: 'Bruno was killed during the night.'
    },
    day: {
      title: 'Who is lying?',
      text: 'Talk, accuse, defend yourselves. Then the village votes, and whoever gets the most votes hangs.',
      votes: 'Votes: {count}',
      ending: 'The village wins when it has found every threat. Once the wolves match the rest of the village in number, the village is theirs.'
    },
    roles: {
      title: 'Twenty-one roles', text: 'Build your own deck, open one of the ready-made evenings, or let the game deal a balanced one.',
      good: 'The village', evil: 'The pack', neutral: 'On their own'
    },
    table: {
      title: 'However your table looks',
      rows: [
        ['Too few people', 'Bots take the empty seats. You can even play alone.'],
        ['Someone has no phone', 'Share one and pass it around. A page in between keeps the roles hidden.'],
        ['You are not in one room', 'Send the link and play during a video call. The game has a chat too.'],
        ['There is a TV', 'Open the room on it: a QR code to join, then the clock, the living and the votes.'],
        ['Someone had to leave', 'A bot takes their seat, and the game goes on.'],
        ['Little time', 'One Night: one night, one vote, 5 to 10 minutes.'],
        ['You have never played', 'A practice game with bots explains every step.'],
        ['An AI should play too', 'Run the game on your computer and seat a model such as Claude. It talks and votes, and never sees hidden roles. The company behind it sees the names and the chat.']
      ],
      ai: 'Seat an AI at the table (for developers)'
    },
    end: { title: 'The village gathers', text: 'Open a room and tell your friends the code. Three players are enough.' },
    cards: {
      tabTitle: 'Werewolf (Mafia) cards to print, free',
      link: 'Cards to print',
      title: 'Cards to print',
      lede: '27 role cards for an evening without phones. Print, cut, deal.',
      print: 'Print',
      notes: [
        'You get three pages of cards and one of backs. They fit on A4 and Letter. Keep the scale at 100% and use thick paper.',
        'For backs, print the last page on the other side of the cards. Otherwise a role may show through against the light.',
        'There is one card for each of the 21 roles, three in all for the Werewolf and five for the Villager. Pick as many as you have players.',
        'Without phones, one person does not play and runs the night. Leave out the Medium: the chat of the dead exists only in the game.'
      ],
      plaques: 'Do you have a 3D printer? The 21 roles also come as plaques, with names in English or Turkish.',
      plaquesLink: 'Get the plaques on Printables',
      phones: 'Let the game run the night, and play along yourself. Open a room and tell your friends the code.'
    },
    footer: { source: 'Open source, GPL-3.0', roles: 'Every rule of every role', devkit: 'CLI, SDK & MCP (npm)' }
  },
  de: {
    languageName: 'Deutsch',
    title: 'Pocket Werewolf: Werwolf mit Freunden spielen',
    description: 'Werwolf mit Freunden auf euren Handys. Das Spiel verteilt die Rollen und leitet die Nacht, niemand muss moderieren. Kostenlos und ohne Konto.',
    lede: 'Alle spielen auf dem eigenen Handy. Das Spiel verteilt die Rollen und leitet die Nacht. Ohne Spielleitung, also sitzt niemand draußen.',
    play: 'Spielen',
    terms: 'Kostenlos. Keine Einrichtung, kein Konto, kein Download: öffnen und spielen.',
    names: ['Ada', 'Bruno', 'Cleo', 'Dara', 'Gus'],
    night: {
      title: 'Die Nacht bricht an',
      text: 'Die Wölfe wählen ein Opfer. Die Seherin durchschaut jemanden, der Doktor beschützt jemanden. Das übrige Dorf schläft und rechnet: So sehen alle Handys am Tisch gleich aus, alle Finger sind beschäftigt, und niemand erkennt die Rolle nebenan.',
      awake: 'Handy eines Werwolfs', hunt: 'Wen jagst du?', asleep: 'Handy aus dem Dorf', sleep: 'Wie viel ist 6 + 7?',
      same: 'Hier wird gejagt, dort geschlafen. Vom Tisch aus sieht beides gleich aus.'
    },
    dawn: {
      title: 'Jemand wacht nicht auf',
      text: 'Im Morgengrauen sagt das Spiel, wer gestorben ist. Auf Wunsch liest ein Handy es dem ganzen Raum vor.',
      dead: 'Bruno wurde in der Nacht getötet.'
    },
    day: {
      title: 'Wer lügt?',
      text: 'Redet, beschuldigt, verteidigt euch. Dann stimmt das Dorf ab, und wer die meisten Stimmen hat, hängt.',
      votes: 'Stimmen: {count}',
      ending: 'Das Dorf gewinnt, wenn es jede Bedrohung gefunden hat. Sind die Wölfe so viele wie der Rest, gehört das Dorf ihnen.'
    },
    roles: {
      title: 'Einundzwanzig Rollen', text: 'Stell dein eigenes Deck zusammen, öffne einen fertigen Abend oder lass das Spiel ein ausgewogenes Deck austeilen.',
      good: 'Das Dorf', evil: 'Das Rudel', neutral: 'Auf eigene Faust'
    },
    table: {
      title: 'So, wie ihr gerade seid',
      rows: [
        ['Zu wenige Leute', 'Bots nehmen die leeren Plätze. Du kannst sogar allein spielen.'],
        ['Jemand hat kein Handy', 'Teilt euch eins und reicht es weiter. Eine Seite dazwischen verdeckt die Rollen.'],
        ['Ihr seid nicht im selben Raum', 'Schick den Link und spielt beim Videoanruf. Einen Chat gibt es auch.'],
        ['Es gibt einen Fernseher', 'Öffnet den Raum darauf: QR-Code zum Mitspielen, dann Zeit, Lebende und Stimmen.'],
        ['Jemand musste weg', 'Ein Bot übernimmt den Platz, das Spiel geht weiter.'],
        ['Wenig Zeit', 'Eine Nacht: eine Nacht, eine Abstimmung, 5 bis 10 Minuten.'],
        ['Noch nie gespielt', 'Ein Übungsspiel mit Bots erklärt jeden Schritt.'],
        ['Eine KI soll mitspielen', 'Starte das Spiel auf deinem Computer und setz ein Modell wie Claude an den Tisch. Es redet, stimmt ab und sieht keine geheimen Rollen. Die Firma dahinter sieht die Namen und den Chat.']
      ],
      ai: 'Eine KI an den Tisch setzen (für Entwickler, auf Englisch)'
    },
    end: { title: 'Das Dorf versammelt sich', text: 'Öffne einen Raum und sag den anderen den Code. Zu dritt geht es los.' },
    cards: {
      tabTitle: 'Werwolf-Karten zum Ausdrucken, kostenlos',
      link: 'Karten zum Ausdrucken',
      title: 'Karten zum Ausdrucken',
      lede: '27 Rollenkarten für einen Abend ohne Handys. Drucken, ausschneiden, austeilen.',
      print: 'Drucken',
      notes: [
        'Du bekommst drei Seiten Karten und eine mit Rückseiten. Sie passen auf A4 und Letter. Lass die Skalierung bei 100 % und nimm dickes Papier.',
        'Für Rückseiten druckst du die letzte Seite auf die andere Seite der Karten. Sonst scheint die Rolle im Licht vielleicht durch.',
        'Jede der 21 Rollen hat eine Karte, der Werwolf insgesamt drei, das einfache Dorf fünf. Nimm so viele, wie ihr Leute seid.',
        'Ohne Handys spielt eine Person nicht mit und leitet die Nacht. Lass das Medium weg: Den Chat der Toten gibt es nur im Spiel.'
      ],
      plaques: 'Du hast einen 3D-Drucker? Die 21 Rollen gibt es auch als Plättchen, mit englischen oder türkischen Namen.',
      plaquesLink: 'Plättchen auf Printables holen',
      phones: 'Lass das Spiel die Nacht leiten und spiel selbst mit. Öffne einen Raum und sag den anderen den Code.'
    },
    footer: { source: 'Open Source, GPL-3.0', roles: 'Alle Regeln aller Rollen', devkit: 'CLI, SDK & MCP (npm)' }
  },
  fr: {
    languageName: 'Français',
    title: 'Pocket Werewolf : jouez au Loup-Garou entre amis',
    description: 'Jouez au Loup-Garou entre amis sur vos téléphones. Le jeu distribue les rôles et mène la nuit : plus besoin de meneur. Gratuit, sans compte.',
    lede: 'Chacun joue sur son téléphone. Le jeu distribue les rôles et mène la nuit. Pas de meneur, donc personne ne reste à l’écart.',
    play: 'Jouer',
    terms: 'Gratuit. Rien à installer, pas de compte : ouvrez et jouez.',
    names: ['Ada', 'Bruno', 'Cléo', 'Dara', 'Gus'],
    night: {
      title: 'La nuit tombe',
      text: 'Les loups choisissent une victime. La Voyante perce quelqu’un à jour, le Docteur protège quelqu’un. Les villageois dorment et font des additions : ainsi, tous les téléphones se ressemblent, tous les doigts bougent, et personne ne devine le rôle de son voisin.',
      awake: 'Le téléphone d’un loup', hunt: 'Qui chassez-vous ?', asleep: 'Le téléphone d’un villageois', sleep: 'Combien font 6 + 7 ?',
      same: 'L’un chasse, l’autre dort. Vus de l’autre côté de la table, ils sont pareils.'
    },
    dawn: {
      title: 'Quelqu’un ne se réveille pas',
      text: 'À l’aube, le jeu annonce qui est mort. Si vous voulez, un téléphone le lit à toute la pièce.',
      dead: 'Bruno a été tué pendant la nuit.'
    },
    day: {
      title: 'Qui ment ?',
      text: 'Parlez, accusez, défendez-vous. Puis le village vote, et qui reçoit le plus de voix est pendu.',
      votes: 'Voix : {count}',
      ending: 'Le village gagne quand il a trouvé toutes les menaces. Dès que les loups sont aussi nombreux que les autres, le village est à eux.'
    },
    roles: {
      title: 'Vingt et un rôles', text: 'Composez votre paquet, ouvrez une soirée toute prête ou laissez le jeu distribuer un paquet équilibré.',
      good: 'Le village', evil: 'La meute', neutral: 'En solitaire'
    },
    table: {
      title: 'À votre table, comme elle est',
      rows: [
        ['Il manque du monde', 'Des bots prennent les places vides. On peut même jouer seul.'],
        ['Quelqu’un n’a pas de téléphone', 'Partagez-en un et faites-le passer. Une page intermédiaire cache les rôles.'],
        ['Vous n’êtes pas dans la même pièce', 'Envoyez le lien et jouez pendant un appel vidéo. Le jeu a aussi un chat.'],
        ['Il y a une télé', 'Ouvrez-y la salle : un QR code pour entrer, puis le temps, les vivants et les votes.'],
        ['Quelqu’un a dû partir', 'Un bot prend sa place et la partie continue.'],
        ['Peu de temps', 'Une nuit : une nuit, un vote, 5 à 10 minutes.'],
        ['Vous n’avez jamais joué', 'Une partie d’entraînement avec des bots explique chaque étape.'],
        ['Une IA veut jouer aussi', 'Lancez le jeu sur votre ordinateur et installez un modèle comme Claude à la table. Il parle, vote et ne voit aucun rôle caché. L’entreprise qui le fournit voit les noms et le chat.']
      ],
      ai: 'Installer une IA à la table (pour développeurs, en anglais)'
    },
    end: { title: 'Le village se rassemble', text: 'Ouvrez une salle et donnez le code à vos amis. On commence à trois.' },
    cards: {
      tabTitle: 'Cartes Loup-Garou à imprimer, gratuites',
      link: 'Cartes à imprimer',
      title: 'Cartes à imprimer',
      lede: '27 cartes de rôle pour une soirée sans téléphone. Imprimez, découpez, distribuez.',
      print: 'Imprimer',
      notes: [
        'Vous obtenez trois pages de cartes et une page de dos. Elles tiennent sur du papier A4 ou Letter. Gardez l’échelle à 100 % et choisissez un papier épais.',
        'Pour les dos, imprimez la dernière page au verso des cartes. Sinon, un rôle pourrait se voir à la lumière.',
        'Chacun des 21 rôles a une carte, le Loup-Garou en a trois en tout et le Villageois cinq. Prenez autant de cartes que de personnes.',
        'Sans téléphone, une personne ne joue pas et dirige la nuit. Laissez le Médium de côté : la discussion des morts n’existe que dans le jeu.'
      ],
      plaques: 'Vous avez une imprimante 3D ? Les 21 rôles existent aussi en plaquettes, avec des noms en anglais ou en turc.',
      plaquesLink: 'Obtenir les plaquettes sur Printables',
      phones: 'Laissez le jeu diriger la nuit et jouez aussi. Ouvrez une salle et donnez le code aux autres.'
    },
    footer: { source: 'Open source, GPL-3.0', roles: 'Toutes les règles des rôles', devkit: 'CLI, SDK et MCP (npm)' }
  }
};
