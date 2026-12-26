import { useState } from 'react';
import { useTranslation } from '@/context/LanguageContext';
import { useShareLink } from '@/hooks/useShareLink';
import { haptics } from '@/utils/haptics';
import { appUrl } from '@/utils/joinUrl';
import { Claim, riddleOf, riddleTries, today } from '@/utils/riddle';
import { Choice, Lines } from '@/woodcut/Lines';
import Sheet from '@/woodcut/Sheet';

/** Six people say something after a vote, and only the wolf lies. Everyone gets the same riddle each day, without a server. */
export default function RiddleOfTheDay({ onClose }: { onClose: () => void }) {
  const { t, language } = useTranslation();
  // The page stays on its riddle when midnight passes
  const [{ date, people, wolf }] = useState(() => riddleOf(today()));
  const tries = riddleTries.use();
  const accused = tries.date === date ? tries.accused : [];
  const [chosen, setChosen] = useState<number | null>(null);
  const isSolved = accused.includes(wolf);
  const lastMiss = isSolved ? undefined : accused.at(-1);

  const day = new Date(`${date}T12:00`).toLocaleDateString(language, { day: 'numeric', month: 'long' });
  const result = t('riddle.result', { count: accused.length });
  const link = useShareLink({
    title: t('riddle.title'),
    // Neither a name nor a sentence, so that it does not give the answer away
    text: `${t('riddle.title')}, ${day}\n${'❌'.repeat(Math.max(0, accused.length - 1))}🐺 ${result}`,
    url: `${appUrl()}/?riddle`
  }, true);

  const say = (claim: Claim, speaker: number) => {
    if (!('who' in claim)) return t(`riddle.${claim.kind}`);
    if (claim.who === speaker) return t(`riddle.${claim.kind}Me`);
    return t(`riddle.${claim.kind}`, { name: people[claim.who].name, other: 'other' in claim ? people[claim.other].name : '' });
  };

  const accuse = () => {
    if (chosen === null) return;
    haptics.selection();
    riddleTries.set({ date, accused: [...accused, chosen] });
    setChosen(null);
  };

  return (
    <Sheet
      title={t('riddle.title')}
      onClose={onClose}
      actions={isSolved ? (
        <button type="button" className="woodcut-button" data-main onClick={link.canShare ? link.share : link.copy}>
          {t(link.copied ? 'modals.copied' : 'riddle.share')}
        </button>
      ) : (
        <button type="button" className="woodcut-button" data-main disabled={chosen === null} onClick={accuse}>
          {chosen === null ? t('riddle.choose') : t('riddle.accuse', { name: people[chosen].name })}
        </button>
      )}
    >
      <p className="my-3">{t('riddle.story')} <strong>{t('riddle.rule')}</strong></p>
      <div role="status">
        {isSolved && <p className="my-3"><strong>{t('riddle.solved', { name: people[wolf].name })}</strong> {result} {t('riddle.tomorrow')}</p>}
        {lastMiss !== undefined && <p className="my-3">{t('riddle.missed', { name: people[lastMiss].name })}</p>}
      </div>
      <Lines count={people.length} label={t('riddle.title')}>
        {people.map(({ name, avatar, vote, claim }, person) => {
          const isCleared = isSolved ? person !== wolf : accused.includes(person);
          return (
            <Choice
              key={name}
              head={{ id: name, avatar, is_alive: !accused.includes(person) || person === wolf }}
              label={name}
              isChosen={isSolved ? person === wolf : chosen === person}
              disabled={isSolved || isCleared}
              onChoose={() => {
                haptics.tap();
                setChosen(person);
              }}
            >
              <span className="woodcut-tag">{t('riddle.vote', { name: people[vote].name })}</span>
              <span className="woodcut-claim">{t('riddle.quote', { text: say(claim, person) })}</span>
              {(isSolved || isCleared) && <span className="woodcut-claim"><strong>{t(isCleared ? 'riddle.true' : 'riddle.lie')}</strong></span>}
            </Choice>
          );
        })}
      </Lines>
    </Sheet>
  );
}
