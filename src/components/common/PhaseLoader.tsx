import { ReactNode } from 'react';
import { useTranslation } from '@/context/LanguageContext';

interface PhaseLoaderProps {
  label?: string;
  children?: ReactNode;
}

export default function PhaseLoader({ label, children }: PhaseLoaderProps) {
  const { t } = useTranslation();
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 p-5 text-center">
      <p role="status">{label ?? t('connection.loading')}</p>
      {children}
    </div>
  );
}
