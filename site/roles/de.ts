import type { RolePageText } from './index';

const de: RolePageText = {
  title: '{name}: Regeln und Strategie | Werwolf',
  back: 'Alle Rollen',
  rules: 'Die Regeln',
  tips: 'So spielst du die Rolle',
  figures: 'Wie oft gewinnt die Rolle?',
  roles: {
    Werewolf: {
      rules: 'Das Rudel kennt sich, schreibt nachts in einem eigenen Chat und einigt sich auf ein Opfer. Doktor, Leibwächter oder Hexe können dieses Opfer retten. Das Rudel gewinnt, sobald die lebenden Bösen so viele sind wie alle anderen.',
      tips: ['Rede am Tag so viel wie alle anderen. Wer verstummt oder sich überall einmischt, fällt auf.', 'Wählt das Opfer gemeinsam im Nachtchat. Wer am meisten weiß, redet nicht immer am meisten.', 'Ist ein Wolf nicht mehr zu retten, verteidige ihn nicht. Deine Stimme gegen ihn entlastet dich tagelang.']
    },
    Villager: {
      rules: 'Hat keine besondere Fähigkeit. Nachts zeigt das Handy eine kleine Rechenaufgabe, damit niemand die Rolle daran erkennt, wer auf den Bildschirm schaut. Das Dorf gewinnt, wenn alle Bösen und ein möglicher Serienmörder tot sind.',
      tips: ['Merk dir, wer für wen gestimmt hat. Wölfe stimmen selten gegeneinander.', 'Schweig nicht. Fragen sind deine einzige Waffe.', 'Sag nicht sofort, dass du zum einfachen Dorf gehörst. Die Wölfe suchen besondere Rollen, und du würdest ihre Liste kürzen.']
    },
    Seer: {
      rules: 'Sieht sich jede Nacht eine lebende Person an und erfährt, ob sie auf der Seite der Wölfe steht. Auch die Handlanger und die Zauberin erscheinen als böse. Schattenwolf, Narr, Überlebenskünstler und Serienmörder dagegen nicht.',
      tips: ['Überstürze nichts, wenn du einen Wolf findest. Wer sich zu erkennen gibt, ist in der Nacht das Ziel.', 'Willst du verborgen bleiben, nenne einen anderen Grund für deinen Verdacht.', 'Mit einem Schattenwolf im Deck ist ein harmloses Ergebnis nicht ganz sicher.']
    },
    Doctor: {
      rules: 'Schützt jede Nacht eine Person vor dem Rudel und dem Serienmörder. Gegen das Gift der Hexe hilft das nicht. Ob der Doktor sich selbst schützen darf, legt eine Einstellung des Raums fest.',
      tips: ['In der ersten Nacht weiß niemand etwas. Dich selbst zu schützen ist vernünftig.', 'Hat sich jemand als Seherin ausgegeben, gehen die Wölfe wahrscheinlich dorthin.', 'Verrate nach einem Morgen ohne Tote nicht gleich, wen du geschützt hast. Die Wölfe hören zu.']
    },
    Witch: {
      rules: 'Hat zwei Tränke, jeden für einen Einsatz pro Spiel. Der Heiltrank rettet, wen das Rudel in dieser Nacht angreift, und das Gift tötet eine beliebige Person. Weder Doktor noch Leibwächter können das Gift aufhalten.',
      tips: ['Du musst den Heiltrank nicht in der ersten Nacht verbrauchen. Er ist mehr wert, sobald sich eine Seherin zeigt.', 'Nimm das Gift, wenn du sicher bist. Ein falsches Opfer schenkt dem Rudel eine Nacht.', 'Du weißt, dass die gerettete Person angegriffen wurde. Das ist ein guter Grund, ihr zu vertrauen.']
    },
    Hunter: {
      rules: 'Darf auf eine lebende Person schießen, wenn er nachts getötet oder hingerichtet wird oder an gebrochenem Herzen stirbt. Er kann auch verzichten. Wer in dieser Nacht im Kerker sitzt, bleibt unverletzt.',
      tips: ['Hab jeden Tag einen Namen im Kopf. Wenn du dran bist, bleibt wenig Zeit zum Nachdenken.', 'Will das Dorf dich hinrichten, ändert der Satz „Ich bin der Jäger“ oft die Stimmen.', 'Bist du unsicher, ist Nichtschießen auch eine Möglichkeit.']
    },
    Sorceress: {
      rules: 'Sieht sich jede Nacht eine Person an und erfährt, ob sie die Seherin ist. Sie kennt die Wölfe nicht, und die Wölfe kennen sie nicht. Sie gewinnt mit den Wölfen. Für die Seherin erscheint sie als böse.',
      tips: ['Hast du die Seherin gefunden, gib am Tag einen Hinweis. In den Nachtchat kommst du nicht.', 'Gib dich selbst als Seherin aus: Das lockt die echte hervor.', 'Du kennst das Rudel nicht. Überleg dir gut, wen du beschuldigst.']
    },
    BlindMinion: {
      rules: 'Wacht nachts nicht auf, kennt die Wölfe nicht und ist ihnen unbekannt. Trotzdem zählt er zu den Bösen: Solange er lebt, kann das Dorf nicht gewinnen, und er erhöht die Zahl der Wölfe. Die Seherin sieht ihn als böse.',
      tips: ['Lies aus den Stimmen, wer ein Wolf sein könnte, und lass diese Leute in Ruhe.', 'Säe Zweifel an denen, denen das Dorf vertraut. Verwirrung hilft dir.', 'Auch statt eines Wolfs hingerichtet zu werden hilft: Das Dorf verliert einen Tag.']
    },
    KnowingMinion: {
      rules: 'Sieht beim Austeilen der Rollen alle Wölfe, auch einen Traumwolf, und schläft danach nachts. Die Wölfe kennen ihn nicht. Ein Weißer Wolf sieht für ihn wie ein gewöhnlicher Werwolf aus. Solange er lebt, kann das Dorf nicht gewinnen.',
      tips: ['Verteidige die Wölfe nicht offen. Es reicht, den Blick auf jemand anderen zu lenken.', 'Die Wölfe können dich nachts töten. Zeig durch dein Verhalten, auf wessen Seite du stehst.', 'Ist ein Wolf nicht mehr zu retten, stimm gegen ihn und gewinne das Vertrauen des Dorfs.']
    },
    DreamWolf: {
      rules: 'Ist böse, schläft aber nachts und kennt das Rudel nicht, bis einer der jagenden Wölfe stirbt. Dann sieht er das Rudel und jagt mit. Bis dahin weiß das Rudel nicht, wer er ist. In „Eine Nacht“ wacht er nie auf.',
      tips: ['Am Anfang spielst du leicht das harmlose Dorf, denn du weißt ja auch nichts. Nutz das.', 'Stell dich im Nachtchat vor, wenn du aufwachst.', 'Die Seherin sieht dich auch im Schlaf als böse. Fall in den ersten Tagen nicht auf.']
    },
    AlphaWolf: {
      rules: 'Jagt mit dem Rudel. Einmal pro Spiel kann er das Opfer des Rudels in einen Werwolf verwandeln, statt es zu töten. Das Opfer verliert seine alte Rolle und erfährt es im Morgengrauen. Das Dorf sieht nur, dass niemand gestorben ist. Wird das Opfer geheilt oder bewacht, bleibt die Fähigkeit erhalten. Ein Bürgermeister, der sich gezeigt hat, lässt sich nicht verwandeln.',
      tips: ['Nach dem Verlust eines Wolfs stellt die Fähigkeit das Gleichgewicht am schnellsten wieder her.', 'Jemanden zu verwandeln, dem das Dorf vertraut, nützt mehr als sein Tod.', 'Sprich am Tag über eine Nacht ohne Tote, als wäre es das Werk des Doktors.']
    },
    WhiteWolf: {
      rules: 'Jagt mit dem Rudel, kann aber ab der zweiten Nacht jede zweite Nacht auch einen anderen Wolf töten. Er gewinnt nur allein, als einer der letzten zwei Lebenden. Solange er lebt, können weder Dorf noch Rudel gewinnen. Das Rudel hält ihn für einen gewöhnlichen Werwolf. In „Eine Nacht“ gibt es ihn nicht.',
      tips: ['Lösch das Rudel nicht zu früh aus. Du brauchst es, solange das Dorf stark ist.', 'Schieb einen toten Wolf am Tag auf eine Hexe oder einen Serienmörder.', 'An einem großen Tisch versteckst du dich leichter.']
    },
    ShadowWolf: {
      rules: 'Jagt mit dem Rudel. Sieht die Seherin ihn an, erfährt sie, dass er nicht auf der Seite der Wölfe steht. Sonst ist nichts anders: Stirbt er, hat das Rudel einen Wolf verloren.',
      tips: ['Fürchte die Seherin nicht. „Dann sieh mich doch an“ ist deine beste Verteidigung.', 'Die Seherin sofort zu töten, die dich entlastet hat, ist verdächtig. Warte etwas.', 'Rede für das Rudel und nimm den Druck von den anderen.']
    },
    Jester: {
      rules: 'Gewinnt allein und beendet das Spiel, wenn das Dorf ihn per Abstimmung hinrichtet. Jeder andere Tod bringt nichts. Die Seherin sieht, dass er nicht auf der Seite der Wölfe steht.',
      tips: ['Mach es nicht zu deutlich. Wer um die Hinrichtung bittet, wird nicht hingerichtet.', 'Kleine Widersprüche überzeugen mehr als große Geständnisse.', 'Nervst du zu sehr, kommen nachts die Wölfe, und du verlierst.']
    },
    Survivor: {
      rules: 'Gewinnt zusammen mit dem Dorf oder den Wölfen, wenn er am Ende noch lebt. Gewinnen Narr, Serienmörder oder Weißer Wolf allein, geht er leer aus. Er hindert das Dorf nicht am Sieg.',
      tips: ['Wirke auf niemanden bedrohlich. Die Schlauen sterben nachts, die Stillen werden hingerichtet.', 'Beobachte, welche Seite vorne liegt, und mach dich ihr nützlich.', 'Den Serienmörder zu finden ist auch für dich wichtig: Gewinnt er, verlierst du.']
    },
    SerialKiller: {
      rules: 'Tötet jede Nacht eine Person, zusätzlich zum Opfer des Rudels. Doktor und Leibwächter können ihn aufhalten. Er gewinnt allein als einer der letzten zwei Lebenden, und vorher kann keine Seite gewinnen. Die Seherin sieht ihn nicht als böse. In „Eine Nacht“ gibt es ihn nicht.',
      tips: ['Hilf dem Dorf, die Wölfe zu finden. Spiel am Tag das gute Dorf.', 'Zwei Tote in einer Nacht verraten, dass es dich gibt, aber nicht deinen Namen. So soll es bleiben.', 'Gegen Ende sind die Wölfe für dich gefährlicher als das Dorf.']
    },
    Bodyguard: {
      rules: 'Bewacht jede Nacht eine andere Person. Greift das Rudel oder der Serienmörder sie an, stirbt der Leibwächter an ihrer Stelle. Heilt der Doktor einen von beiden, stirbt niemand. Gegen Gift ist er machtlos.',
      tips: ['Bewache jemanden, für den es sich zu sterben lohnt. Eine Seherin, die sich gezeigt hat, ist eine gute Wahl.', 'In der ersten Nacht hast du keinen Anhaltspunkt, und der Verlust kann groß sein.', 'Sagst du, dass du der Leibwächter bist, erraten die Wölfe, wen du bewachst.']
    },
    Jailer: {
      rules: 'Wählt am Tag oder während der Abstimmung eine Person, die die Nacht im Kerker verbringt. Sie kann nichts tun und nicht getötet werden, außer durch ein gebrochenes Herz. Wer der Kerkermeister ist, erfährt sie nicht. Niemand sitzt zwei Nächte hintereinander. In „Eine Nacht“ gibt es ihn nicht.',
      tips: ['Sperr deinen Verdacht ein. Stirbt in dieser Nacht niemand, hast du einen guten Hinweis.', 'Der Kerker schützt eine Seherin, die sich gezeigt hat, aber sie kann in dieser Nacht niemanden ansehen.', 'Stirbst du vor der Nacht, kommt niemand in den Kerker. Bleib unauffällig.']
    },
    Mayor: {
      rules: 'Kann sich einmal am Tag zu erkennen geben. Ab dann kennen ihn alle, und seine Stimme und seine Enthaltung zählen doppelt. Ein Alphawolf kann ihn danach nicht mehr verwandeln.',
      tips: ['Warte auf eine Abstimmung, die zählt. Zeigst du dich früh, bist du nachts das Ziel.', 'Mit einem Doktor oder Leibwächter im Spiel ist es sicherer.', 'Je kleiner das Dorf wird, desto mehr sind zwei Stimmen wert.']
    },
    Medium: {
      rules: 'Liest, was die Toten einander schreiben, kann ihnen aber nicht antworten. Tote Bots schreiben nicht, deshalb braucht die Rolle Menschen am Tisch.',
      tips: ['Gib das Wissen der Toten als eigene Ahnung aus, sonst kommen die Wölfe zu dir.', 'Auch tote Wölfe schreiben und können dich täuschen. Verlass dich nicht auf eine einzige Stimme.', 'Erinnere den Tisch vor dem Spiel daran, dass die Toten ihr Wissen aufschreiben.']
    },
    Cupid: {
      rules: 'Verbindet in der ersten Nacht zwei lebende Personen und darf selbst eine davon sein. Die Verliebten erfahren es im Morgengrauen, aber nicht die Rolle des anderen. Stirbt eine Person, stirbt auch die andere. Verliebte gewinnen und verlieren weiter mit ihrer eigenen Seite.',
      tips: ['Dich selbst zu verbinden ist riskant: Wird deine Liebe hingerichtet, gehst du mit.', 'Achte darauf, wer wen verteidigt. Verliebte schützen einander, ohne es zu merken.', 'Zwei starke Rollen können mit einem Tod verschwinden. Stille Leute zu verbinden kostet das Dorf weniger.']
    }
  }
};

export default de;
