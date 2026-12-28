# Pocket Werewolf — Voiceover Scripts (EN / TR)

Default renders run with `--vo none` (pure typography + recorded CC0 SFX, zero API cost). Use `--vo local` for free timing previews and `--vo elevenlabs` only on approved final scripts (cached by SHA-256 hash in `media/vo/`).

## 1. Launch Trailer (52 s)

Written to be read, without a voice: the words are on the pages and the silence after the strike is part of the story. See [TRAILER_STORYBOARD.md](TRAILER_STORYBOARD.md).

## 2. Everyone Looks Innocent — Night Math (22 s)
- **EN:** "Why can't you tell who the Werewolf is by glancing at their phone? Because sleeping villagers solve simple sums on the exact same dark screen. Same layout. Same quiet tap. Everyone looks innocent."
- **TR:** "Yanındakinin telefonuna bakarak Kurtadam olduğunu neden anlayamazsın? Çünkü uyuyan köylüler aynı karanlık ekranda basit toplamalar çözer. Aynı düzen. Aynı sessiz dokunuş. Herkes masum görünür."

## 3. Role Spotlight — Jester (20 s)
- **EN:** "In this role, you do not want to survive. You are the Jester. No village. No pack. Convince your friends to hang you, and you win alone."
- **TR:** "Bu rolde hayatta kalmak istemezsin. Sen Soytarısın. Ne köydensin, ne sürüden. Arkadaşlarını seni asmaya ikna et, tek başına kazan."

## 4. Role Spotlight — White Wolf (20 s)
- **EN:** "You hunt with the Werewolves. They think you are one of them. Every second night, you can kill a wolf too. You only win alone."
- **TR:** "Kurtlarla birlikte avlanırsın. Seni kendilerinden sanırlar. İki gecede bir başka bir kurdu da öldürebilirsin. Yalnızca tek başına kazanırsın."

## 5. Reels with a voice (TR)

The scenes in `media/src/compositions/VoicedReel.tsx` are timed to these recordings. A new recording needs new times there. The files are not in Git: they belong in `media/vo/tr/<composition>.mp3`, and a render stops when one is missing. Render with `npm run media:render -- --composition reel-types --lang tr --out reel-types-tr`.

Voices: Mustafa (`fg8pljYEn5ahwjyOQaro`), and Gökçe Deniz (`oPC5I9GKjMReiaM29gjY`) for `reel-confession`, `reel-hunter` and `reel-ghost`. Words in square brackets direct the voice and are not spoken. Model `eleven_v4`, made on 26 December 2026 on the free plan.

**Licence:** ElevenLabs' free plan has [no commercial licence and asks for credit](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform) with "elevenlabs.io" in the title. For ads, sponsored posts or any other commercial use, record the voices again on a paid plan.

