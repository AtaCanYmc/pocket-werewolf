# Narrator script

What the recorded narrator says, in the four languages of the game. English, German and French have recordings in `public/narrator/`. In Turkish the phone's own voice reads the texts from `src/i18n/locales/`, because the voice of the model lisps there. [The narrator](./DEVELOPMENT.md#the-narrator) says how to record a line again.

## How to record

- **One file for each line**, named after its ID: `en/nightFalls.m4a`, `de/nightFalls.m4a`. A second version of a line gets a number: `nightFalls-2.m4a`.
- **One voice for each language**, the same for all of its lines. A calm storyteller, not a radio announcer.
- **Sound:** mono, no music, no echo, no silence at the start or end, and the same loudness in every file. The game has its own knocks and drums.
- **Tags** such as `[softly]` say how to speak a line. ElevenLabs v3 and v4 understand them. A model that reads them aloud needs the text without them:

```bash
sed -E 's/\[[^]]*\] *//g' docs/NARRATOR_SCRIPT.md
```

- **License:** the game is free, but its license lets others pass it on and sell it. Check that the license of the model *and* of the voice allows that, and note both in `public/narrator/LICENSE.txt`. The license of a model's weights can differ from that of its code. Clone a real voice only with that person's written consent.

Test these three first. They cover the quiet, the relieved and the grave tone:

```text
[softly] [slowly] Gece çöktü... Bütün köy derin uykuya daldı.
[warmly] Şafak söktü... Sakin bir geceydi, kimse ölmedi.
[dramatically] Köy kararını verdi.
```

## Two kinds of lines

**Whole lines** are complete. **Openings** end where a name, a number or a player's own words follow, which the phone's voice reads after the recording. They are worded so that the name comes last, and so differ from the texts on the screen. The numbers of nights and days are left out, because they would need a recording each.

| Opening | What the phone reads after it |
| :--- | :--- |
| `killedAtNight`, `executed`, `hunterShot`, `heartbreak`, `mayorRevealed`, `botTookOver` | The player's name |
| `runoff`, `survivorWon` | One or more names |
| `jesterWon`, `serialKillerWon`, `whiteWolfWon` | The winner's name |
| `lastWord` | The name, then the player's words |
| `accused`, `verdictOpens`, `acquitted` | The player's name |
| `snowTracks` | A number |

## Türkçe

### Whole lines

```text
gameStarted            | [warmly] Yeni bir oyun başladı. Roller dağıtıldı.
nightFalls             | [softly] [slowly] Gece çöktü... Bütün köy derin uykuya daldı.
dayBegins              | [warmly] Gün başladı. Köylüler, şüphelerini konuşmak için meydanda toplandı.
dayMajority            | [seriously] Ferman: Bugün infaz için, yaşayanların yarısından fazlasının oyu gerekir.
dayNoPass              | [angrily] Köy öfkeli! Bugün pas oyları sayılmaz.
dayLot                 | [mysteriously] Kader günü... Bugün oylar eşit çıkarsa kura çekilir.
nightTruce             | [softly] Kutsal gece... Bu gece ne kurtlar, ne Seri Katil birini öldürebilir.
nightBloodMoon         | [ominously] Kanlı ay... Bu gece kimse iyileştirilemez.
nightSnow              | [softly] Kar yağıyor... İzler sabah, kurtların tarafında kaç kişinin yaşadığını gösterecek.
votingOpens            | [seriously] Oylama başladı. Şüphelini seç.
quietNight             | [warmly] Şafak söktü... Sakin bir geceydi, kimse ölmedi.
voteSkipped            | [calmly] Köy pas geçti. Bugün kimse infaz edilmedi.
voteTied               | [calmly] Oylar eşit çıktı veya yetersiz kaldı. Bugün kimse infaz edilmedi.
courtOpens             | [seriously] Mahkeme açıldı. İki kişinin suçladığı oyuncu yargılanır.
noTrial                | [calmly] Hiçbir suçlamaya ikinci bir kişi katılmadı. Bugün kimse infaz edilmedi.
stalemate              | [mysteriously] Üç turdur kimse ölmedi. Beraberliği kader bozuyor.
hunterTurn             | [tense] Avcı, son atışını yapıyor.
hunterHeldFire         | [relieved] Avcı ateş etmedi. Herkesin canını bağışladı.
hunterMissed           | [sadly] Avcı son kez ateş etti, ama kimseyi vuramadı.
villagersWon           | [happily] Köy halkı bütün tehditleri ortadan kaldırdı. Huzur geri döndü.
villagersWonOneNight   | [happily] Bir gece yetti! Köy, kötü takımdan birini yakaladı.
villagersWonNoWolf     | [relieved] Masada hiç kurt yoktu, ve köy kimseyi asmadı.
werewolvesWon          | [ominously] [slowly] Karanlık güçler köyü ele geçirdi. Kurtlar kazandı.
werewolvesWonOneNight  | [ominously] Tek oylama bitti. Köy, kötü takımdan kimseyi yakalayamadı.
nobodyWon              | [sadly] [slowly] Kazanabilecek kimse kalmadı.
nobodyWonNoWolf        | [sadly] Masada hiç kurt yoktu... Ama köy bir masumu astı.
```

