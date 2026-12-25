import type { RolePageText } from './index';

const tr: RolePageText = {
  title: '{name}: kuralları ve taktikleri | Kurtadam (Vampir Köylü)',
  back: 'Bütün roller',
  rules: 'Kurallar',
  tips: 'Nasıl oynanır?',
  figures: 'Ne sıklıkla kazanır?',
  roles: {
    Werewolf: {
      rules: 'Sürü birbirini tanır, gece kendi sohbetinde yazışır ve tek bir kurban seçer. Doktor, Muhafız veya Cadı o kurbanı kurtarabilir. Yaşayan kötüler geri kalanlara sayıca yetişince sürü kazanır.',
      tips: ['Gündüz herkes kadar konuş. Birden susan veya her şeye karışan oyuncu dikkat çeker.', 'Kurbanı gece sohbetinde birlikte seçin. En çok şey bilen kişi, en çok konuşan kişi olmayabilir.', 'Arkadaşın kurtulamayacak durumdaysa onu savunma. Ona verdiğin oy seni günlerce temize çıkarır.']
    },
    Villager: {
      rules: 'Özel bir yeteneği yoktur. Gece telefonunda küçük bir toplama yapar, böylece kimse ekranına bakanlardan rolünü anlayamaz. Köy, bütün kötüler ve varsa Seri Katil ölünce kazanır.',
      tips: ['Kimin kime oy verdiğini aklında tut. Kurtlar birbirine nadiren oy verir.', 'Sessiz kalma. Köylünün tek silahı sorduğu sorulardır.', 'Köylü olduğunu hemen söyleme. Kurtlar özel rolleri arıyor, eleyecekleri isimleri onlara verme.']
    },
    Seer: {
      rules: 'Her gece yaşayan bir oyuncuya bakar ve onun kurtların tarafında olup olmadığını öğrenir. Minyonlar ve Büyücü de kötü görünür. Gölge Kurt, Soytarı, Hayatta Kalan ve Seri Katil ise kötü görünmez.',
      tips: ['Bir kurt bulduğunda acele etme. Kendini açıklarsan o gece hedef olursun.', 'Gizli kalacaksan şüpheni başka bir gerekçeyle anlat.', 'Destede Gölge Kurt varsa “kötü değil” sonucuna tam güvenme.']
    },
    Doctor: {
      rules: 'Her gece bir oyuncuyu sürünün ve Seri Katil’in saldırısından korur. Cadı’nın zehrine karşı bir şey yapamaz. Kendini koruyup koruyamayacağını oda ayarı belirler.',
      tips: ['İlk gece kimse bir şey bilmez, kendini korumak makul bir seçimdir.', 'Birisi Gözcü olduğunu söylediyse kurtlar büyük olasılıkla ona gider.', 'Kimsenin ölmediği bir sabah kimi koruduğunu hemen söyleme, kurtlar da dinliyor.']
    },
    Witch: {
      rules: 'İki iksiri vardır, her biri oyunda bir kez kullanılır. Kurtarma iksiri sürünün o gece saldırdığı kişiyi yaşatır, zehir ise istediği birini öldürür. Zehre karşı Doktor da Muhafız da bir şey yapamaz.',
      tips: ['Kurtarma iksirini ilk gece harcamak zorunda değilsin. Bir Gözcü ortaya çıktığında daha değerlidir.', 'Zehri emin olunca kullan. Yanlış kişi ölürse sürü bir gece kazanmış olur.', 'Kurtardığın kişinin saldırıya uğradığını biliyorsun, ona güvenmek için iyi bir nedenin var.']
    },
    Hunter: {
      rules: 'Gece öldürülürse, asılırsa veya kalp kırıklığından ölürse yaşayan birini vurabilir. İsterse ateş etmez. O gece hapiste olan oyuncuya ise mermisi işlemez.',
      tips: ['Her gün aklında tek bir isim olsun. Sıra sana geldiğinde düşünecek vaktin az.', 'Köy seni asmak üzereyse Avcı olduğunu söylemek çoğu zaman oyları değiştirir.', 'Emin değilsen ateş etmemek de bir seçenektir.']
    },
    Sorceress: {
      rules: 'Her gece bir oyuncuya bakar ve onun Gözcü olup olmadığını öğrenir. Kurtların kim olduğunu bilmez, kurtlar da onu bilmez. Kurtlarla birlikte kazanır. Gözcü ona bakarsa kötü görünür.',
      tips: ['Gözcü’yü bulunca kurtlara gündüz konuşmasında ipucu ver. Gece sohbetine giremezsin.', 'Gözcü olduğunu iddia etmek işe yarar: gerçeğinin sesini çıkarmasını sağlar.', 'Sürüyü bilmediğin için kime saldırdığına dikkat et.']
    },
    BlindMinion: {
      rules: 'Gece uyanmaz, kurtları bilmez ve kurtlar da onu bilmez. Yine de kötü taraftadır: yaşadığı sürece köy kazanamaz ve sayıca kurtlardan sayılır. Gözcü ona bakarsa kötü görünür.',
      tips: ['Kimlerin kurt olabileceğini oylardan çıkarmaya çalış, sonra onları rahat bırak.', 'Köyün güvendiği kişiler hakkında şüphe yay. Kargaşa senin işine gelir.', 'Kurtların yerine asılmak da işe yarar: köy bir gün kaybeder.']
    },
    KnowingMinion: {
      rules: 'Roller dağıtılırken Rüya Kurdu dahil bütün kurtları görür, sonra gece uyanmaz. Kurtlar onun kim olduğunu bilmez. Beyaz Kurt’u sıradan bir Kurtadam olarak görür. Yaşadığı sürece köy kazanamaz.',
      tips: ['Kurtları açıkça savunma. Köyün dikkatini başka birine çekmen yeter.', 'Kurtlar seni gece öldürebilir. Davranışınla kimden yana olduğunu sezdir.', 'Bir kurt kurtulamayacaksa ona oy ver, köy sana güvensin.']
    },
    DreamWolf: {
      rules: 'Kötü taraftadır ama avlanan kurtlardan biri ölene kadar gece uyur ve sürüyü bilmez. İlk kurt ölünce sürüyü görür ve onlarla avlanmaya başlar. Sürü o zamana dek onun kim olduğunu bilmez. Tek Gece’de hiç uyanmaz.',
      tips: ['Başta köylü gibi davranmak kolay, çünkü sen de bir şey bilmiyorsun. Bundan yararlan.', 'Uyandığında gece sohbetinde kendini tanıt.', 'Gözcü seni uyurken de kötü görür. İlk günlerde göze batma.']
    },
    AlphaWolf: {
      rules: 'Sürüyle avlanır. Oyunda bir kez, sürünün kurbanını öldürmek yerine Kurtadam’a dönüştürebilir. Kurban eski rolünü kaybeder ve bunu şafakta öğrenir. Köy yalnızca kimsenin ölmediğini görür. Kurban kurtarılır veya korunursa hak kaybolmaz. Kimliğini açıklamış Muhtar dönüştürülemez.',
      tips: ['Hakkını, sürü bir kurt kaybettikten sonra kullanmak dengeyi en hızlı düzeltir.', 'Köyün güvendiği birini dönüştürmek, ölmesinden daha çok işine yarar.', 'Ölümsüz bir geceyi gündüz Doktor’un başarısı gibi anlat.']
    },
    WhiteWolf: {
      rules: 'Sürüyle avlanır, ama ikinci geceden başlayarak iki gecede bir başka bir kurdu da öldürebilir. Yalnızca son iki kişiden biri olarak, tek başına kazanır. O yaşarken ne köy ne sürü kazanabilir. Sürü onu sıradan bir Kurtadam sanır. Tek Gece’de yoktur.',
      tips: ['Sürüyü erken bitirme. Köy güçlüyken onlara ihtiyacın var.', 'Ölen kurdun suçunu gündüz bir Cadı’ya veya Seri Katil’e yükle.', 'Kalabalık masalarda daha rahat gizlenirsin.']
    },
    ShadowWolf: {
      rules: 'Sürüyle birlikte avlanır. Gözcü ona baktığında kurtların tarafında olmadığını görür. Başka hiçbir farkı yoktur: asıldığında veya öldüğünde sürü bir kurt kaybeder.',
      tips: ['Gözcü’nün sana bakmasından korkma. “Bana baksın” demek en iyi savunmandır.', 'Seni temize çıkaran Gözcü’yü hemen öldürmek dikkat çeker, biraz bekle.', 'Sürünün en rahat konuşanı sen ol, ötekilerin yükünü hafiflet.']
    },
    Jester: {
      rules: 'Köyün oylamasıyla asılırsa oyunu tek başına kazanır ve oyun biter. Başka türlü ölürse hiçbir şey kazanmaz. Gözcü ona bakarsa kurtların tarafında olmadığını görür.',
      tips: ['Fazla açık oynama. “Beni asın” diyen birini kimse asmaz.', 'Küçük çelişkiler büyük itiraflardan daha inandırıcıdır.', 'Çok sinir bozucu olursan kurtlar gece gelir, o zaman kaybedersin.']
    },
    Survivor: {
      rules: 'Oyun bittiğinde yaşıyorsa kazanan tarafla, yani köyle veya kurtlarla birlikte kazanır. Soytarı, Seri Katil veya Beyaz Kurt tek başına kazanırsa o kazanamaz. Köyün kazanmasını engellemez.',
      tips: ['Kimseye tehdit gibi görünme. Fazla akıllı görünen gece ölür, fazla sessiz kalan asılır.', 'Hangi tarafın önde olduğunu izle ve o tarafa yararlı ol.', 'Seri Katil’i bulmak senin için de önemli: o kazanırsa sen kaybedersin.']
    },
    SerialKiller: {
      rules: 'Her gece sürünün kurbanından ayrı olarak birini öldürür. Doktor ve Muhafız onu durdurabilir. Son iki kişiden biri olursa tek başına kazanır. O yaşarken ne köy ne kurtlar kazanabilir. Gözcü onu kötü görmez. Tek Gece’de yoktur.',
      tips: ['Kurtları köye buldurmaya çalış. Gündüz iyi bir köylü gibi oyna.', 'Bir gecede iki ölüm seni ele verir. Köy senin varlığını bilir ama adını bilmez, öyle kalsın.', 'Sona doğru kurtlar senin için köyden daha tehlikelidir.']
    },
    Bodyguard: {
      rules: 'Her gece kendisi dışında bir oyuncuyu korur. Sürü veya Seri Katil o oyuncuya saldırırsa onun yerine Muhafız ölür. Doktor ikisinden birini iyileştirirse kimse ölmez. Zehri durduramaz.',
      tips: ['Ölmeye değecek birini koru. Kendini açıklamış bir Gözcü iyi bir seçimdir.', 'İlk gece kimi koruduğunun bir dayanağı yoktur, kaybın büyük olabilir.', 'Muhafız olduğunu söylersen kurtlar koruduğun kişiyi tahmin eder.']
    },
    Jailer: {
      rules: 'Gündüz veya oylama sırasında birini seçer, o kişi geceyi hapiste geçirir. Mahkûm hiçbir şey yapamaz ve öldürülemez, yalnız kalp kırıklığından ölebilir. Gardiyan’ın kim olduğunu öğrenmez. Aynı kişi iki gece üst üste tutulamaz. Tek Gece’de yoktur.',
      tips: ['Şüphelini hapset. O gece kimse ölmezse elinde iyi bir ipucu olur.', 'Gözcü ortaya çıktıysa hapis onu korur, ama o gece kimseye bakamaz.', 'Geceden önce ölürsen kimse hapse girmez, dikkat çekme.']
    },
    Mayor: {
      rules: 'Gündüz bir kez kimliğini açıklayabilir. O andan sonra herkes onu tanır, oyu ve pası iki sayılır. Açıkladıktan sonra Alfa Kurt onu dönüştüremez.',
      tips: ['Açıklamak için kritik bir oylamayı bekle. Erken açıklarsan o gece hedef olursun.', 'Doktor veya Muhafız oyundaysa açıklamak daha güvenlidir.', 'Köy sayıca azaldıkça iki oyun değeri artar.']
    },
    Medium: {
      rules: 'Ölülerin birbirine yazdıklarını okur, ama onlara cevap veremez. Ölen botlar yazmaz, bu yüzden insanlarla oynanan masalarda anlamlıdır.',
      tips: ['Ölülerin bildiğini kendi sezgin gibi anlat, yoksa kurtlar sana gelir.', 'Ölen kurtlar da yazar ve seni kandırabilir. Tek kişiye güvenme.', 'Oyundan önce masaya hatırlat: ölüler bildiklerini yazsın.']
    },
    Cupid: {
      rules: 'İlk gece yaşayan iki kişiyi birbirine bağlar, biri kendisi olabilir. Âşıklar bunu şafakta öğrenir ama birbirinin rolünü bilmez. Biri ölürse öteki de ölür. Âşıklar yine kendi taraflarıyla kazanır ve kaybeder.',
      tips: ['Kendini bağlamak riskli: sevgilin asılırsa sen de gidersin.', 'Kimin kimi savunduğunu izle. Âşıklar farkında olmadan birbirini korur.', 'İki güçlü rol tek ölümle gidebilir, sessiz oyuncuları bağlamak köyü daha az yorar.']
    }
  }
};

export default tr;