- **`reel-tv`** (Koyu Berat; the two whispers, "Biri kurt" and "Rolün telefonda, gizli", were made louder by 8 and 5 dB): "Bu akşam televizyonda ne var? Cinayet. Şüpheliler koltukta oturuyor. Biri kurt. Televizyonun tarayıcısında bu adresi aç. Çıkan kodu, oda kuran okutsun. Herkes telefonuyla katılsın. Rolün telefonda, gizli. Oylar televizyonda, herkesin önünde. Bu dizide, finali siz yazıyorsunuz. Televizyonu en büyük olan arkadaşına gönder."
- **`reel-cards`** (Aylin): "Telefonun şarjı bitti. Köy bitmedi. Yirmi yedi kart, yirmi bir rol. Yazdır. Kes. Karıştır. Yüzü kapalı dağıt. Kurt, kartını görünce sakın gülme. Biri oynamasın, geceyi yönetsin. Üç boyutlu yazıcın varsa plakaları da var. Kartlar ücretsiz, adres burada. Yazıcısı olan arkadaşına gönder."
- **`reel-ai`** (Aylin; the whisper "Oysa Dara haklıydı" was made louder by 9 dB): "Yapay zekâ, koca köyü kandırdı. Dara gözcüydü. Kötü olanı buldu, herkese söyledi. Yapay zekâ ne dedi? Gerekçe yok. Köy, Dara'yı astı. Oysa Dara haklıydı. Kötü olan, yapay zekânın ta kendisiydi. Sen de masana bir yapay zekâ oturt. Konuşur, oy verir, yalan söyler. Bilgisayarında kur, adımlar sitemizde. Bakalım, onu yakalayabilecek misin?"
- **`reel-how-to`** (Elara; "Ama aranızda kurt var" was made louder by 5 dB and the whisper about the night by 9 dB): "Vampir Köylü'yü hiç oynamadın mı? Hemen anlatayım. Herkese gizli bir rol gelir. Çoğunuz köylüsünüz. Ama aranızda kurt var. Gece olur. Kurtlar bir kurban seçer. Gözcü, birinin tarafını öğrenir. Doktor, birini korur. Sabah, biri eksik olabilir. Tartışın. Suçlayın. Yalan söyleyin. Sonra oy verin. En çok oyu alan, asılır. Bütün kötüleri bulursanız, köy kazanır. Kurtların sayısı size yetişirse, kurtlar. Üç kişi ve telefonlarınız yeter. Ücretsiz. İlk kurbanın kim olsun? Ona gönder."
- **`reel-types`:** "Vampir Köylü oynayan her grupta bu dört kişi vardır. Bir. Hiç konuşmayan. Kurt değil, sadece yoruldu. İki. Herkesi suçlayan. İlk gece o ölür. Üç. 'Ben köylüyüm' diye yemin eden. Kesin kurt. Dört. 'Asın beni' diyen. Sakın asma. O, Soytarı. Senin grubunda kim hangisi? Gönder, kendileri bilsin."
- **`reel-narrator`:** "Vampir Köylü'nün en kötü rolü hangisi? Anlatıcı. Herkes oynar, o izler. Biz o işi telefona verdik. Televizyonda odayı aç. Herkes karekodu okutsun. Geceyi telefonlar yönetsin. Uyuyanlar da ekrana dokunur, kimse kimseyi ele vermez. Artık kimse dışarıda kalmıyor. İndirme yok. Ücretsiz. Üç kişi yeter."
- **`reel-story`:** "Sekiz arkadaş. Biri kurt. Hangisi? Gece herkesin ekranı karanlık. Herkesin parmağı oynuyor. Sabah, biri uyanmadı. Ada, Fikret'i suçladı. Fikret, 'İyi, asın beni' dedi. Astılar. Ama Fikret Soytarıydı. Planı zaten buydu. Peki ya kurt? Ada. Hâlâ masada."
- **`reel-lovers`:** "Sevgilin kurt çıktı. Ne yaparsın? İlk gece, Aşk Tanrısı iki kişiyi bağladı: Ece ve Hakan. Biri ölürse, öbürü de ölür. Aynı gece Ece, Hakan'a baktı. Çünkü Ece, Gözcüydü. Hakan... kurttu. Söylerse, Hakan'ı asarlar. Ece de ölür. Susarsa, köyü kurtlar alır. Sen olsan, söyler miydin?"
- **`reel-tells`:** "Vampir Köylü'de kurdu ele veren üç hareket. Bir. Sana hemen hak verir. İki. Oyunu en son verir. Üç. Biri ölünce, en çok o üzülür. Masada bunu yapan biri mi var? Asın. Yanılırsanız, üzülmeyin. Kurt çok sevinir. Bunu, hep kurt çıkan arkadaşına gönder."
- **`reel-evening`:** "Akşam buluşuyorsunuz. Yine herkes telefonuna bakacak. Bari, aynı oyuna baksın. Biri odayı açsın. Herkes katılsın. Rolleri telefon dağıtsın. Biriniz, kurt. Şimdi telefonları bırakın. Birbirinize bakın. Kim yalan söylüyor? Vampir Köylü. Ücretsiz, indirme yok. Bu akşamki gruba gönder."
- **`reel-confession`:** "[whispering] Dün gece, en yakın arkadaşımı yedim. [normal voice] Sabah, en çok ben ağladım. 'Kim yaptı bunu?' dedim. Ve Bora'ya baktım. Herkes Bora'ya baktı. Astık. Köylüymüş. Tüh. Bu gece, sıra Cem'de. [whispering] Ama sen, bir şey duymadın."
- **`reel-hunter`:** "Beni asabilirsiniz. Ama tek gitmem. Ben, Avcıyım. Ölürken, son bir atışım var. Birinizi de yanımda götürürüm. Şimdi iyi düşünün. Hâlâ beni mi asıyorsunuz? [sighs] Peki. Cem. Seni hiç sevmemiştim. Aa! Cem kurtmuş. Rica ederim."
- **`reel-ghost`:** "İlk gece öldün. Telefonu bırakma! Ölülerin kendi sohbeti var. Yaşayanlar göremez. Sen kurdu tahmin et. Onlar, birbirini assın. Bir tek Medyum yazdıklarınızı okur. Ama o da, cevap veremez. Yani kaybetmedin. Sadece, dedikodu grubuna geçtin. Hep ilk ölen arkadaşına gönder."
