import { LanguageCode } from '@/types/game';

/** `{invite}`, `{show}`, `{open}`, `{narrator}` and `{sound}` become the names that the game uses for them. */
interface TvText {
  tabTitle: string;
  link: string;
  title: string;
  lede: string;
  shows: string;
  never: string;
  why: string;
  /** One for each drawing in TvPage.tsx */
  steps: Record<'browser' | 'address' | 'scan' | 'play', { title: string; text: string[] }>;
  /** What stands above the drawings */
  drawing: { apps: string; phone: string; tv: string };
  openBrowser: string;
  helpTitle: string;
  help: [string, string][];
}

export const TV: Record<LanguageCode, TvText> = {
  tr: {
    tabTitle: 'Vampir Köylü’yü televizyonda aç: Pocket Werewolf TV ekranı',
    link: 'Oyunu televizyonda aç',
    title: 'Oyunu televizyonda aç',
    lede: 'Televizyon köy meydanı olur: süre, yaşayanlar, oylar ve gece olanlar herkesin önünde. Herkes yine kendi telefonundan oynar.',
    shows: 'Televizyon oyuncu yeri tutmaz ve gizli rolleri göstermez. Yalnız bütün köyün bildiğini bilir.',
    never: 'Telefonunun ekranını televizyona yansıtma.',
    why: 'Yansıtırsan rolünü herkes görür. Aşağıdaki yolda televizyon kendi sayfasını açar.',
    steps: {
      browser: { title: 'Tarayıcıyı aç', text: ['Televizyonun kendi tarayıcısını aç. Android TV’de veya Google TV’de tarayıcı yoksa kumandayla kullanılan bir tane kur, örneğin ücretsiz **TV Bro**.', 'Televizyona kabloyla bağlı bir bilgisayar da olur.'] },
      address: { title: 'Adresi yaz', text: ['Adres çubuğuna `pocketwerewolf.com.tr/?tv` yaz. Sondaki `/?tv` önemli.', 'Ekranda altı karakterli bir kod ve bir QR kod çıkar.'] },
      scan: { title: 'Telefonla okut', text: ['Oda kurucusu QR kodu telefonuyla okutur ve {open} düğmesine basar. Henüz oda yoksa önce orada bir oda kurar.', 'Okutmak olmuyorsa telefonda odayı aç: {invite}, sonra {show}, sonra televizyondaki kod.'] },
      play: { title: 'Sesi aç, başla', text: ['Artık televizyonda odanın kodu var. Diğerleri onu okutup katılır.', 'Sesler ve anlatıcı televizyondan gelsin istersen lobideyken orada {sound} ve {narrator} anahtarlarını aç. Aynı sesleri kurucunun telefonunda kapat.'] }
    },
    drawing: { apps: 'Televizyon: uygulamalar', phone: 'Kurucunun telefonu', tv: 'Televizyon: lobi' },
    openBrowser: 'TV Bro’yu Google Play’de aç',
    helpTitle: 'Bir şey ters giderse',
    help: [
      ['Sayfa boş kalıyor', 'Televizyonun web motoru eski olabilir; oyun Chrome 111 veya yenisini ister. Google Play’den **Android System WebView** uygulamasını güncelle. Android 9 ve öncesi artık yenisini almıyor, o zaman bilgisayar kullan.'],
      ['Kod kabul edilmiyor', 'Kod 15 dakika geçerlidir. Televizyon sonra yenisini gösterir, ekrandakini yaz.'],
      ['Bilgisayardan göndermek istiyorum', 'Bilgisayarda Chrome ile `pocketwerewolf.com.tr/?tv` adresini aç ve Chrome’un menüsünden yalnız o sekmeyi televizyona yayınla.'],
      ['Ekran kararıyor', 'Oyun ekranı açık tutmaya çalışır, ama her televizyon buna izin vermez. Televizyonun ayarlarından ekran koruyucuyu geciktir.'],
      ['Televizyon kapandı', 'Aynı tarayıcıda sayfayı yeniden aç, odayı kendisi bulur.']
    ]
  },
  en: {
    tabTitle: 'Play Werewolf on your TV: the TV screen of Pocket Werewolf',
    link: 'Show the game on a TV',
    title: 'The game on your TV',
    lede: 'The TV becomes the village square: the clock, the living, the votes and the news of the night for everyone to see. You all still play on your own phones.',
    shows: 'The TV takes no seat and shows no secret roles. It knows only what the whole village knows.',
    never: 'Never mirror your phone to the TV.',
    why: 'Everyone would see your role. In the steps below, the TV opens a page of its own.',
    steps: {
      browser: { title: 'Open a browser', text: ['Open the browser of the TV. If Android TV or Google TV has none, install one that works with a remote control, for example **TV Bro**, which is free.', 'A computer that is connected to the TV by cable works too.'] },
      address: { title: 'Enter the address', text: ['Type `pocketwerewolf.com.tr/?tv` into the address bar. The `/?tv` at the end matters.', 'The TV shows a code of six characters and a QR code.'] },
      scan: { title: 'Scan it', text: ['The host scans the QR code with their phone and presses {open}. If there is no room yet, they create one there first.', 'If scanning does not work, open the room on the phone: {invite}, then {show}, then the code on the TV.'] },
      play: { title: 'Sound on, and play', text: ['The TV now shows the code of the room. The others scan it to join.', 'If the sounds and the narrator should come from the TV, turn on {sound} and {narrator} there while you are in the lobby. Turn the same ones off on the host’s phone.'] }
    },
    drawing: { apps: 'TV: apps', phone: 'The host’s phone', tv: 'TV: lobby' },
    openBrowser: 'Open TV Bro on Google Play',
    helpTitle: 'If something goes wrong',
    help: [
      ['The page stays empty', 'The web engine of the TV may be too old: the game needs Chrome 111 or later. Update **Android System WebView** on Google Play. Android 9 and older no longer get new ones, so use a computer then.'],
      ['The code is not accepted', 'A code works for 15 minutes. After that the TV shows a new one, so type what is on the screen.'],
      ['I want to send it from a computer', 'Open `pocketwerewolf.com.tr/?tv` in Chrome on the computer, and cast only that tab from the menu of Chrome.'],
      ['The screen goes dark', 'The game tries to keep the screen on, but not every TV allows it. Set the screen saver to start later in the settings of the TV.'],
      ['The TV was switched off', 'Open the page again in the same browser. It finds the room by itself.']
    ]
  },
  de: {
    tabTitle: 'Werwölfe auf dem Fernseher: der TV-Bildschirm von Pocket Werewolf',
    link: 'Das Spiel auf dem Fernseher zeigen',
    title: 'Das Spiel auf dem Fernseher',
    lede: 'Der Fernseher wird zum Dorfplatz: Uhr, Lebende, Stimmen und die Nachrichten der Nacht, für alle sichtbar. Gespielt wird weiter auf dem eigenen Handy.',
    shows: 'Der Fernseher belegt keinen Platz und zeigt keine geheimen Rollen. Er weiß nur, was das ganze Dorf weiß.',
    never: 'Spiegle nie dein Handy auf den Fernseher.',
    why: 'Sonst sehen alle deine Rolle. Auf dem Weg hier unten öffnet der Fernseher eine eigene Seite.',
    steps: {
      browser: { title: 'Browser öffnen', text: ['Öffne den Browser des Fernsehers. Hat Android TV oder Google TV keinen, installiere einen für die Fernbedienung, zum Beispiel den kostenlosen **TV Bro**.', 'Ein Computer, der per Kabel am Fernseher hängt, geht auch.'] },
      address: { title: 'Adresse eingeben', text: ['Tippe `pocketwerewolf.com.tr/?tv` in die Adresszeile. Das `/?tv` am Ende ist wichtig.', 'Der Fernseher zeigt einen Code aus sechs Zeichen und einen QR-Code.'] },
      scan: { title: 'Scannen', text: ['Der Host scannt den QR-Code mit dem Handy und drückt {open}. Gibt es noch keinen Raum, erstellt er dort zuerst einen.', 'Falls das Scannen nicht klappt, öffne den Raum auf dem Handy: {invite}, dann {show}, dann der Code auf dem Fernseher.'] },
      play: { title: 'Ton an und los', text: ['Jetzt zeigt der Fernseher den Code des Raums. Die anderen scannen ihn und sind dabei.', 'Sollen Klänge und Erzähler aus dem Fernseher kommen, schalte dort in der Lobby {sound} und {narrator} ein. Schalte beides auf dem Handy des Hosts aus.'] }
    },
    drawing: { apps: 'Fernseher: Apps', phone: 'Handy des Hosts', tv: 'Fernseher: Lobby' },
    openBrowser: 'TV Bro bei Google Play öffnen',
    helpTitle: 'Wenn etwas nicht klappt',
    help: [
      ['Die Seite bleibt leer', 'Vielleicht ist der Browser-Kern des Fernsehers zu alt: Das Spiel braucht Chrome 111 oder neuer. Aktualisiere **Android System WebView** bei Google Play. Android 9 und älter bekommt keinen neuen mehr, nimm dann einen Computer.'],
      ['Der Code wird nicht angenommen', 'Ein Code gilt 15 Minuten. Danach zeigt der Fernseher einen neuen, tippe also den vom Bildschirm ab.'],
      ['Ich möchte vom Computer aus senden', 'Öffne `pocketwerewolf.com.tr/?tv` am Computer in Chrome und streame über das Menü von Chrome nur diesen Tab.'],
      ['Der Bildschirm wird dunkel', 'Das Spiel versucht, ihn anzulassen, aber nicht jeder Fernseher erlaubt das. Stell in den Einstellungen des Fernsehers ein, dass der Bildschirmschoner später startet.'],
      ['Der Fernseher war aus', 'Öffne die Seite im selben Browser noch einmal. Sie findet den Raum von selbst.']
    ]
  },
  fr: {
    tabTitle: 'Loup-Garou sur la télé : l’écran TV de Pocket Werewolf',
    link: 'Afficher le jeu sur la télé',
    title: 'Le jeu sur la télé',
    lede: 'La télé devient la place du village : le temps, les vivants, les votes et les nouvelles de la nuit, sous les yeux de tous. Chacun joue toujours sur son téléphone.',
    shows: 'La télé ne prend pas de place et ne montre aucun rôle secret. Elle sait seulement ce que tout le village sait.',
    never: 'Ne recopiez jamais l’écran de votre téléphone sur la télé.',
    why: 'Tout le monde verrait votre rôle. Avec les étapes ci-dessous, la télé ouvre sa propre page.',
    steps: {
      browser: { title: 'Ouvrez un navigateur', text: ['Ouvrez le navigateur de la télé. Si Android TV ou Google TV n’en a pas, installez-en un qui marche avec la télécommande, par exemple **TV Bro**, gratuit.', 'Un ordinateur relié à la télé par un câble convient aussi.'] },
      address: { title: 'Entrez l’adresse', text: ['Tapez `pocketwerewolf.com.tr/?tv` dans la barre d’adresse. Le `/?tv` à la fin est important.', 'La télé affiche un code de six caractères et un QR code.'] },
      scan: { title: 'Scannez', text: ['L’hôte scanne le QR code avec son téléphone et appuie sur {open}. S’il n’y a pas encore de salle, il en crée d’abord une.', 'Si le scan ne marche pas, ouvrez la salle sur le téléphone : {invite}, puis {show}, puis le code de la télé.'] },
      play: { title: 'Mettez le son, jouez', text: ['La télé affiche maintenant le code de la salle. Les autres le scannent pour entrer.', 'Pour que les sons et le narrateur viennent de la télé, activez-y {sound} et {narrator} pendant que vous êtes au salon. Désactivez-les sur le téléphone de l’hôte.'] }
    },
    drawing: { apps: 'Télé : applications', phone: 'Le téléphone de l’hôte', tv: 'Télé : salon' },
    openBrowser: 'Ouvrir TV Bro sur Google Play',
    helpTitle: 'En cas de problème',
    help: [
      ['La page reste vide', 'Le moteur web de la télé est peut-être trop ancien : il faut Chrome 111 ou plus récent. Mettez à jour **Android System WebView** sur Google Play. Android 9 et les versions plus anciennes n’en reçoivent plus : prenez alors un ordinateur.'],
      ['Le code est refusé', 'Un code est valable 15 minutes. Ensuite, la télé en affiche un nouveau : tapez celui de l’écran.'],
      ['Je veux l’envoyer depuis un ordinateur', 'Ouvrez `pocketwerewolf.com.tr/?tv` dans Chrome sur l’ordinateur, puis diffusez uniquement cet onglet depuis le menu de Chrome.'],
      ['L’écran s’éteint', 'Le jeu essaie de le garder allumé, mais toutes les télés ne le permettent pas. Retardez l’économiseur d’écran dans les réglages de la télé.'],
      ['La télé s’est éteinte', 'Rouvrez la page dans le même navigateur. Elle retrouve la salle toute seule.']
    ]
  }
};
