import type { Session } from '../domain/types';
import { formatDate } from '../i18n';
import { usePref } from '../state/prefs';
import { useUi } from './context';

/**
 * What was written at the previous session, next to today's form: the plan
 * first, because that is what today starts from. Restates the record only.
 */
export function LastTime({ session, onOpen }: { session: Session; onOpen: () => void }) {
  const { t, locale } = useUi();
  const [open, setOpen] = usePref('lastTimeOpen', true);
  const parts = [
    [t('session.plan'), session.plan],
    [t('session.clientResponse'), session.clientResponse],
    [t('session.treatmentNotes'), session.treatmentNotes],
    // Addenda correct the text above, so they are never left out.
    [t('session.addenda'), session.addenda.map((a) => a.text).join('\n')],
  ].filter((part): part is [string, string] => part[1]!.trim() !== '');
  return (
    <details className="options last-time" open={open} onToggle={(e) => setOpen(e.currentTarget.open)} data-testid="last-time">
      <summary>{t('last.title', { date: formatDate(session.date, locale) })}</summary>
      {parts.length === 0 ? (
        <p className="help">{t('last.empty')}</p>
      ) : (
        <div className="last-time-body" role="region" aria-label={t('last.title', { date: formatDate(session.date, locale) })} tabIndex={0}>
          {parts.map(([label, text]) => (
            <div key={label}>
              <div className="ro-label">{label}</div>
              <div className="ro-value">{text}</div>
            </div>
          ))}
        </div>
      )}
      <button type="button" className="btn btn-small" onClick={onOpen} data-testid="last-time-open">
        {t('last.open')}
      </button>
    </details>
  );
}
