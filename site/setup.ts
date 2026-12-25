import { LanguageCode } from '@/types/game';

/** `**bold**` marks what is written on the screen of GitHub or Supabase, which are in English. */
interface SetupText {
  tabTitle: string;
  link: string;
  title: string;
  lede: string;
  notNeeded: string;
  needs: string;
  /** One for each drawing in SetupPage.tsx */
  steps: Record<'codespace' | 'account' | 'token' | 'paste' | 'share' | 'tidy', { title: string; text: string[] }>;
  open: { codespace: string; account: string; token: string; tidy: string };
  helpTitle: string;
  help: [string, string][];
  byHand: string;
}

export const SETUP: Record<LanguageCode, SetupText> = {
  tr: {
    tabTitle: 'Kendi Pocket Werewolf sunucunu kur, adım adım',
    link: 'Kendi sunucunu kur',
    title: 'Kendi sunucunu kur',
    lede: 'Altı adım, hepsi tarayıcıda. Bilgisayarına bir şey kurmazsın, kod yazmazsın.',
    notNeeded: 'Oynamak için buna gerek yok, oyunun zaten bir sunucusu var. Bu rehber odaları kendi veritabanında tutmak isteyenler için.',
    needs: 'Bir bilgisayar, ücretsiz bir GitHub hesabı ve ücretsiz bir Supabase hesabı gerekir. İki sitenin ekranları İngilizce, düğmelerin adlarını oradaki gibi yazdık.',
    steps: {
      codespace: { title: 'Kurulumu aç', text: ['GitHub hesabınla gir ve **Create codespace** düğmesine bas.', 'Tarayıcında bir çalışma alanı açılır. Hazırlanması birkaç dakika sürer, bu sırada ikinci adıma geç. Sekmeyi kapatma.'] },
      account: { title: 'Supabase hesabı aç', text: ['Supabase odaların duracağı yer. **Continue with GitHub** ile girebilirsin.', 'Bir organizasyon isterse istediğin adı yaz ve **Free** planı seç. Proje oluşturmanı isterse geç, onu kurulum yapacak.'] },
      token: { title: 'Anahtar oluştur', text: ['**Generate new token** düğmesine bas. Açılan sayfada **Create legacy token** bağlantısını seç: kurulum yeni bir proje açacağı için bu gerekiyor.', 'Bir ad yaz, **Expires in** için **1 hour** seç, **Generate token** düğmesine bas ve anahtarı kopyala.', 'Bu anahtar bütün Supabase hesabını açar. Kimseye gönderme. Bir saat sonra kendiliğinden geçersiz olur.'] },
      paste: { title: 'Anahtarı yapıştır', text: ['İlk sekmeye dön. Sayfanın altındaki **Terminal** bölümünde **Paste the token** yazınca oraya tıkla, yapıştır ve Enter’a bas. Yazı görünmez, bu normal.', 'Oyunun nerede duracağını sorarsa **A new project** satırının numarasını yaz. Gerisi birkaç dakika içinde kendiliğinden olur.'] },
      share: { title: 'Bağlantını al', text: ['**Your server is ready** yazısının altında bir bağlantı çıkar. Onu sakla.', 'Sen ve arkadaşların bu bağlantıyı birer kez açın. O telefonlar artık senin sunucunda oynar. Bağlantıyı paylaşmak güvenlidir, içinde anahtarın yok.'] },
      tidy: { title: 'Ortalığı topla', text: ['Çalışma alanına artık gerek yok. Listede yanındaki üç noktaya, sonra **Delete** seçeneğine bas. Sunucun çalışmaya devam eder.'] }
    },
    open: { codespace: 'GitHub’da aç', account: 'Supabase’i aç', token: 'Anahtar sayfasını aç', tidy: 'Çalışma alanlarını aç' },
    helpTitle: 'Bir şey ters giderse',
    help: [
      ['Terminalde soru çıkmıyor', 'Hazırlık bitince oraya `npm run setup:server` yaz ve Enter’a bas.'],
      ['Yapıştıramıyorum', 'Tarayıcı pano için izin isterse kabul et. Windows’ta Ctrl+V, Mac’te Cmd+V dene.'],
      ['Anahtar kabul edilmiyor', 'Süresi dolmuş veya kısıtlı oluşturulmuş olabilir. Üçüncü adımı yeniden yap.'],
      ['Yarıda kaldı', 'Aynı komutu yeniden çalıştır ve listeden **Pocket Werewolf** projesini seç. Kaldığı yerden tamamlar.'],
      ['Bir hafta sonra oyun açılmıyor', 'Supabase az kullanılan ücretsiz projeleri duraklatır. Panelde projeni aç ve **Resume project** düğmesine bas.']
    ],
    byHand: 'Elle kurulum ve diğer ayrıntılar (İngilizce)'
  },
  en: {
    tabTitle: 'Set up your own Pocket Werewolf server, step by step',
    link: 'Set up your own server',
    title: 'Your own server',
    lede: 'Six steps, all in the browser. You install nothing and write no code.',
    notNeeded: 'You do not need this to play: the game already has a server. This guide is for people who want to keep the rooms in a database of their own.',
    needs: 'You need a computer, a free GitHub account and a free Supabase account.',
    steps: {
      codespace: { title: 'Open the setup', text: ['Sign in to GitHub and press **Create codespace**.', 'A workspace opens in your browser. It takes a few minutes to get ready, so go on with step two. Keep the tab open.'] },
      account: { title: 'Get a Supabase account', text: ['Supabase is where the rooms will live. You can sign in with **Continue with GitHub**.', 'If it asks for an organization, type any name and choose the **Free** plan. If it asks you to create a project, skip that: the setup does it.'] },
      token: { title: 'Create a token', text: ['Press **Generate new token**. On the page that opens, choose **Create legacy token**: the setup needs it to create a new project.', 'Type a name, choose **1 hour** for **Expires in**, press **Generate token** and copy the token.', 'This token opens your whole Supabase account. Do not send it to anyone. After an hour it stops working by itself.'] },
      paste: { title: 'Paste the token', text: ['Go back to the first tab. When the **Terminal** at the bottom says **Paste the token**, click there, paste and press Enter. The text stays invisible, as it should.', 'If it asks where the game should live, type the number of **A new project**. The rest happens by itself within a few minutes.'] },
      share: { title: 'Take your link', text: ['A link appears below **Your server is ready**. Keep it.', 'You and your friends each open it once. From then on those phones play on your server. The link is safe to share: your token is not in it.'] },
      tidy: { title: 'Clean up', text: ['You no longer need the workspace. In the list, press the three dots next to it, then **Delete**. Your server keeps running.'] }
    },
    open: { codespace: 'Open on GitHub', account: 'Open Supabase', token: 'Open the token page', tidy: 'Open the workspaces' },
    helpTitle: 'If something goes wrong',
    help: [
      ['The terminal asks nothing', 'When it has finished preparing, type `npm run setup:server` there and press Enter.'],
      ['I cannot paste', 'If the browser asks for permission to use the clipboard, allow it. Try Ctrl+V on Windows and Cmd+V on a Mac.'],
      ['It does not accept the token', 'It may have expired or have limited access. Do step three again.'],
      ['It stopped halfway', 'Run the same command again and choose the project **Pocket Werewolf** from the list. It finishes the rest.'],
      ['The game does not open a week later', 'Supabase pauses free projects that are hardly used. Open your project in the dashboard and press **Resume project**.']
    ],
    byHand: 'Setup by hand, and more details'
  },
  de: {
    tabTitle: 'Eigenen Pocket-Werewolf-Server einrichten, Schritt für Schritt',
    link: 'Eigenen Server einrichten',
    title: 'Dein eigener Server',
    lede: 'Sechs Schritte, alle im Browser. Du installierst nichts und schreibst keinen Code.',
    notNeeded: 'Zum Spielen brauchst du das nicht, das Spiel hat schon einen Server. Diese Anleitung ist für alle, die die Räume in einer eigenen Datenbank haben möchten.',
    needs: 'Du brauchst einen Computer, ein kostenloses GitHub-Konto und ein kostenloses Supabase-Konto. Beide Seiten sind auf Englisch, die Namen der Tasten stehen hier so wie dort.',
    steps: {
      codespace: { title: 'Einrichtung öffnen', text: ['Melde dich bei GitHub an und drücke **Create codespace**.', 'Im Browser öffnet sich ein Arbeitsbereich. Er braucht ein paar Minuten, mach solange mit Schritt zwei weiter. Lass den Tab offen.'] },
      account: { title: 'Supabase-Konto anlegen', text: ['Bei Supabase liegen später die Räume. Du kannst dich mit **Continue with GitHub** anmelden.', 'Falls nach einer Organisation gefragt wird, gib einen beliebigen Namen ein und wähle **Free**. Ein Projekt musst du nicht anlegen, das macht die Einrichtung.'] },
      token: { title: 'Schlüssel erstellen', text: ['Drücke **Generate new token**. Wähle auf der Seite, die sich öffnet, **Create legacy token**: Die Einrichtung braucht ihn, um ein neues Projekt anzulegen.', 'Gib einen Namen ein, wähle bei **Expires in** den Wert **1 hour**, drücke **Generate token** und kopiere den Schlüssel.', 'Dieser Schlüssel öffnet dein ganzes Supabase-Konto. Schick ihn niemandem. Nach einer Stunde wird er von selbst ungültig.'] },
      paste: { title: 'Schlüssel einfügen', text: ['Geh zurück zum ersten Tab. Wenn unten im Bereich **Terminal** die Zeile **Paste the token** steht, klick dorthin, füge den Schlüssel ein und drücke Enter. Er bleibt unsichtbar, das ist richtig so.', 'Falls gefragt wird, wo das Spiel liegen soll, tippe die Nummer von **A new project**. Der Rest geschieht in ein paar Minuten von selbst.'] },
      share: { title: 'Link mitnehmen', text: ['Unter **Your server is ready** erscheint ein Link. Heb ihn auf.', 'Du und deine Freunde öffnen ihn je einmal. Danach spielen diese Handys auf deinem Server. Du kannst den Link ruhig teilen, dein Schlüssel steht nicht darin.'] },
      tidy: { title: 'Aufräumen', text: ['Den Arbeitsbereich brauchst du nicht mehr. Drücke in der Liste auf die drei Punkte daneben und dann auf **Delete**. Dein Server läuft weiter.'] }
    },
    open: { codespace: 'Auf GitHub öffnen', account: 'Supabase öffnen', token: 'Seite für Schlüssel öffnen', tidy: 'Arbeitsbereiche öffnen' },
    helpTitle: 'Wenn etwas nicht klappt',
    help: [
      ['Im Terminal kommt keine Frage', 'Tippe dort `npm run setup:server`, sobald die Vorbereitung fertig ist, und drücke Enter.'],
      ['Einfügen geht nicht', 'Erlaube dem Browser den Zugriff auf die Zwischenablage, falls er fragt. Unter Windows geht es mit Strg+V, auf dem Mac mit Cmd+V.'],
      ['Der Schlüssel wird nicht angenommen', 'Vielleicht ist er abgelaufen oder hat nur eingeschränkten Zugriff. Wiederhole Schritt drei.'],
      ['Es hat mittendrin aufgehört', 'Starte denselben Befehl noch einmal und wähle in der Liste das Projekt **Pocket Werewolf**. Dann wird der Rest erledigt.'],
      ['Nach einer Woche geht das Spiel nicht mehr', 'Supabase pausiert kostenlose Projekte, die kaum benutzt werden. Öffne dein Projekt im Dashboard und drücke **Resume project**.']
    ],
    byHand: 'Einrichtung von Hand und weitere Details (Englisch)'
  },
  fr: {
    tabTitle: 'Installer votre propre serveur Pocket Werewolf, étape par étape',
    link: 'Installer votre propre serveur',
    title: 'Votre propre serveur',
    lede: 'Six étapes, toutes dans le navigateur. Rien à installer, aucun code à écrire.',
    notNeeded: 'Vous n’en avez pas besoin pour jouer : le jeu a déjà un serveur. Ce guide s’adresse à ceux qui veulent garder les salons dans leur propre base de données.',
    needs: 'Il vous faut un ordinateur, un compte GitHub gratuit et un compte Supabase gratuit. Ces deux sites sont en anglais, les noms des boutons sont écrits ici comme là-bas.',
    steps: {
      codespace: { title: 'Ouvrez l’installation', text: ['Connectez-vous à GitHub et appuyez sur **Create codespace**.', 'Un espace de travail s’ouvre dans le navigateur. Il lui faut quelques minutes : passez à l’étape deux en attendant. Gardez l’onglet ouvert.'] },
      account: { title: 'Créez un compte Supabase', text: ['C’est chez Supabase que seront les salons. Vous pouvez vous connecter avec **Continue with GitHub**.', 'Si une organisation est demandée, tapez le nom de votre choix et prenez l’offre **Free**. Inutile de créer un projet, l’installation s’en charge.'] },
      token: { title: 'Créez une clé', text: ['Appuyez sur **Generate new token**. Sur la page qui s’ouvre, choisissez **Create legacy token** : l’installation en a besoin pour créer un projet.', 'Tapez un nom, choisissez **1 hour** pour **Expires in**, appuyez sur **Generate token** et copiez la clé.', 'Cette clé ouvre tout votre compte Supabase. Ne l’envoyez à personne. Au bout d’une heure, elle ne marche plus.'] },
      paste: { title: 'Collez la clé', text: ['Revenez au premier onglet. Quand la zone **Terminal**, en bas, affiche **Paste the token**, cliquez dedans, collez et appuyez sur Entrée. Le texte reste invisible, c’est normal.', 'Si l’on vous demande où placer le jeu, tapez le numéro de **A new project**. Le reste se fait tout seul en quelques minutes.'] },
      share: { title: 'Prenez votre lien', text: ['Un lien apparaît sous **Your server is ready**. Gardez-le.', 'Vous et vos amis l’ouvrez une fois chacun. Ces téléphones jouent ensuite sur votre serveur. Vous pouvez partager ce lien sans risque : il ne contient pas votre clé.'] },
      tidy: { title: 'Faites le ménage', text: ['Vous n’avez plus besoin de l’espace de travail. Dans la liste, appuyez sur les trois points à côté, puis sur **Delete**. Votre serveur continue de tourner.'] }
    },
    open: { codespace: 'Ouvrir sur GitHub', account: 'Ouvrir Supabase', token: 'Ouvrir la page des clés', tidy: 'Ouvrir les espaces' },
    helpTitle: 'En cas de problème',
    help: [
      ['Le terminal ne demande rien', 'Une fois la préparation terminée, tapez-y `npm run setup:server` et appuyez sur Entrée.'],
      ['Impossible de coller', 'Si le navigateur demande l’accès au presse-papiers, acceptez. Essayez Ctrl+V sous Windows et Cmd+V sur Mac.'],
      ['La clé est refusée', 'Elle a peut-être expiré, ou son accès est limité. Refaites l’étape trois.'],
      ['Tout s’est arrêté en route', 'Relancez la même commande et choisissez le projet **Pocket Werewolf** dans la liste. Elle termine le reste.'],
      ['Une semaine plus tard, le jeu ne s’ouvre plus', 'Supabase met en pause les projets gratuits peu utilisés. Ouvrez votre projet dans le tableau de bord et appuyez sur **Resume project**.']
    ],
    byHand: 'Installation à la main et autres détails (en anglais)'
  }
};
