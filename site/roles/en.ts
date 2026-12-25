import type { RolePageText } from './index';

const en: RolePageText = {
  title: '{name}: rules and strategy | Werewolf (Mafia)',
  back: 'All roles',
  rules: 'The rules',
  tips: 'How to play it',
  figures: 'How often does it win?',
  roles: {
    Werewolf: {
      rules: 'The pack knows each other, writes in a chat of its own at night and agrees on one victim. The Doctor, the Bodyguard or the Witch can save that victim. The pack wins once the living evil players match everyone else in number.',
      tips: ['Talk as much as everyone else by day. Players who go quiet or meddle in everything stand out.', 'Choose the victim together in the night chat. Whoever knows most is not always whoever talks most.', 'If a packmate cannot be saved, do not defend them. Your vote against them clears you for days.']
    },
    Villager: {
      rules: 'Has no special ability. At night the phone shows a small sum, so that nobody can read the role from who is looking at a screen. The village wins when every evil player and any Serial Killer is dead.',
      tips: ['Remember who voted for whom. Wolves rarely vote for each other.', 'Do not stay silent. Questions are the only weapon a Villager has.', 'Do not rush to say that you are a Villager. The wolves are looking for special roles, and you would shorten their list.']
    },
    Seer: {
      rules: 'Looks at one living player each night and learns whether they are on the side of the wolves. The minions and the Sorceress show as evil too. The Shadow Wolf, the Jester, the Survivor and the Serial Killer do not.',
      tips: ['Do not rush when you find a wolf. Once you come forward, you are the target of the night.', 'If you want to stay hidden, give another reason for your suspicion.', 'With a Shadow Wolf in the deck, do not fully trust a harmless result.']
    },
    Doctor: {
      rules: 'Protects one player each night from the pack and the Serial Killer. Cannot do anything about the Witch’s poison. A setting of the room decides whether Doctors may protect themselves.',
      tips: ['Nobody knows anything in the first night, so protecting yourself is reasonable.', 'If someone has claimed to be the Seer, the wolves will most likely go there.', 'After a morning without a death, do not say at once whom you protected. The wolves are listening.']
    },
    Witch: {
      rules: 'Has two potions, each for one use per game. The healing potion saves whomever the pack attacks that night, and the poison kills anyone she chooses. Neither the Doctor nor the Bodyguard can stop the poison.',
      tips: ['You do not have to spend the healing potion in the first night. It is worth more once a Seer has come forward.', 'Use the poison when you are sure. A wrong victim gives the pack a free night.', 'You know that the player you saved was attacked, which is a good reason to trust them.']
    },
    Hunter: {
      rules: 'May shoot one living player after being killed at night, executed or dying of a broken heart. Can also hold fire. The shot does nothing to a player who is in jail that night.',
      tips: ['Keep one name in mind every day. When your turn comes, there is little time to think.', 'If the village is about to execute you, saying that you are the Hunter often changes the votes.', 'If you are not sure, not shooting is an option too.']
    },
    Sorceress: {
      rules: 'Looks at one player each night and learns whether they are the Seer. Does not know who the wolves are, and they do not know her. Wins with the wolves. A Seer who looks at her sees evil.',
      tips: ['When you have found the Seer, hint at it by day. You cannot join the night chat.', 'Claiming to be the Seer works well: it makes the real one speak up.', 'You do not know the pack, so be careful whom you accuse.']
    },
    BlindMinion: {
      rules: 'Does not wake at night, does not know the wolves and is unknown to them. Still counts as evil: the village cannot win while the minion lives, and the minion adds to the number of the wolves. A Seer sees evil.',
      tips: ['Work out from the votes who might be a wolf, then leave them alone.', 'Spread doubt about the people the village trusts. Confusion helps you.', 'Being executed in place of a wolf helps too: the village loses a day.']
    },
    KnowingMinion: {
      rules: 'Sees every wolf when the roles are dealt, including a Dream Wolf, and then sleeps at night. The wolves do not know the minion. A White Wolf looks like an ordinary Werewolf. The village cannot win while the minion lives.',
      tips: ['Do not defend the wolves openly. Drawing attention to someone else is enough.', 'The wolves may kill you at night. Let your behavior show whose side you are on.', 'If a wolf cannot be saved, vote for them and earn the trust of the village.']
    },
    DreamWolf: {
      rules: 'Is evil, but sleeps at night and does not know the pack until one of the hunting wolves dies. Then the Dream Wolf sees the pack and hunts with it. Until then the pack does not know who it is. In One Night it never wakes.',
      tips: ['Playing the villager is easy at first, because you know nothing either. Use that.', 'Introduce yourself in the night chat when you wake.', 'A Seer sees evil even while you sleep. Do not stand out in the first days.']
    },
    AlphaWolf: {
      rules: 'Hunts with the pack. Once per game, can turn the victim of the pack into a Werewolf instead of killing them. The victim loses their old role and learns it at dawn. The village only sees that nobody died. If the victim is healed or guarded, the ability is kept. A Mayor who has come forward cannot be turned.',
      tips: ['Using the ability after the pack has lost a wolf restores the balance fastest.', 'Turning someone the village trusts helps you more than their death would.', 'By day, talk about a night without a death as if the Doctor had done it.']
    },
    WhiteWolf: {
      rules: 'Hunts with the pack, but can also kill another wolf every second night, starting with the second. Wins only alone, as one of the last two alive. While the White Wolf lives, neither the village nor the pack can win. The pack takes it for an ordinary Werewolf. Not available in One Night.',
      tips: ['Do not finish off the pack early. You need it while the village is strong.', 'By day, blame a dead wolf on a Witch or a Serial Killer.', 'It is easier to hide at a large table.']
    },
    ShadowWolf: {
      rules: 'Hunts with the pack. A Seer who looks at the Shadow Wolf is told that it is not on the side of the wolves. Nothing else is different: when it dies, the pack has lost a wolf.',
      tips: ['Do not fear the Seer. “Look at me, then” is your best defense.', 'Killing the Seer who cleared you at once is suspicious, so wait a little.', 'Do the talking for the pack and take the pressure off the others.']
    },
    Jester: {
      rules: 'Wins alone, and ends the game, when executed by the vote of the village. Dying in any other way wins nothing. A Seer sees that the Jester is not on the side of the wolves.',
      tips: ['Do not make it obvious. Nobody executes a player who asks for it.', 'Small contradictions convince more than big confessions.', 'If you are too annoying, the wolves come at night, and you lose.']
    },
    Survivor: {
      rules: 'Wins along with the village or the wolves by being alive at the end of the game. Wins nothing when the Jester, the Serial Killer or the White Wolf wins alone. Does not keep the village from winning.',
      tips: ['Do not look like a threat to anyone. The clever die at night, and the silent get executed.', 'Watch which side is ahead and make yourself useful to it.', 'Finding the Serial Killer matters to you too: you lose if they win.']
    },
    SerialKiller: {
      rules: 'Kills one player each night, besides the victim of the pack. The Doctor and the Bodyguard can stop it. Wins alone as one of the last two alive, and neither side can win before that. A Seer does not see evil. Not available in One Night.',
      tips: ['Help the village find the wolves. By day, play a good villager.', 'Two deaths in one night give you away. The village then knows that you exist, but not your name. Keep it that way.', 'Toward the end, the wolves are more dangerous to you than the village.']
    },
    Bodyguard: {
      rules: 'Guards one other player each night. If the pack or the Serial Killer attacks that player, the Bodyguard dies instead. If the Doctor heals either of them, nobody dies. Cannot stop poison.',
      tips: ['Guard someone worth dying for. A Seer who has come forward is a good choice.', 'In the first night you have nothing to go by, and the loss can be big.', 'If you say that you are the Bodyguard, the wolves will guess whom you guard.']
    },
    Jailer: {
      rules: 'Chooses a player during the day or the vote, who spends the night in jail. The prisoner can do nothing and cannot be killed, except by a broken heart. They do not learn who the Jailer is. Nobody can be held two nights in a row. Not available in One Night.',
      tips: ['Lock up your suspect. If nobody dies that night, you have a good clue.', 'Jail protects a Seer who has come forward, but they cannot look at anyone that night.', 'If you die before the night, nobody goes to jail. Stay out of the spotlight.']
    },
    Mayor: {
      rules: 'Can come forward once, during the day. From then on everyone knows the Mayor, whose vote and pass count twice. After that an Alpha Wolf cannot turn them.',
      tips: ['Wait for a vote that matters. If you come forward early, you are the target of the night.', 'It is safer with a Doctor or a Bodyguard in the game.', 'Two votes are worth more the smaller the village gets.']
    },
    Medium: {
      rules: 'Reads what the dead write to each other, but cannot answer them. Dead bots do not write, so the role needs people at the table.',
      tips: ['Present what the dead know as your own hunch, or the wolves will come for you.', 'Dead wolves write too and may fool you. Do not rely on one voice.', 'Remind the table before the game that the dead should write down what they know.']
    },
    Cupid: {
      rules: 'Links two living players in the first night, and may be one of them. The lovers learn it at dawn, but not each other’s role. When one dies, the other dies too. Lovers still win and lose with their own side.',
      tips: ['Linking yourself is risky: if your lover is executed, you go too.', 'Watch who defends whom. Lovers protect each other without noticing.', 'Two strong roles can go with one death, so linking quiet players costs the village less.']
    }
  }
};

export default en;
