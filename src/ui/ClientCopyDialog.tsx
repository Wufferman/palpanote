import { useState } from 'react';
import type { Client } from '../domain/types';
import { formatDate } from '../i18n';
import { useUi } from './context';
import { Dialog } from './Dialog';
import { browserExportContext } from './exportContext';
import { savePdf } from './save';

export function ClientCopyDialog({ client, onClose }: { client: Client; onClose: () => void }) {
  const { t, locale, brand } = useUi();
  const latest = client.sessions.at(-1);
  const [selected, setSelected] = useState<string[]>(latest ? [latest.id] : []);
  const [phase, setPhase] = useState<'select' | 'working' | 'done' | 'failed'>('select');

  async function create() {
    setPhase('working');
    try {
      const ctx = await browserExportContext(brand, t, locale);
      const sessions = client.sessions.filter((s) => selected.includes(s.id));
      const { bytes, filename } = await ctx.mod.exportClientCopy(client, sessions, ctx);
      const outcome = await savePdf(bytes, filename);
      setPhase(outcome === 'cancelled' ? 'select' : 'done');
    } catch {
      setPhase('failed');
    }
  }

  return (
    <Dialog open title={t('copy.title')} onClose={onClose} closable={phase !== 'working'}>
      <div data-testid="copy-dialog">
        <p className="help">{t('copy.help')}</p>
        {phase === 'select' && (
          <>
            <fieldset className="copy-list">
              <legend>{t('copy.select')}</legend>
              {[...client.sessions].reverse().map((s) => (
                <label key={s.id} className="check">
                  <input
                    type="checkbox"
                    checked={selected.includes(s.id)}
                    onChange={(e) => setSelected(e.target.checked ? [...selected, s.id] : selected.filter((id) => id !== s.id))}
                    data-testid="copy-session"
                  />
                  {formatDate(s.date, locale)} {s.reasonForVisit ? `· ${shorten(s.reasonForVisit, 60)}` : ''}
                </label>
              ))}
            </fieldset>
            {selected.length === 0 && <p className="notice">{t('copy.none')}</p>}
            <div className="btn-row">
              <button type="button" className="btn" onClick={onClose}>
                {t('export.cancel')}
              </button>
              <button type="button" className="btn btn-primary" disabled={selected.length === 0} onClick={() => void create()} data-testid="copy-create">
                {t('copy.create')}
              </button>
            </div>
          </>
        )}
        {phase === 'working' && (
          <p role="status" className="notice">
            {t('export.generating')}
          </p>
        )}
        {phase === 'failed' && (
          <p className="error-box" role="alert">
            {t('export.error')}
          </p>
        )}
        {phase === 'done' && (
          <>
            <p className="notice">{t('export.reminderDelete')}</p>
            <div className="btn-row">
              <button type="button" className="btn btn-primary" onClick={onClose}>
                {t('export.close')}
              </button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}

/** Shortens text at a word boundary and marks the cut with an ellipsis. */
export function shorten(text: string, max: number): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, '')}…`;
}