### Openings

```text
killedAtNight          | [sadly] [slowly] Şafak söktü... Köy bu gece birini kaybetti:
executed               | [dramatically] Köy kararını verdi. İnfaz edilen:
hunterShot             | [dramatically] Avcının son atışı! Vurulan:
heartbreak             | [sadly] Bir kalp daha durdu. Kederinden ölen:
mayorRevealed          | [surprised] Muhtar kimliğini açıkladı! Artık oyu iki sayılıyor. Muhtar:
botTookOver            | [calmly] Biri köyden ayrıldı, yerine bir bot oynuyor. Ayrılan:
runoff                 | [tense] Oylar eşit! Köy yeniden oyluyor, yalnız şunlar arasında:
lastWord               | [softly] [slowly] Ve işte son söz...
accused                | [tense] Mahkemenin önüne çıkan:
verdictOpens           | [seriously] Köy karar veriyor. Suçlu mu, suçsuz mu:
acquitted              | [relieved] Aklanan:
snowTracks             | [mysteriously] Kardaki izlere bakın... Kurtların tarafında yaşayanların sayısı:
jesterWon              | [mischievously] En başından beri asılmak istiyordu, köy de bu isteği yerine getirdi. Kazanan Soytarı:
serialKillerWon        | [ominously] Onu durdurabilecek herkesten uzun yaşadı. Kazanan Seri Katil:
whiteWolfWon           | [ominously] Hem köyden, hem sürüden uzun yaşadı. Kazanan Beyaz Kurt:
survivorWon            | [warmly] Sona kadar hayatta kalan da kazandı:
```

## English

### Whole lines

