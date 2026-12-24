import React, { useEffect, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { ROLES } from '@/config/roles';
import { haptics } from '@/utils/haptics';
import { findHighlight } from '@/utils/highlight';
import { logger } from '@/utils/logger';
import { drawResultCard, ResultCard } from '@/utils/resultCard';

interface ShareResultProps {
  image: string | null;
  title: string;
  subtitle: string;
}

/** Shows the result as a picture that the player can share or save. */
export default function ShareResult({ image, title, subtitle }: ShareResultProps) {
  const { players, nightActions } = useGame();
  const { t } = useTranslation();
  const [picture, setPicture] = useState<{ file: File; url: string } | null>(null);

  const link = (window.location.host + window.location.pathname).replace(/\/$/, '');
  const highlight = findHighlight(players, nightActions);
  const card: ResultCard = {
    image,
    tag: t('gameOver.endedTag'),
    title,
    subtitle,
    highlight: highlight && {
      title: t('resultCard.highlight'),
      text: t(`resultCard.${highlight.key}`, { ...highlight })
    },
    players: players.map(p => {
      const role = ROLES[p.role ?? 'Villager'] ?? ROLES.Villager;
      return { name: p.name, role: t(`roles.${role.id}.name`), image: role.image, team: role.team, isAlive: p.is_alive };
    }),
    appName: t('app.title'),
    link
  };
  // Every poll brings new objects, so compare the content
  const content = JSON.stringify(card);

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

  const button = 'touch-target flex-1 py-3 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors active:scale-[0.98]';

  return (
    <section className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-flat space-y-3">
      <h3 className="font-gothic font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base flex items-center gap-2">
        <Share2 className="w-4 h-4 text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
        <span>{t('resultCard.title')}</span>
      </h3>
      <img
        src={picture.url}
        width={1080}
        height={1350}
        alt={`${title} ${subtitle}`}
        className="w-full max-w-xs h-auto mx-auto rounded-xl border border-surface-border"
      />
      <div className="flex flex-wrap gap-2 max-w-xs mx-auto">
        {canShare && (
          <button type="button" onClick={share} className={`${button} bg-indigo-600 hover:bg-indigo-700 text-white`}>
            <Share2 className="w-4 h-4" aria-hidden="true" />
            {t('resultCard.share')}
          </button>
        )}
        <a
          href={picture.url}
          download={picture.file.name}
          className={`${button} bg-surface-light border border-surface-border hover:border-indigo-500/50 text-slate-700 dark:text-slate-300`}
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          {t('resultCard.save')}
        </a>
      </div>
    </section>
  );
}
