import { websiteUrl } from '@/config/website';
import { useTranslation } from '@/context/LanguageContext';

/** Belongs at every field for a person's name: they have to learn what is kept before they type it. */
export default function PrivacyLink() {
  const { t, language } = useTranslation();
  return (
    <a
      href={websiteUrl(language, 'privacy')}
      target="_blank"
      rel="noopener noreferrer"
      className="touch-target inline-flex items-center underline underline-offset-4 text-base"
    >
      {t('home.privacyNotice')}
    </a>
  );
}