```text
gameStarted            | [warmly] A new game has begun. The roles have been dealt.
nightFalls             | [softly] [slowly] Night falls... The whole village drifts into a deep sleep.
dayBegins              | [warmly] A new day begins. The villagers gather in the square to share their suspicions.
dayMajority            | [seriously] By decree, only a majority of the living can execute someone today.
dayNoPass              | [angrily] The village is furious! Passes do not count today.
dayLot                 | [mysteriously] Fate decides... A tie is broken by lot today.
nightTruce             | [softly] Holy night... Neither the wolves nor a Serial Killer can kill tonight.
nightBloodMoon         | [ominously] Blood moon... Nobody can be healed tonight.
nightSnow              | [softly] It is snowing... In the morning, the tracks will show how many on the wolves' side still live.
votingOpens            | [seriously] The vote is open. Choose your suspect.
quietNight             | [warmly] Dawn breaks... A peaceful night. Nobody died.
voteSkipped            | [calmly] The village chose to pass. Nobody was executed today.
voteTied               | [calmly] The vote was tied, or had too few votes. Nobody was executed today.
courtOpens             | [seriously] The court is open. Whoever two players accuse stands trial.
noTrial                | [calmly] No accusation found a second voice. Nobody was executed today.
stalemate              | [mysteriously] Nobody has died for three rounds. Fate breaks the tie.
hunterTurn             | [tense] The Hunter takes a last shot.
hunterHeldFire         | [relieved] The Hunter held their fire, and spared everyone.
hunterMissed           | [sadly] The Hunter fired one last shot, but hit nobody.
villagersWon           | [happily] The villagers drove out every threat. Peace has returned.
villagersWonOneNight   | [happily] One night was enough! The village caught one of the evil players.
villagersWonNoWolf     | [relieved] There was no wolf at the table, and the village harmed nobody.
werewolvesWon          | [ominously] [slowly] The forces of darkness have taken the village. The wolves win.
werewolvesWonOneNight  | [ominously] The only vote is over, and the village caught nobody evil.
nobodyWon              | [sadly] [slowly] There is no one left who could win.
nobodyWonNoWolf        | [sadly] There was no wolf at the table... And the village executed an innocent.
```

### Openings

```text
killedAtNight          | [sadly] [slowly] Dawn breaks... The village lost someone last night:
executed               | [dramatically] The village has decided. It has executed:
hunterShot             | [dramatically] The Hunter's last shot! It hit:
heartbreak             | [sadly] Another heart has stopped. Dead of grief:
mayorRevealed          | [surprised] The Mayor has come forward! From now on, their vote counts twice. The Mayor is:
botTookOver            | [calmly] Someone has left the village, and a bot plays on in their place. Gone is:
runoff                 | [tense] A tie! The village votes again, only between:
lastWord               | [softly] [slowly] And now, a last word...
accused                | [tense] Standing trial:
verdictOpens           | [seriously] The village judges. Guilty or innocent:
acquitted              | [relieved] Acquitted:
snowTracks             | [mysteriously] Look at the tracks in the snow... Still alive on the wolves' side:
jesterWon              | [mischievously] They wanted to be executed all along, and the village obliged. The winning Jester:
serialKillerWon        | [ominously] They outlived everyone who could have stopped them. The winning Serial Killer:
whiteWolfWon           | [ominously] They outlived the village and the pack. The winning White Wolf:
survivorWon            | [warmly] Whoever survived to the end shares the win:
```

## Deutsch

### Whole lines

