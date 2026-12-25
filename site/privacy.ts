import { LanguageCode } from '@/types/game';

/**
 * What the game keeps about people. Change it together with what is stored: the tables in
 * supabase/schema.sql, their cleanup, and the services that see the players' requests.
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
    updated: 'Son güncelleme: 25 Aralık 2026',
    rows: [
      ['Kim sorumlu?', 'Veri sorumlusu, oyunu yapan Ata Can Yaymacı.'],
      ['Oynarken ne saklanır?', 'Yazdığın ad, seçtiğin baş, rolün, hamlelerin, oyların, sohbet mesajların ve oyunun sonucu. Tarayıcın ayrıca rastgele bir kullanıcı numarası alır; oyun seni bununla tanır. Gerçek adını yazman gerekmez.'],
      ['Bunları kim görür?', 'Odadakiler adını ve kuralların izin verdiği kadarını görür. Oyun bitince bütün roller ve hamleler açılır. Sunucuyu yöneten kişi teknik olarak her şeyi, sohbeti de okuyabilir. Sohbete özel bilgi yazma.'],
      ['Teknik bilgiler', 'Her internet sitesinde olduğu gibi, bağlandığın hizmetler IP adresini ve tarayıcı türünü görür: oyunun dosyaları için Cloudflare, odalar için Supabase, bu site için GitHub Pages. Supabase bunları kullanıcı numaranla birlikte de saklar.'],
      ['Oyun hata verirse', 'Hatanın metni, koddaki yeri, sürüm, oyunun aşaması ve tarayıcı türü kaydedilir. Kim olduğun, odan ve yazdıkların kaydedilmez.'],
      ['Ne kadar süre?', 'Başlamamış odalar 6 saati, diğerleri 24 saati doldurunca silinmeye hazırdır ve en geç bir sonraki gece temizliğinde içindeki her şeyle silinir. Hata kayıtları son görüldükten 30 gün, kullanıcı numaran 90 gün kullanılmayınca silinir. Hizmetlerin kendi teknik kayıtlarının süresini onlar belirler.'],
      ['Telefonunda ne durur?', 'Adın, dilin, ayarların, destelerin, notların ve karnen tarayıcında saklanır. Reklam veya izleme çerezi yoktur. Tarayıcıdan bu sitelerin verilerini silersen hepsi gider. Karneni başka telefona taşırken bir kopyası kısa süre sunucuda durur; kodu 15 dakika geçerlidir.'],
      ['Nerede?', 'Veritabanı İrlanda’da, Supabase üzerinde. Supabase, Cloudflare ve GitHub ABD merkezli şirketlerdir. Yani verilerin Türkiye dışında işlenir.'],
      ['Neden?', 'Oyunu oynatmak, kötüye kullanımı önlemek ve hataları düzeltmek için. Veriler sen oynarken otomatik olarak toplanır. Hukuki sebep, istediğin hizmeti sunmak ve oyunu güvenli tutmaktaki meşru menfaattir (KVKK m. 5/2-c ve f). Veriler satılmaz ve reklam için kullanılmaz.'],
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
    updated: 'Last changed: 25 December 2026',
    rows: [
      ['Who is responsible?', 'Ata Can Yaymacı, who makes the game.'],
      ['What is kept while you play?', 'The name you type, the head you choose, your role, your moves, your votes, your chat messages and the result of the game. Your browser also gets a random user number, by which the game knows you again. You do not have to type your real name.'],
      ['Who sees it?', 'The people in your room see your name and as much as the rules allow. After the game, all roles and moves are shown. Whoever runs the server can technically read everything, the chat too. Do not write anything private there.'],
      ['Technical data', 'As with every website, the services you connect to see your IP address and the kind of browser: Cloudflare for the files of the game, Supabase for the rooms, GitHub Pages for this website. Supabase also keeps them with your user number.'],
      ['When the game fails', 'It records the text of the error, its place in the code, the version, the phase of the game and the kind of browser. It does not record who you are, your room or what you wrote.'],
      ['For how long?', 'Rooms that never started are due after 6 hours and all others after 24, and go with everything in them at the next nightly cleanup at the latest. Error records go 30 days after the error was last seen, and your user number after 90 days without use. The services decide how long they keep technical records of their own.'],
      ['What stays on your phone?', 'Your name, language, settings, decks, notes and record are kept in your browser. There are no cookies for ads or tracking. If you clear the data of these sites in your browser, all of it is gone. When you take your record to another phone, a copy is on the server for a short time; its code works for 15 minutes.'],
      ['Where?', 'The database is in Ireland, at Supabase. Supabase, Cloudflare and GitHub are companies based in the USA, so data may also be processed outside your country.'],
      ['Why?', 'To run the game, prevent abuse and fix errors. The data is collected automatically while you play. The legal basis is providing the service you ask for, and the legitimate interest in keeping it safe (GDPR Art. 6(1)(b) and (f)). Nothing is sold or used for ads.'],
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
    updated: 'Letzte Änderung: 25. Dezember 2026',
    rows: [
      ['Wer ist verantwortlich?', 'Ata Can Yaymacı, von dem das Spiel stammt.'],
      ['Was wird beim Spielen gespeichert?', 'Der Name, den du eingibst, der gewählte Kopf, deine Rolle, deine Züge, deine Stimmen, deine Nachrichten im Chat und das Ergebnis. Dein Browser bekommt außerdem eine zufällige Nutzernummer, an der dich das Spiel wiedererkennt. Du musst nicht deinen echten Namen eingeben.'],
      ['Wer sieht das?', 'Die Leute in deinem Raum sehen deinen Namen und so viel, wie die Regeln erlauben. Nach dem Spiel werden alle Rollen und Züge gezeigt. Wer den Server betreibt, kann technisch alles lesen, auch den Chat. Schreib dort nichts Privates.'],
      ['Technische Daten', 'Wie bei jeder Website sehen die Dienste, mit denen du dich verbindest, deine IP-Adresse und die Art des Browsers: Cloudflare für die Dateien des Spiels, Supabase für die Räume, GitHub Pages für diese Website. Supabase speichert sie auch zusammen mit deiner Nutzernummer.'],
      ['Wenn das Spiel einen Fehler hat', 'Gespeichert werden der Text des Fehlers, die Stelle im Code, die Version, die Phase des Spiels und die Art des Browsers. Wer du bist, dein Raum und was du geschrieben hast, wird nicht gespeichert.'],
      ['Wie lange?', 'Räume ohne begonnenes Spiel sind nach 6 Stunden fällig, alle anderen nach 24. Spätestens beim nächsten nächtlichen Aufräumen werden sie mit allem darin gelöscht. Fehlerberichte werden 30 Tage nach dem letzten Auftreten gelöscht, deine Nutzernummer nach 90 Tagen ohne Nutzung. Wie lange die Dienste eigene technische Protokolle behalten, legen sie selbst fest.'],
      ['Was bleibt auf deinem Handy?', 'Name, Sprache, Einstellungen, Decks, Notizen und deine Bilanz liegen in deinem Browser. Es gibt keine Cookies für Werbung oder Tracking. Wenn du die Daten dieser Websites im Browser löschst, ist alles weg. Nimmst du deine Bilanz auf ein anderes Handy mit, liegt kurz eine Kopie auf dem Server; ihr Code gilt 15 Minuten.'],
      ['Wo?', 'Die Datenbank steht in Irland, bei Supabase. Supabase, Cloudflare und GitHub sind Unternehmen mit Sitz in den USA. Daten können also auch außerhalb der EU verarbeitet werden.'],
      ['Warum?', 'Um das Spiel zu betreiben, Missbrauch zu verhindern und Fehler zu beheben. Die Daten werden beim Spielen automatisch erhoben. Rechtsgrundlage sind die Bereitstellung des gewünschten Dienstes und das berechtigte Interesse an seiner Sicherheit (Art. 6 Abs. 1 lit. b und f DSGVO). Nichts wird verkauft oder für Werbung genutzt.'],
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
    updated: 'Dernière modification : 25 décembre 2026',
    rows: [
      ['Qui est responsable ?', 'Ata Can Yaymacı, qui crée le jeu.'],
      ['Que conserve le jeu pendant la partie ?', 'Le nom que vous écrivez, la tête choisie, votre rôle, vos actions, vos votes, vos messages et le résultat. Votre navigateur reçoit aussi un numéro d’utilisateur aléatoire, qui permet au jeu de vous reconnaître. Vous n’avez pas à donner votre vrai nom.'],
      ['Qui le voit ?', 'Les personnes de votre salon voient votre nom et ce que les règles permettent. Après la partie, tous les rôles et toutes les actions sont montrés. La personne qui gère le serveur peut techniquement tout lire, y compris les messages. N’y écrivez rien de privé.'],
      ['Données techniques', 'Comme pour tout site, les services auxquels vous vous connectez voient votre adresse IP et le type de navigateur : Cloudflare pour les fichiers du jeu, Supabase pour les salons, GitHub Pages pour ce site. Supabase les conserve aussi avec votre numéro d’utilisateur.'],
      ['Si le jeu a une erreur', 'Il enregistre le texte de l’erreur, sa place dans le code, la version, la phase de la partie et le type de navigateur. Il n’enregistre ni qui vous êtes, ni votre salon, ni ce que vous avez écrit.'],
      ['Combien de temps ?', 'Les salons sans partie commencée arrivent à échéance après 6 heures, les autres après 24. Ils sont supprimés avec tout leur contenu au plus tard lors du nettoyage de la nuit suivante. Les erreurs sont supprimées 30 jours après leur dernière apparition, et votre numéro d’utilisateur après 90 jours sans utilisation. Les services fixent eux-mêmes la durée de leurs propres journaux techniques.'],
      ['Que garde votre téléphone ?', 'Votre nom, la langue, les réglages, vos paquets, vos notes et votre bilan sont dans votre navigateur. Il n’y a pas de cookies de publicité ou de suivi. Si vous effacez les données de ces sites dans le navigateur, tout disparaît. Quand vous emportez votre bilan sur un autre téléphone, une copie reste peu de temps sur le serveur ; son code est valable 15 minutes.'],
      ['Où ?', 'La base de données est en Irlande, chez Supabase. Supabase, Cloudflare et GitHub sont des entreprises basées aux États-Unis. Des données peuvent donc aussi être traitées hors de l’UE.'],
      ['Pourquoi ?', 'Pour faire fonctionner le jeu, empêcher les abus et corriger les erreurs. Les données sont recueillies automatiquement pendant que vous jouez. La base légale est la fourniture du service demandé et l’intérêt légitime à le garder sûr (art. 6, par. 1, points b et f du RGPD). Rien n’est vendu ni utilisé pour la publicité.'],
      ['Vos droits', 'Vous pouvez demander ce qui est conservé sur vous, le faire corriger ou supprimer, et vous opposer à son utilisation. Comme il n’y a pas de compte, indiquez aussi le code du salon, le nom écrit et l’heure. Vous pouvez saisir l’autorité de protection des données de votre pays.']
    ],
    contact: 'Adresse de contact'
  }
};
