import type { RolePageText } from './index';

const fr: RolePageText = {
  title: '{name} : règles et stratégie | Loup-Garou',
  back: 'Tous les rôles',
  rules: 'Les règles',
  tips: 'Comment jouer ce rôle',
  figures: 'Gagne-t-il souvent ?',
  roles: {
    Werewolf: {
      rules: 'La meute se connaît, écrit la nuit dans sa propre discussion et choisit une seule victime. Le Docteur, le Garde du corps ou la Sorcière peuvent sauver cette victime. La meute gagne dès que les méchants en vie sont aussi nombreux que les autres.',
      tips: ['Parlez autant que les autres le jour. Se taire d’un coup ou se mêler de tout attire l’attention.', 'Choisissez la victime ensemble dans la discussion de nuit. La personne qui en sait le plus n’est pas toujours celle qui parle le plus.', 'Si un autre loup est perdu, ne le défendez pas. Votre vote contre lui vous innocente pour des jours.']
    },
    Villager: {
      rules: 'N’a aucun pouvoir. La nuit, le téléphone affiche un petit calcul, pour que personne ne devine le rôle en voyant qui regarde son écran. Le village gagne quand tous les méchants, et le Tueur en série s’il y en a un, sont morts.',
      tips: ['Retenez qui a voté contre qui. Les loups votent rarement les uns contre les autres.', 'Ne restez pas en silence. Les questions sont votre seule arme.', 'Ne dites pas trop vite que vous êtes simple Villageois. Les loups cherchent les rôles spéciaux, et vous raccourciriez leur liste.']
    },
    Seer: {
      rules: 'Observe chaque nuit une personne en vie et apprend si elle est du côté des loups. Les Sbires et l’Enchanteresse apparaissent aussi comme méchants. Le Loup de l’Ombre, le Bouffon, le Survivant et le Tueur en série, non.',
      tips: ['Ne vous précipitez pas si vous trouvez un loup. En vous dévoilant, vous devenez la cible de la nuit.', 'Pour rester dans l’ombre, donnez une autre raison à vos soupçons.', 'Avec un Loup de l’Ombre dans le jeu, un résultat rassurant n’est pas tout à fait sûr.']
    },
    Doctor: {
      rules: 'Protège chaque nuit une personne contre la meute et le Tueur en série. Ne peut rien contre le poison de la Sorcière. Un réglage de la salle décide si le Docteur peut se protéger.',
      tips: ['La première nuit, personne ne sait rien : vous protéger est raisonnable.', 'Si quelqu’un s’est dit Voyante, les loups iront sans doute là.', 'Après un matin sans mort, ne dites pas tout de suite qui vous avez protégé. Les loups écoutent.']
    },
    Witch: {
      rules: 'Possède deux potions, chacune utilisable une fois par partie. La potion de soin sauve la personne que la meute attaque cette nuit, et le poison tue la personne de son choix. Ni le Docteur ni le Garde du corps ne peuvent arrêter le poison.',
      tips: ['Rien n’oblige à utiliser la potion de soin la première nuit. Elle vaut plus quand une Voyante s’est dévoilée.', 'Utilisez le poison quand vous avez une certitude. Une erreur offre une nuit à la meute.', 'Vous savez que la personne sauvée a été attaquée : c’est une bonne raison de lui faire confiance.']
    },
    Hunter: {
      rules: 'Peut tirer sur une personne en vie s’il est tué la nuit, exécuté ou s’il meurt de chagrin. Il peut aussi ne pas tirer. Une personne en prison cette nuit-là ne risque rien.',
      tips: ['Gardez chaque jour un nom en tête. Quand vient votre tour, il reste peu de temps pour réfléchir.', 'Si le village va vous exécuter, dire que vous êtes le Chasseur change souvent les votes.', 'En cas de doute, ne pas tirer est aussi un choix.']
    },
    Sorceress: {
      rules: 'Observe chaque nuit une personne et apprend si c’est la Voyante. Elle ne connaît pas les loups, et ils ne la connaissent pas. Elle gagne avec eux. La Voyante la voit comme méchante.',
      tips: ['Une fois la Voyante trouvée, donnez un indice le jour. Vous n’avez pas accès à la discussion de nuit.', 'Vous faire passer pour la Voyante fonctionne bien : la vraie devra se manifester.', 'Vous ne connaissez pas la meute, alors réfléchissez avant d’accuser.']
    },
    BlindMinion: {
      rules: 'Ne se réveille pas la nuit, ne connaît pas les loups et leur est inconnu. Il compte pourtant parmi les méchants : tant qu’il vit, le village ne peut pas gagner, et il s’ajoute au nombre des loups. La Voyante le voit comme méchant.',
      tips: ['Déduisez des votes qui pourrait être un loup, puis laissez ces personnes tranquilles.', 'Semez le doute sur celles et ceux à qui le village fait confiance. La confusion vous aide.', 'Être exécuté à la place d’un loup aide aussi : le village perd une journée.']
    },
    KnowingMinion: {
      rules: 'Voit tous les loups à la distribution des rôles, même un Loup Onirique, puis dort la nuit. Les loups ne le connaissent pas. Un Loup Blanc lui apparaît comme un simple Loup-Garou. Tant qu’il vit, le village ne peut pas gagner.',
      tips: ['Ne défendez pas les loups ouvertement. Attirer l’attention sur quelqu’un d’autre suffit.', 'Les loups peuvent vous tuer la nuit. Laissez votre conduite montrer de quel côté vous êtes.', 'Si un loup est perdu, votez contre lui et gagnez la confiance du village.']
    },
    DreamWolf: {
      rules: 'Est méchant, mais dort la nuit et ne connaît pas la meute tant qu’aucun des loups qui chassent n’est mort. Ensuite, il voit la meute et chasse avec elle. D’ici là, la meute ne sait pas qui il est. En mode « Une seule nuit », il ne se réveille jamais.',
      tips: ['Au début, jouer l’innocence est facile, car vous ne savez rien non plus. Profitez-en.', 'Présentez-vous dans la discussion de nuit à votre réveil.', 'La Voyante vous voit comme méchant même endormi. Restez discret les premiers jours.']
    },
    AlphaWolf: {
      rules: 'Chasse avec la meute. Une fois par partie, il peut transformer la victime de la meute en Loup-Garou au lieu de la tuer. La victime perd son ancien rôle et l’apprend à l’aube. Le village voit seulement que personne n’est mort. Si la victime est soignée ou gardée, le pouvoir est conservé. Un Maire qui s’est dévoilé ne peut pas être transformé.',
      tips: ['Utiliser le pouvoir après la perte d’un loup rétablit l’équilibre au plus vite.', 'Transformer une personne en qui le village a confiance sert plus que sa mort.', 'Le jour, parlez d’une nuit sans mort comme d’une réussite du Docteur.']
    },
    WhiteWolf: {
      rules: 'Chasse avec la meute, mais peut aussi tuer un autre loup une nuit sur deux, à partir de la deuxième. Il ne gagne que seul, parmi les deux derniers en vie. Tant qu’il vit, ni le village ni la meute ne peuvent gagner. La meute le prend pour un simple Loup-Garou. Absent du mode « Une seule nuit ».',
      tips: ['N’éliminez pas la meute trop tôt. Vous en avez besoin tant que le village est fort.', 'Le jour, attribuez la mort d’un loup à une Sorcière ou à un Tueur en série.', 'On se cache plus facilement à une grande table.']
    },
    ShadowWolf: {
      rules: 'Chasse avec la meute. La Voyante qui l’observe apprend qu’il n’est pas du côté des loups. Rien d’autre ne change : s’il meurt, la meute a perdu un loup.',
      tips: ['Ne craignez pas la Voyante. « Observez-moi donc » est votre meilleure défense.', 'Tuer aussitôt la Voyante qui vous a innocenté est suspect. Attendez un peu.', 'Parlez pour la meute et soulagez les autres.']
    },
    Jester: {
      rules: 'Gagne seul et met fin à la partie si le village l’exécute par un vote. Toute autre mort ne rapporte rien. La Voyante voit qu’il n’est pas du côté des loups.',
      tips: ['Ne soyez pas trop évident. Personne n’exécute quelqu’un qui le demande.', 'De petites contradictions convainquent plus que de grands aveux.', 'Si vous agacez trop, les loups viendront la nuit, et vous perdrez.']
    },
    Survivor: {
      rules: 'Gagne avec le village ou avec les loups s’il est en vie à la fin. Ne gagne rien si le Bouffon, le Tueur en série ou le Loup Blanc gagne seul. N’empêche pas le village de gagner.',
      tips: ['Ne paraissez une menace pour personne. Les malins meurent la nuit, les silencieux sont exécutés.', 'Regardez quel camp mène et rendez-vous utile.', 'Trouver le Tueur en série compte aussi pour vous : s’il gagne, vous perdez.']
    },
    SerialKiller: {
      rules: 'Tue une personne chaque nuit, en plus de la victime de la meute. Le Docteur et le Garde du corps peuvent l’arrêter. Il gagne seul parmi les deux derniers en vie, et aucun camp ne peut gagner avant. La Voyante ne le voit pas comme méchant. Absent du mode « Une seule nuit ».',
      tips: ['Aidez le village à trouver les loups. Le jour, jouez un bon Villageois.', 'Deux morts en une nuit révèlent que vous existez, mais pas votre nom. Gardez-le ainsi.', 'Vers la fin, les loups sont plus dangereux pour vous que le village.']
    },
    Bodyguard: {
      rules: 'Garde chaque nuit une autre personne. Si la meute ou le Tueur en série l’attaque, le Garde du corps meurt à sa place. Si le Docteur soigne l’un des deux, personne ne meurt. Ne peut rien contre le poison.',
      tips: ['Gardez quelqu’un qui en vaut la peine. Une Voyante dévoilée est un bon choix.', 'La première nuit, vous n’avez aucun indice, et la perte peut être lourde.', 'Si vous dites que vous êtes le Garde du corps, les loups devineront qui vous gardez.']
    },
    Jailer: {
      rules: 'Choisit, le jour ou pendant le vote, une personne qui passera la nuit en prison. Elle ne peut rien faire et ne peut pas être tuée, sauf par le chagrin. Elle n’apprend pas qui est le Geôlier. Personne n’est enfermé deux nuits de suite. Absent du mode « Une seule nuit ».',
      tips: ['Enfermez votre suspect. Si personne ne meurt cette nuit-là, vous tenez un bon indice.', 'La prison protège une Voyante dévoilée, mais elle ne peut observer personne cette nuit-là.', 'Si vous mourez avant la nuit, personne ne va en prison. Restez discret.']
    },
    Mayor: {
      rules: 'Peut se dévoiler une fois, le jour. Tout le monde le connaît alors, et son vote comme son abstention comptent double. Le Loup Alpha ne peut plus le transformer.',
      tips: ['Attendez un vote qui compte. Si vous vous dévoilez tôt, vous serez la cible de la nuit.', 'C’est plus sûr avec un Docteur ou un Garde du corps dans la partie.', 'Plus le village rétrécit, plus deux voix pèsent.']
    },
    Medium: {
      rules: 'Lit ce que les morts s’écrivent, mais ne peut pas leur répondre. Les bots morts n’écrivent pas : ce rôle demande des humains à la table.',
      tips: ['Présentez ce que savent les morts comme votre intuition, sinon les loups viendront pour vous.', 'Les loups morts écrivent aussi et peuvent vous tromper. Ne vous fiez pas à une seule voix.', 'Avant la partie, rappelez à la table que les morts doivent écrire ce qu’ils savent.']
    },
    Cupid: {
      rules: 'Unit deux personnes en vie la première nuit, et peut être l’une d’elles. Les amoureux l’apprennent à l’aube, sans connaître le rôle de l’autre. Si l’un meurt, l’autre meurt aussi. Chacun gagne et perd toujours avec son propre camp.',
      tips: ['Vous unir vous-même est risqué : si l’autre est exécuté, vous partez aussi.', 'Regardez qui défend qui. Les amoureux se protègent sans s’en rendre compte.', 'Deux rôles forts peuvent partir avec une seule mort. Unir des personnes discrètes coûte moins au village.']
    }
  }
};

export default fr;