```text
gameStarted            | [warmly] Ein neues Spiel beginnt. Die Rollen sind verteilt.
nightFalls             | [softly] [slowly] Die Nacht bricht an... Das ganze Dorf fällt in tiefen Schlaf.
dayBegins              | [warmly] Ein neuer Tag beginnt. Das Dorf versammelt sich auf dem Platz und teilt seinen Verdacht.
dayMajority            | [seriously] Per Erlass kann heute nur eine Mehrheit der Lebenden jemanden hinrichten.
dayNoPass              | [angrily] Das Dorf ist wütend! Enthaltungen zählen heute nicht.
dayLot                 | [mysteriously] Das Schicksal entscheidet... Bei Gleichstand wird heute gelost.
nightTruce             | [softly] Heilige Nacht... Weder die Wölfe noch ein Serienmörder können heute Nacht töten.
nightBloodMoon         | [ominously] Blutmond... Heute Nacht kann niemand geheilt werden.
nightSnow              | [softly] Es schneit... Am Morgen zeigen die Spuren, wie viele auf der Seite der Wölfe noch leben.
votingOpens            | [seriously] Die Abstimmung ist eröffnet. Wen verdächtigst du?
quietNight             | [warmly] Der Morgen graut... Eine ruhige Nacht. Niemand ist gestorben.
voteSkipped            | [calmly] Das Dorf hat gepasst. Heute wurde niemand hingerichtet.
voteTied               | [calmly] Gleichstand, oder zu wenige Stimmen. Heute wurde niemand hingerichtet.
courtOpens             | [seriously] Das Gericht ist eröffnet. Wen zwei Spieler anklagen, der kommt vor Gericht.
noTrial                | [calmly] Keine Anklage fand eine zweite Stimme. Heute wurde niemand hingerichtet.
stalemate              | [mysteriously] Seit drei Runden ist niemand gestorben. Nun entscheidet das Los.
hunterTurn             | [tense] Der Jäger schießt ein letztes Mal.
hunterHeldFire         | [relieved] Der Jäger hat nicht geschossen, und alle verschont.
hunterMissed           | [sadly] Der Jäger gab einen letzten Schuss ab, traf aber niemanden.
villagersWon           | [happily] Das Dorf hat jede Bedrohung vertrieben. Der Frieden ist zurück.
villagersWonOneNight   | [happily] Eine Nacht hat gereicht! Das Dorf hat einen der Bösen erwischt.
villagersWonNoWolf     | [relieved] Es saß kein Wolf am Tisch, und das Dorf hat niemanden hingerichtet.
werewolvesWon          | [ominously] [slowly] Dunkle Mächte haben das Dorf erobert. Die Wölfe gewinnen.
werewolvesWonOneNight  | [ominously] Die einzige Abstimmung ist vorbei, und das Dorf hat keinen der Bösen erwischt.
nobodyWon              | [sadly] [slowly] Es ist niemand mehr da, der gewinnen könnte.
nobodyWonNoWolf        | [sadly] Es saß kein Wolf am Tisch... Und das Dorf hat jemand Unschuldiges hingerichtet.
```

### Openings

```text
killedAtNight          | [sadly] [slowly] Der Morgen graut... Das Dorf hat in der Nacht jemanden verloren:
executed               | [dramatically] Das Dorf hat entschieden. Hingerichtet wurde:
hunterShot             | [dramatically] Der letzte Schuss des Jägers! Getroffen wurde:
heartbreak             | [sadly] Noch ein Herz steht still. Vor Kummer gestorben ist:
mayorRevealed          | [surprised] Das Bürgermeisteramt ist kein Geheimnis mehr! Ab jetzt zählt diese Stimme doppelt:
botTookOver            | [calmly] Jemand hat das Dorf verlassen, ein Bot spielt weiter. Gegangen ist:
runoff                 | [tense] Gleichstand! Das Dorf stimmt noch einmal ab, nur zwischen:
lastWord               | [softly] [slowly] Und nun, ein letztes Wort...
accused                | [tense] Vor Gericht steht:
verdictOpens           | [seriously] Das Dorf urteilt. Schuldig oder unschuldig:
acquitted              | [relieved] Freigesprochen:
snowTracks             | [mysteriously] Seht die Spuren im Schnee... So viele leben noch auf der Seite der Wölfe:
jesterWon              | [mischievously] Diese Hinrichtung war von Anfang an gewollt, und das Dorf hat mitgespielt. Als Narr gewinnt:
serialKillerWon        | [ominously] Niemand ist mehr übrig, der das Morden aufhalten könnte. Es gewinnt:
whiteWolfWon           | [ominously] Dorf und Rudel sind besiegt. Als Weißer Wolf gewinnt:
survivorWon            | [warmly] Wer bis zum Ende überlebt hat, gewinnt mit:
```

## Français

### Whole lines

