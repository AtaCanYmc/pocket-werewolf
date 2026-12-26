import { useEffect, useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { ROLES } from '@/config/roles';
import { isWolfVictory } from '@/utils/gameEvents';
import { haptics } from '@/utils/haptics';
import { findHighlight } from '@/utils/highlight';
import { logger } from '@/utils/logger';
import { drawResultCard, ResultCard } from '@/utils/resultCard';

interface ShareResultProps {
  title: string;
  subtitle: string;
}

/** Shows the result of a finished game as a picture to share. */
export default function ShareResult({ title, subtitle }: ShareResultProps) {
  const { room, players, nightActions, logs } = useGame();
  const { t } = useTranslation();
  const highlight = findHighlight(players, nightActions, logs);
  return <SharePicture heading={t('resultCard.title')} card={{
    isDark: isWolfVictory(room),
    title,
    subtitle,
    highlight: highlight && {
      title: t('resultCard.highlight'),
      text: t(`resultCard.${highlight.key}`, { ...highlight })
    },
    players: players.map(p => {
      const role = ROLES[p.role ?? 'Villager'] ?? ROLES.Villager;
      return { name: p.name, note: t(`roles.${role.id}.name`), team: p.team ?? role.team, isAlive: p.is_alive };
    })
  }} />;
}

interface SharePictureProps {
  heading: string;
  card: Omit<ResultCard, 'appName' | 'link'>;
}

/** Draws a card as a picture that the player can share or save. */
export function SharePicture({ heading, card }: SharePictureProps) {
  const { t } = useTranslation();
  const [picture, setPicture] = useState<{ file: File; url: string } | null>(null);

  const { title, subtitle } = card;
  const link = (window.location.host + window.location.pathname).replace(/\/$/, '');
  // Every poll brings new objects, so compare the content
  const content = JSON.stringify({ ...card, appName: t('app.title'), link } satisfies ResultCard);

  // Drawn ahead of the tap: iOS opens its share sheet only right after one
  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    drawResultCard(JSON.parse(content))
      .then(blob => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPicture({ file: new File([blob], 'pocket-werewolf.jpg', { type: blob.type }), url });
      })
      .catch((err: unknown) => logger.error('Failed to draw the result card:', err));
    return () => {
      cancelled = true;
      setPicture(null);
      if (url) URL.revokeObjectURL(url);
    };
  }, [content]);

  if (!picture) return null;

  const canShare = Boolean(navigator.canShare?.({ files: [picture.file] }));

  const share = async () => {
    haptics.tap();
    try {
      await navigator.share({ files: [picture.file], text: `${title} https://${link}` });
    } catch (err: unknown) {
      // Closing the share sheet is not an error
      if ((err as Error).name !== 'AbortError') logger.error('Failed to share the result card:', err);
    }
  };

  return (
    <section className="woodcut-result">
      <h3 className="woodcut-subtitle">{heading}</h3>
      <img src={picture.url} width={1080} height={1350} alt={`${title} ${subtitle}`} />
      <div className="woodcut-pair">
        <a href={picture.url} download={picture.file.name} className="woodcut-button">{t('resultCard.save')}</a>
        {canShare && <button type="button" className="woodcut-button" onClick={share}>{t('resultCard.share')}</button>}
      </div>
    </section>
  );
}
