import { ReactNode } from 'react';
import Modal from '@/components/common/Modal';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Buttons above the one that closes the page */
  actions?: ReactNode;
}

/** A page laid over the current one, in the same light. */
export default function Sheet({ title, onClose, children, actions }: SheetProps) {
  const { error } = useGame();
  const { t } = useTranslation();
  return (
    <Modal label={title} onClose={onClose}>
      <div className="woodcut-sheet">
        <div className="woodcut-body">
          <h2 className="woodcut-title">{title}</h2>
          {/* The usual notice would be hidden behind the dialog */}
          {error && <p role="alert" className="woodcut-notice">{error}</p>}
          {children}
        </div>
        <div className="woodcut-actions">
          {actions}
          <button type="button" className="woodcut-button" onClick={onClose}>{t('modals.close')}</button>
        </div>
      </div>
    </Modal>
  );
}
