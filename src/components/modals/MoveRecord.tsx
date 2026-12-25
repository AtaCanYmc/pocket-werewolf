import { FormEvent, useState } from 'react';
import { useTranslation } from '@/context/LanguageContext';
import { offerRecord, takeRecord } from '@/services/recordService';
import { formatErrorMessage, translateError } from '@/utils/errors';
import { playerStats } from '@/utils/playerStats';

/** Takes the record to another device with a short code, without an account. */
export default function MoveRecord() {
  const { t } = useTranslation();
  const stats = playerStats.use();
  const [offered, setOffered] = useState<string | null>(null);
  const [code, setCode] = useState<string>('');
  const [notice, setNotice] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState<boolean>(false);

  const run = async (action: () => Promise<void>) => {
    setIsBusy(true);
    setNotice(null);
    try {
      await action();
    } catch (err: unknown) {
      setNotice(translateError(formatErrorMessage(err), t));
    }
    setIsBusy(false);
  };

  const offer = () => run(async () => setOffered(await offerRecord(stats)));

  const take = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const found = await takeRecord(code);
      if (!found) {
        setNotice(t('stats.codeUnknown'));
        return;
      }
      if (stats.played > 0 && !window.confirm(t('stats.replaceConfirm', { here: stats.played, there: found.played }))) return;
      playerStats.replace(found);
      setCode('');
      setOffered(null);
      setNotice(t('stats.moved'));
    });
  };

  return (
    <section>
      <h3 className="woodcut-subtitle">{t('stats.moveTitle')}</h3>
      <div className="woodcut-form">
        {stats.played > 0 && (
          <>
            <p>{t('stats.offerHint')}</p>
            {offered && (
              <p role="status" className="woodcut-record-code">
                {offered.slice(0, 4)} {offered.slice(4)}
              </p>
            )}
            <button type="button" className="woodcut-button" disabled={isBusy} onClick={offer}>
              {t(offered ? 'stats.newCode' : 'stats.getCode')}
            </button>
          </>
        )}
      </div>
      <form className="woodcut-form" onSubmit={take}>
        <label htmlFor="record-code">{t('stats.takeLabel')}</label>
        <input
          id="record-code"
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          maxLength={12}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck="false"
          className="woodcut-input text-center"
        />
        <button type="submit" className="woodcut-button" disabled={isBusy || !code.trim()}>{t('stats.takeBtn')}</button>
        {notice && <p role="alert" className="font-bold">{notice}</p>}
      </form>
    </section>
  );
}
