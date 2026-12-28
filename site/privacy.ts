import { LanguageCode } from '@/types/game';

/**
 * What the game keeps about people. Change it together with what is stored: the tables in
 * supabase/schema.sql, their cleanup, src/utils/measure.ts, and the services that see the players' requests.
 */
interface PrivacyText {
  tabTitle: string;
  link: string;
  title: string;
  lede: string;
  scope: string;
  updated: string;
  rows: [string, string][];
  contact: string;
}

export const PRIVACY: Record<LanguageCode, PrivacyText> = {
  tr: {
    tabTitle: 'Gizlilik ve KVKK aydınlatma metni | Pocket Werewolf',
    link: 'Gizlilik',
    title: 'Gizlilik',
    lede: 'Hesap yok, reklam yok, reklam için izleme yok. Oyunun ne sakladığı, nerede ve ne kadar süre sakladığı burada yazıyor.',
    scope: 'Bu sayfa oyunun kendi sunucusunu ve bu siteyi anlatır, 6698 sayılı Kanun (KVKK) kapsamındaki aydınlatma metnidir. Başka birinin kurduğu sunucuda oynuyorsan verilerinden o kişi sorumludur.',
    updated: 'Son güncelleme: 28 Aralık 2026',
    rows: [
      ['Kim sorumlu?', 'Veri sorumlusu, oyunu yapan Ata Can Yaymacı.'],
      ['Oynarken ne saklanır?', 'Yazdığın ad, seçtiğin baş, rolün, hamlelerin, oyların, sohbet mesajların ve oyunun sonucu. Tarayıcın ayrıca rastgele bir kullanıcı numarası alır; oyun seni bununla tanır. Gerçek adını yazman gerekmez.'],
      ['Bunları kim görür?', 'Odadakiler adını ve kuralların izin verdiği kadarını görür. Oyun bitince bütün roller ve hamleler açılır. Sunucuyu yöneten kişi teknik olarak her şeyi, sohbeti de okuyabilir. Sohbete özel bilgi yazma.'],
      ['Yapay zekâ oyuncuları', 'Oyunun kendi botları kurallarla oynar ve dışarıya hiçbir şey göndermez. Biri masaya bir yapay zekâ oyuncusu (Claude veya API anahtarıyla bir model gibi) getirirse, kendi bilgisayarında çalışmıyorsa odadaki adlar, sohbet mesajları ve o koltuğun gördükleri o yapay zekânın şirketine gider. Oyun yapay zekâ için ödeme yapmaz ve kimsenin anahtarını saklamaz; yapay zekâyı getiren kişi önce masadakilere söylemekle yükümlüdür.'],
      ['Teknik bilgiler', 'Her internet sitesinde olduğu gibi, bağlandığın hizmetler IP adresini ve tarayıcı türünü görür: oyunun dosyaları için Cloudflare, odalar için Supabase, bu site için GitHub Pages. Supabase bunları kullanıcı numaranla birlikte de saklar.'],
      ['Ne sayılır?', 'Oyunun ne kadar oynandığını PostHog ile sayarız: sayfa açıldı, oda açıldı, oyun başladı, oyun bitti, oyun hata verdi. İlk dördüyle birlikte yalnız hangi bağlantıdan gelindiği, dil, kişi sayısı ve odadaki kaçıncı oyun olduğu gider. Sayfa her açılışta yeni bir rastgele numara kullanır ve bunu telefonuna kaydetmez. Oyunu yapanlar kendi tarayıcılarını işaretler; yalnız onlardan bir de bu işaret gider. Adın, odan, rolün ve yazdıkların gönderilmez. PostHog bağlanırken IP adresini görür, ama kayıtlarda tutmaz. Tarayıcında Do Not Track (izleme isteğini reddet) veya Global Privacy Control açıksa hiçbir şey sayılmaz.'],
      ['Oyun hata verirse', 'Hatanın metni, koddaki yeri, sürüm, oyunun aşaması ve tarayıcı türü kaydedilir. Kim olduğun, odan ve yazdıkların kaydedilmez. PostHog’a hatanın metni gitmez: yalnız türü, koddaki yeri, sürüm, oyunun aşaması, tarayıcı türü ve hangi bağlantıdan gelindiği gider. Bu da sayılan olaylardan biridir.'],
      ['Ne kadar süre?', 'Başlamamış odalar 6 saati, diğerleri 24 saati doldurunca silinmeye hazırdır ve en geç bir sonraki gece temizliğinde içindeki her şeyle silinir. Hata kayıtları son görüldükten 30 gün, kullanıcı numaran 90 gün kullanılmayınca silinir. Sayılan olaylar 1 yıl kalır. Hizmetlerin kendi teknik kayıtlarının süresini onlar belirler.'],
      ['Telefonunda ne durur?', 'Adın, dilin, ayarların, destelerin, notların, karnen ve son bilmecen tarayıcında saklanır. Reklam veya izleme çerezi yoktur. Tarayıcıdan bu sitelerin verilerini silersen hepsi gider. Karneni başka telefona taşırken bir kopyası kısa süre sunucuda durur; kodu 15 dakika geçerlidir.'],
      ['Nerede?', 'Veritabanı İrlanda’da, Supabase üzerinde. Sayılan olaylar Almanya’da, PostHog’da durur. Supabase, Cloudflare, GitHub ve PostHog ABD merkezli şirketlerdir. Yani verilerin Türkiye dışında işlenir.'],
      ['Neden?', 'Oyunu oynatmak, kötüye kullanımı önlemek, hataları düzeltmek ve oyunun ne kadar oynandığını görmek için. Veriler sen oynarken otomatik olarak toplanır. Hukuki sebep, istediğin hizmeti sunmak ve oyunu güvenli tutup geliştirmekteki meşru menfaattir (KVKK m. 5/2-c ve f). Veriler satılmaz ve reklam için kullanılmaz.'],
      ['Sohbette hukuka aykırı bir şey mi yazıldı?', 'Bu sayfanın altındaki adrese yaz: oda kodu, saat ve ne yazıldığı yeter. Hukuka aykırı içeriği sileriz. Odalar kısa sürede silindiği için ekran görüntüsü al ve aynı gün yaz.'],
      ['Hakların', 'KVKK’nın 11. maddesine göre hakkında ne saklandığını sorabilir, düzeltilmesini veya silinmesini isteyebilir, işlenmesine itiraz edebilirsin. Hesap olmadığı için oda kodunu, yazdığın adı ve saati de belirt. Cevaptan memnun kalmazsan Kişisel Verileri Koruma Kurulu’na şikâyet edebilirsin.']
    ],
    contact: 'İletişim adresi'
  },
  en: {
    tabTitle: 'Privacy | Pocket Werewolf',
    link: 'Privacy',
    title: 'Privacy',
    lede: 'No account, no ads, no tracking for ads. This page says what the game keeps, where, and for how long.',
    scope: 'It covers the game’s own server and this website. If you play on a server that someone else set up, that person is responsible for your data.',
    updated: 'Last changed: 28 December 2026',
    rows: [
      ['Who is responsible?', 'Ata Can Yaymacı, who makes the game.'],
      ['What is kept while you play?', 'The name you type, the head you choose, your role, your moves, your votes, your chat messages and the result of the game. Your browser also gets a random user number, by which the game knows you again. You do not have to type your real name.'],
      ['Who sees it?', 'The people in your room see your name and as much as the rules allow. After the game, all roles and moves are shown. Whoever runs the server can technically read everything, the chat too. Do not write anything private there.'],
      ['AI players', 'The built-in bots follow rules and send nothing anywhere. If someone brings an AI player (such as Claude or a model behind an API key), the names in the room, the chat messages and what that seat may see go to the company behind that AI, unless it runs on that person’s own computer. The game neither pays for AI players nor keeps anyone’s key; whoever brings an AI must tell the table first.'],
      ['Technical data', 'As with every website, the services you connect to see your IP address and the kind of browser: Cloudflare for the files of the game, Supabase for the rooms, GitHub Pages for this website. Supabase also keeps them with your user number.'],
      ['What is counted?', 'We count how much the game is played with PostHog: page opened, room created, game started, game finished, game failed. With the first four, only the kind of link you came from, the language, the number of people and which game of the room it is are sent. Each time the page opens it uses a new random number, which is not stored on your phone. The people who make the game mark their own browsers, and only from those is this mark sent too. Your name, room, role and what you write are not sent. PostHog sees your IP address when your browser connects, but does not keep it with the counts. If Do Not Track or Global Privacy Control is on in your browser, nothing is counted.'],
      ['When the game fails', 'It records the text of the error, its place in the code, the version, the phase of the game and the kind of browser. It does not record who you are, your room or what you wrote. PostHog does not get the text of the error, only its kind, its place in the code, the version, the phase of the game, the kind of browser and the kind of link you came from. That is one of the counted events.'],
      ['For how long?', 'Rooms that never started are due after 6 hours and all others after 24, and go with everything in them at the next nightly cleanup at the latest. Error records go 30 days after the error was last seen, and your user number after 90 days without use. Counted events stay for 1 year. The services decide how long they keep technical records of their own.'],
      ['What stays on your phone?', 'Your name, language, settings, decks, notes, record and last riddle are kept in your browser. There are no cookies for ads or tracking. If you clear the data of these sites in your browser, all of it is gone. When you take your record to another phone, a copy is on the server for a short time; its code works for 15 minutes.'],
      ['Where?', 'The database is in Ireland, at Supabase. Counted events are in Germany, at PostHog. Supabase, Cloudflare, GitHub and PostHog are companies based in the USA, so data may also be processed outside your country.'],
      ['Why?', 'To run the game, prevent abuse, fix errors and see how much it is played. The data is collected automatically while you play. The legal basis is providing the service you ask for, and the legitimate interest in keeping it safe and improving it (GDPR Art. 6(1)(b) and (f)). Nothing is sold or used for ads.'],
      ['Did someone write something illegal in the chat?', 'Write to the address at the bottom of this page with the room code, the time and what was written. We delete illegal content. Rooms are deleted soon, so take a screenshot and write on the same day.'],
      ['Your rights', 'You can ask what is kept about you, have it corrected or deleted, and object to its use. As there are no accounts, also give the room code, the name you typed and the time. You can complain to the data protection authority of your country.']
    ],
    contact: 'Contact address'
  },
  de: {
    tabTitle: 'Datenschutz | Pocket Werewolf',
    link: 'Datenschutz',
    title: 'Datenschutz',
    lede: 'Kein Konto, keine Werbung, kein Tracking für Werbung. Hier steht, was das Spiel speichert, wo und wie lange.',
    scope: 'Diese Seite gilt für den eigenen Server des Spiels und für diese Website. Wenn du auf dem Server einer anderen Person spielst, ist sie für deine Daten verantwortlich.',
    updated: 'Letzte Änderung: 28. Dezember 2026',
    rows: [
      ['Wer ist verantwortlich?', 'Ata Can Yaymacı, von dem das Spiel stammt.'],
      ['Was wird beim Spielen gespeichert?', 'Der Name, den du eingibst, der gewählte Kopf, deine Rolle, deine Züge, deine Stimmen, deine Nachrichten im Chat und das Ergebnis. Dein Browser bekommt außerdem eine zufällige Nutzernummer, an der dich das Spiel wiedererkennt. Du musst nicht deinen echten Namen eingeben.'],
      ['Wer sieht das?', 'Die Leute in deinem Raum sehen deinen Namen und so viel, wie die Regeln erlauben. Nach dem Spiel werden alle Rollen und Züge gezeigt. Wer den Server betreibt, kann technisch alles lesen, auch den Chat. Schreib dort nichts Privates.'],
      ['KI-Spieler', 'Die eingebauten Bots folgen Regeln und senden nichts nach außen. Bringt jemand eine KI an den Tisch (etwa Claude oder ein Modell über einen API-Schlüssel), gehen die Namen im Raum, der Chat und das, was dieser Platz sehen darf, an den Anbieter dieser KI, sofern sie nicht auf dem eigenen Computer läuft. Das Spiel bezahlt keine KI und speichert keine Schlüssel; wer eine KI mitbringt, muss es den anderen vorher sagen.'],
      ['Technische Daten', 'Wie bei jeder Website sehen die Dienste, mit denen du dich verbindest, deine IP-Adresse und die Art des Browsers: Cloudflare für die Dateien des Spiels, Supabase für die Räume, GitHub Pages für diese Website. Supabase speichert sie auch zusammen mit deiner Nutzernummer.'],
      ['Was wird gezählt?', 'Wie viel gespielt wird, zählen wir mit PostHog: Seite geöffnet, Raum erstellt, Spiel begonnen, Spiel beendet, Fehler im Spiel. Zu den ersten vier kommen nur die Art des Links, über den du kamst, die Sprache, die Zahl der Personen und das wievielte Spiel im Raum es ist. Bei jedem Öffnen nutzt die Seite eine neue zufällige Nummer, die nicht auf deinem Handy gespeichert wird. Wer das Spiel macht, markiert die eigenen Browser, und nur von diesen wird auch die Markierung gesendet. Dein Name, dein Raum, deine Rolle und was du schreibst, werden nicht gesendet. PostHog sieht beim Verbinden deine IP-Adresse, bewahrt sie aber nicht bei den Zahlen auf. Ist in deinem Browser Do Not Track oder Global Privacy Control an, wird nichts gezählt.'],
      ['Wenn das Spiel einen Fehler hat', 'Gespeichert werden der Text des Fehlers, die Stelle im Code, die Version, die Phase des Spiels und die Art des Browsers. Wer du bist, dein Raum und was du geschrieben hast, wird nicht gespeichert. PostHog bekommt den Text des Fehlers nicht, nur seine Art, die Stelle im Code, die Version, die Phase des Spiels, die Art des Browsers und die Art des Links, über den du kamst. Das ist eines der gezählten Ereignisse.'],
      ['Wie lange?', 'Räume ohne begonnenes Spiel sind nach 6 Stunden fällig, alle anderen nach 24. Spätestens beim nächsten nächtlichen Aufräumen werden sie mit allem darin gelöscht. Fehlerberichte werden 30 Tage nach dem letzten Auftreten gelöscht, deine Nutzernummer nach 90 Tagen ohne Nutzung. Gezählte Ereignisse bleiben 1 Jahr. Wie lange die Dienste eigene technische Protokolle behalten, legen sie selbst fest.'],
      ['Was bleibt auf deinem Handy?', 'Name, Sprache, Einstellungen, Decks, Notizen, deine Bilanz und dein letztes Rätsel liegen in deinem Browser. Es gibt keine Cookies für Werbung oder Tracking. Wenn du die Daten dieser Websites im Browser löschst, ist alles weg. Nimmst du deine Bilanz auf ein anderes Handy mit, liegt kurz eine Kopie auf dem Server; ihr Code gilt 15 Minuten.'],
      ['Wo?', 'Die Datenbank steht in Irland, bei Supabase. Gezählte Ereignisse liegen in Deutschland, bei PostHog. Supabase, Cloudflare, GitHub und PostHog sind Unternehmen mit Sitz in den USA. Daten können also auch außerhalb der EU verarbeitet werden.'],
      ['Warum?', 'Um das Spiel zu betreiben, Missbrauch zu verhindern, Fehler zu beheben und zu sehen, wie viel gespielt wird. Die Daten werden beim Spielen automatisch erhoben. Rechtsgrundlage sind die Bereitstellung des gewünschten Dienstes und das berechtigte Interesse an seiner Sicherheit und Verbesserung (Art. 6 Abs. 1 lit. b und f DSGVO). Nichts wird verkauft oder für Werbung genutzt.'],
      ['Hat jemand im Chat etwas Rechtswidriges geschrieben?', 'Schreib an die Adresse unten auf dieser Seite: Raumcode, Uhrzeit und was geschrieben wurde. Rechtswidrige Inhalte löschen wir. Räume werden bald gelöscht, mach also einen Screenshot und schreib noch am selben Tag.'],
      ['Deine Rechte', 'Du kannst fragen, was über dich gespeichert ist, es berichtigen oder löschen lassen und der Nutzung widersprechen. Da es keine Konten gibt, nenne auch den Raumcode, den eingegebenen Namen und die Uhrzeit. Du kannst dich bei der Datenschutzbehörde deines Landes beschweren.']
    ],
    contact: 'Kontaktadresse'
  },
  fr: {
    tabTitle: 'Confidentialité | Pocket Werewolf',
    link: 'Confidentialité',
    title: 'Vie privée',
    lede: 'Pas de compte, pas de publicité, pas de suivi publicitaire. Cette page dit ce que le jeu conserve, où et combien de temps.',
    scope: 'Elle concerne le serveur du jeu et ce site. Si vous jouez sur le serveur d’une autre personne, c’est elle qui est responsable de vos données.',
    updated: 'Dernière modification : 28 décembre 2026',
    rows: [
      ['Qui est responsable ?', 'Ata Can Yaymacı, qui crée le jeu.'],
      ['Que conserve le jeu pendant la partie ?', 'Le nom que vous écrivez, la tête choisie, votre rôle, vos actions, vos votes, vos messages et le résultat. Votre navigateur reçoit aussi un numéro d’utilisateur aléatoire, qui permet au jeu de vous reconnaître. Vous n’avez pas à donner votre vrai nom.'],
      ['Qui le voit ?', 'Les personnes de votre salon voient votre nom et ce que les règles permettent. Après la partie, tous les rôles et toutes les actions sont montrés. La personne qui gère le serveur peut techniquement tout lire, y compris les messages. N’y écrivez rien de privé.'],
      ['Joueurs IA', 'Les bots intégrés suivent des règles et n’envoient rien à l’extérieur. Si quelqu’un amène un joueur IA (comme Claude ou un modèle via une clé API), les noms du salon, les messages du chat et ce que ce siège peut voir partent chez l’entreprise derrière cette IA, sauf si elle tourne sur son propre ordinateur. Le jeu ne paie pas pour les IA et ne garde aucune clé ; la personne qui amène une IA doit d’abord prévenir la table.'],
      ['Données techniques', 'Comme pour tout site, les services auxquels vous vous connectez voient votre adresse IP et le type de navigateur : Cloudflare pour les fichiers du jeu, Supabase pour les salons, GitHub Pages pour ce site. Supabase les conserve aussi avec votre numéro d’utilisateur.'],
      ['Que compte-t-on ?', 'Nous comptons avec PostHog combien le jeu est joué : page ouverte, salon créé, partie commencée, partie terminée, erreur du jeu. Aux quatre premiers s’ajoutent seulement le type de lien par lequel vous êtes venu, la langue, le nombre de personnes et le rang de la partie dans le salon. À chaque ouverture, la page utilise un nouveau numéro aléatoire, qui n’est pas enregistré sur votre téléphone. Les personnes qui font le jeu marquent leurs propres navigateurs, et cette marque n’est envoyée que depuis ceux-ci. Votre nom, votre salon, votre rôle et ce que vous écrivez ne sont pas envoyés. PostHog voit votre adresse IP à la connexion, mais ne la garde pas avec ces chiffres. Si Do Not Track ou Global Privacy Control est activé dans votre navigateur, rien n’est compté.'],
      ['Si le jeu a une erreur', 'Il enregistre le texte de l’erreur, sa place dans le code, la version, la phase de la partie et le type de navigateur. Il n’enregistre ni qui vous êtes, ni votre salon, ni ce que vous avez écrit. PostHog ne reçoit pas le texte de l’erreur, seulement son type, sa place dans le code, la version, la phase de la partie, le type de navigateur et le type de lien par lequel vous êtes venu. C’est l’un des événements comptés.'],
      ['Combien de temps ?', 'Les salons sans partie commencée arrivent à échéance après 6 heures, les autres après 24. Ils sont supprimés avec tout leur contenu au plus tard lors du nettoyage de la nuit suivante. Les erreurs sont supprimées 30 jours après leur dernière apparition, et votre numéro d’utilisateur après 90 jours sans utilisation. Les événements comptés restent 1 an. Les services fixent eux-mêmes la durée de leurs propres journaux techniques.'],
      ['Que garde votre téléphone ?', 'Votre nom, la langue, les réglages, vos paquets, vos notes, votre bilan et votre dernière énigme sont dans votre navigateur. Il n’y a pas de cookies de publicité ou de suivi. Si vous effacez les données de ces sites dans le navigateur, tout disparaît. Quand vous emportez votre bilan sur un autre téléphone, une copie reste peu de temps sur le serveur ; son code est valable 15 minutes.'],
      ['Où ?', 'La base de données est en Irlande, chez Supabase. Les événements comptés sont en Allemagne, chez PostHog. Supabase, Cloudflare, GitHub et PostHog sont des entreprises basées aux États-Unis. Des données peuvent donc aussi être traitées hors de l’UE.'],
      ['Pourquoi ?', 'Pour faire fonctionner le jeu, empêcher les abus, corriger les erreurs et voir combien il est joué. Les données sont recueillies automatiquement pendant que vous jouez. La base légale est la fourniture du service demandé et l’intérêt légitime à le garder sûr et à l’améliorer (art. 6, par. 1, points b et f du RGPD). Rien n’est vendu ni utilisé pour la publicité.'],
      ['Quelqu’un a écrit quelque chose d’illégal dans les messages ?', 'Écrivez à l’adresse en bas de cette page avec le code du salon, l’heure et ce qui a été écrit. Nous supprimons les contenus illégaux. Les salons sont vite supprimés : faites une capture d’écran et écrivez le jour même.'],
      ['Vos droits', 'Vous pouvez demander ce qui est conservé sur vous, le faire corriger ou supprimer, et vous opposer à son utilisation. Comme il n’y a pas de compte, indiquez aussi le code du salon, le nom écrit et l’heure. Vous pouvez saisir l’autorité de protection des données de votre pays.']
    ],
    contact: 'Adresse de contact'
  }
};