```text
gameStarted            | [warmly] Une nouvelle partie commence. Les rôles sont distribués.
nightFalls             | [softly] [slowly] La nuit tombe... Tout le village sombre dans un profond sommeil.
dayBegins              | [warmly] Un nouveau jour commence. Les villageois se réunissent sur la place pour partager leurs soupçons.
dayMajority            | [seriously] Par décret, seule une majorité des vivants peut exécuter quelqu'un aujourd'hui.
dayNoPass              | [angrily] Le village est furieux ! Les votes blancs ne comptent pas aujourd'hui.
dayLot                 | [mysteriously] Le destin décide... Une égalité sera tranchée au sort aujourd'hui.
nightTruce             | [softly] Nuit sainte... Ni les loups, ni un Tueur en série ne peuvent tuer cette nuit.
nightBloodMoon         | [ominously] Lune de sang... Personne ne peut être soigné cette nuit.
nightSnow              | [softly] Il neige... Au matin, les traces montreront combien de joueurs du camp des loups sont encore en vie.
votingOpens            | [seriously] Le vote est ouvert. Choisissez votre suspect.
quietNight             | [warmly] L'aube se lève... Une nuit paisible. Personne n'est mort.
voteSkipped            | [calmly] Le village a choisi de passer. Personne n'a été exécuté aujourd'hui.
voteTied               | [calmly] Égalité, ou votes insuffisants. Personne n'a été exécuté aujourd'hui.
courtOpens             | [seriously] La séance est ouverte. Une personne accusée par deux joueurs passe en procès.
noTrial                | [calmly] Aucune accusation n'a été suivie. Personne n'a été exécuté aujourd'hui.
stalemate              | [mysteriously] Personne n'est mort depuis trois tours. Le sort départage.
hunterTurn             | [tense] Le Chasseur tire une dernière fois.
hunterHeldFire         | [relieved] Le Chasseur n'a pas tiré, et a épargné tout le monde.
hunterMissed           | [sadly] Le Chasseur a tiré une dernière fois, mais n'a touché personne.
villagersWon           | [happily] Les villageois ont écarté toutes les menaces. La paix est revenue.
villagersWonOneNight   | [happily] Une nuit a suffi ! Le village a démasqué un joueur maléfique.
villagersWonNoWolf     | [relieved] Il n'y avait aucun loup à la table, et le village n'a exécuté personne.
werewolvesWon          | [ominously] [slowly] Les forces obscures ont conquis le village. Les loups gagnent.
werewolvesWonOneNight  | [ominously] Le seul vote est passé, et le village n'a démasqué personne.
nobodyWon              | [sadly] [slowly] Il ne reste personne qui puisse gagner.
nobodyWonNoWolf        | [sadly] Il n'y avait aucun loup à la table... Et le village a exécuté une personne innocente.
```

### Openings

```text
killedAtNight          | [sadly] [slowly] L'aube se lève... Le village a perdu quelqu'un cette nuit :
executed               | [dramatically] Le village a tranché. La personne exécutée :
hunterShot             | [dramatically] Le dernier tir du Chasseur ! La personne touchée :
heartbreak             | [sadly] Un autre cœur s'est arrêté. Le chagrin emporte :
mayorRevealed          | [surprised] Le Maire s'est révélé ! Son vote compte double désormais. Le Maire, c'est :
botTookOver            | [calmly] Quelqu'un a quitté le village, un bot joue à sa place. Nous quitte :
runoff                 | [tense] Égalité ! Le village revote, seulement entre :
lastWord               | [softly] [slowly] Et maintenant, un dernier mot...
accused                | [tense] En procès :
verdictOpens           | [seriously] Le village juge. Coupable ou innocent :
acquitted              | [relieved] Acquittement :
snowTracks             | [mysteriously] Regardez les traces dans la neige... Joueurs encore en vie dans le camp des loups :
jesterWon              | [mischievously] Cette exécution était voulue depuis le début, et le village l'a offerte. Le Bouffon qui gagne :
serialKillerWon        | [ominously] Plus personne ne peut arrêter le massacre. Le Tueur en série qui gagne :
whiteWolfWon           | [ominously] Le village et la meute sont vaincus. Le Loup Blanc qui gagne :
survivorWon            | [warmly] Qui a survécu jusqu'au bout partage la victoire :
```
