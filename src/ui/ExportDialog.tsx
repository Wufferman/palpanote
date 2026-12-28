import { useState } from 'react';
import type { Client, HistoryDocument } from '../domain/types';
import { useUi } from './context';
import { Dialog } from './Dialog';
import { browserExportContext } from './exportContext';
import { canSharePdf, savePdf, sharePdf } from './save';
import { needlesMismatch } from './SessionForm';

type Phase =
  | { kind: 'confirm' }
  | { kind: 'working'; step: 'generating' | 'verifying' }
  | { kind: 'ready'; bytes: Uint8Array; filename: string; document: HistoryDocument }
  | { kind: 'ask'; bytes: Uint8Array; filename: string; document: HistoryDocument }
  | { kind: 'done'; filename: string; via: 'save' | 'share' }
  | { kind: 'failed'; verify: boolean };

interface Props {
  client: Client;
  nextVersion: number;
  onExported: (doc: HistoryDocument) => void;
  onClose: () => void;
  /** Closes the client after a successful export (the default next step). */
  onCloseClient: () => void;
}

export function ExportDialog({ client, nextVersion, onExported, onClose, onCloseClient }: Props) {
  const { t, locale, brand } = useUi();
  const [phase, setPhase] = useState<Phase>({ kind: 'confirm' });
  const [needlesOk, setNeedlesOk] = useState(false);
  const latest = client.sessions.at(-1);
  const mismatch = latest ? needlesMismatch(latest) : false;
  const [canShare] = useState(canSharePdf);
  const [shareFailed, setShareFailed] = useState(false);

  async function create() {
    setPhase({ kind: 'working', step: 'generating' });
    try {
      const ctx = await browserExportContext(brand, t, locale);
      setPhase({ kind: 'working', step: 'verifying' });
      const result = await ctx.mod.exportRecord(client, nextVersion, ctx);
      setPhase({ kind: 'ready', ...result });
    } catch (e) {
      setPhase({ kind: 'failed', verify: e instanceof Error && e.name === 'VerificationError' });
    }
  }

  async function save(p: Extract<Phase, { kind: 'ready' }>) {
    const outcome = await savePdf(p.bytes, p.filename);
    if (outcome === 'saved') {
      onExported(p.document);
      setPhase({ kind: 'done', filename: p.filename, via: 'save' });
    } else if (outcome === 'unknown') setPhase({ ...p, kind: 'ask' });
  }

  async function share(p: Extract<Phase, { kind: 'ready' }>) {
    setShareFailed(false);
    const outcome = await sharePdf(p.bytes, p.filename);
    if (outcome === 'shared') {
      onExported(p.document);
      setPhase({ kind: 'done', filename: p.filename, via: 'share' });
    } else if (outcome === 'failed') setShareFailed(true);
  }

  const busy = phase.kind === 'working';
  return (
    <Dialog open title={t('export.title')} onClose={onClose} closable={!busy}>
      <div data-testid="export-dialog">
        {phase.kind === 'confirm' && (
          <>
            {!latest ? (
              <p>{t('export.noSession')}</p>
            ) : (
              <>
                {mismatch && (
                  <div className="warning" role="alert">
                    <p>⚠ {t('session.needlesMismatch', { in: latest.needlesIn ?? '?', out: latest.needlesOut ?? '?' })}</p>
                    <label className="check check-strong">
                      <input type="checkbox" checked={needlesOk} onChange={(e) => setNeedlesOk(e.target.checked)} data-testid="needles-confirm" />
                      {t('export.needlesConfirm')}
                    </label>
                  </div>
                )}
                <p className="help">{t('privacy.notEncrypted')}</p>
              </>
            )}
            <div className="btn-row">
              <button type="button" className="btn" onClick={onClose}>
                {t('export.cancel')}
              </button>
              <button type="button" className="btn btn-primary" disabled={!latest || (mismatch && !needlesOk)} onClick={() => void create()} data-testid="export-create">
                {t('export.start')}
              </button>
            </div>
          </>
        )}
        {phase.kind === 'working' && (
          <p role="status" className="notice">
            {t(phase.step === 'generating' ? 'export.generating' : 'export.verifying')}
          </p>
        )}
        {phase.kind === 'failed' && (
          <>
            <p className="error-box" role="alert">
              {t(phase.verify ? 'export.verifyFailed' : 'export.error')}
            </p>
            <div className="btn-row">
              <button type="button" className="btn" onClick={onClose}>
                {t('export.close')}
              </button>
            </div>
          </>
        )}
        {(phase.kind === 'ready' || phase.kind === 'ask') && (
          <>
            <p className="ok" role="status" data-testid="export-verified">
              ✓ {t('export.verified')}
            </p>
            <p>
              {t('export.filename')}: <strong data-testid="export-filename">{phase.filename}</strong>
            </p>
            {phase.kind === 'ready' && canShare && <p className="help">{t('export.shareHelp')}</p>}
            {shareFailed && phase.kind === 'ready' && (
              <p className="warning" role="alert" data-testid="export-share-failed">
                {t('export.shareFailed')}
              </p>
            )}
            {phase.kind === 'ready' ? (
              <div className="btn-row">
                <button type="button" className="btn" onClick={onClose}>
                  {t('export.cancel')}
                </button>
                {canShare && (
                  <button type="button" className="btn btn-primary" onClick={() => void share(phase)} data-testid="export-share">
                    {t('export.share')}
                  </button>
                )}
                <button type="button" className={canShare ? 'btn' : 'btn btn-primary'} onClick={() => void save(phase)} data-testid="export-save">
                  {t('export.save')}
                </button>
              </div>
            ) : (
              <div className="ask" role="group" aria-labelledby="ask-saved">
                <p id="ask-saved">
                  <strong>{t('export.askSaved')}</strong>
                </p>
                <p className="help">{t('export.askSavedHelp')}</p>
                <div className="btn-row">
                  <button type="button" className="btn" onClick={() => setPhase({ ...phase, kind: 'ready' })} data-testid="export-not-saved">
                    {t('export.notSaved')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    data-testid="export-yes-saved"
                    onClick={() => {
                      onExported(phase.document);
                      setPhase({ kind: 'done', filename: phase.filename, via: 'save' });
                    }}
                  >
                    {t('export.yesSaved')}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
        {phase.kind === 'done' && (
          <>
            <p className="ok" role="status">
              ✓ {t(phase.via === 'share' ? 'export.shared' : 'export.saved')}
            </p>
            <h3>{t('export.reminderTitle')}</h3>
            <ol className="steps" data-testid="export-reminder">
              <li>{t('export.reminderUpload', { file: phase.filename })}</li>
              <li>{t('export.reminderDelete')}</li>
            </ol>
            <p className="help">{t('export.closeClientHelp')}</p>
            <div className="btn-row">
              <button type="button" className="btn" onClick={onClose} data-testid="export-close">
                {t('export.keepWorking')}
              </button>
              <button type="button" className="btn btn-primary" onClick={onCloseClient} autoFocus data-testid="export-close-client">
                {t('export.closeClient')}
              </button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
