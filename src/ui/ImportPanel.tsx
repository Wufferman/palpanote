import { useEffect, useState, type DragEvent } from 'react';
import { decodeHistory, type DecodeProblem, type DecodeResult } from '../history/codec';
import type { HistoryDocument } from '../domain/types';
import { formatDate } from '../i18n';
import { useUi } from './context';

type Phase = { kind: 'idle' } | { kind: 'reading' } | { kind: 'failed'; problem: DecodeProblem | { code: 'notPdf' } } | { kind: 'confirm'; document: HistoryDocument };

function compactRanges(numbers: number[]): string {
  const out: string[] = [];
  let start = numbers[0];
  let prev = numbers[0];
  for (const n of [...numbers.slice(1), Number.NaN]) {
    if (start === undefined || prev === undefined) break;
    if (n === prev + 1) {
      prev = n;
      continue;
    }
    out.push(start === prev ? String(start) : `${start}–${prev}`);
    start = n;
    prev = n;
  }
  return out.slice(0, 30).join(', ') + (out.length > 30 ? ' …' : '');
}

export function ProblemReport({ problem }: { problem: DecodeProblem | { code: 'notPdf' } }) {
  const { t } = useUi();
  const details: string[] = [];
  let headline: string;
  switch (problem.code) {
    case 'incomplete': {
      headline = t('import.err.incomplete');
      if (problem.missing.length) details.push(t('import.err.missing', { lines: compactRanges(problem.missing) }));
      const damaged = problem.damaged.filter((d) => d.line !== null).map((d) => d.line as number);
      if (damaged.length) details.push(t('import.err.damaged', { lines: compactRanges([...new Set(damaged)].sort((a, b) => a - b)) }));
      const unreadable = problem.damaged.filter((d) => d.line === null).length;
      if (unreadable) details.push(t('import.err.unreadable', { count: unreadable }));
      break;
    }
    case 'mixedExports':
      headline = t('import.err.mixedExports', { count: problem.exportIds.length });
      break;
    case 'conflict':
      headline = t('import.err.conflict', { lines: compactRanges(problem.lines) });
      break;
    default:
      headline = t(`import.err.${problem.code}`);
  }
  return (
    <div className="error-box" role="alert" data-testid="import-error" data-code={problem.code}>
      <p>
        <strong>{t('import.failed')}</strong>
      </p>
      <p>{headline}</p>
      {details.map((d) => (
        <p key={d}>{d}</p>
      ))}
    </div>
  );
}

interface ImportPanelProps {
  onImport: (doc: HistoryDocument) => void;
  onCancel: () => void;
  /** A PDF dropped on the window, read as soon as the panel opens. */
  file?: File | null;
}

export function ImportPanel({ onImport, onCancel, file }: ImportPanelProps) {
  const { t, locale } = useUi();
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [pasted, setPasted] = useState('');
  const [checked, setChecked] = useState(false);
  const [dragging, setDragging] = useState(false);

  async function handle(result: Promise<DecodeResult>) {
    setPhase({ kind: 'reading' });
    setChecked(false);
    try {
      const r = await result;
      setPhase(r.ok ? { kind: 'confirm', document: r.document } : { kind: 'failed', problem: r.problem });
    } catch {
      setPhase({ kind: 'failed', problem: { code: 'notPdf' } });
    }
  }

  async function readFile(file: File | undefined) {
    if (!file) return;
    await handle(
      (async () => {
        const { readPdfHistory } = await import('../pdf/browser');
        return readPdfHistory(new Uint8Array(await file.arrayBuffer()));
      })(),
    );
  }

  useEffect(() => {
    // Reading reports back through state once the file has been read.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (file) void readFile(file);
    // Only a newly dropped file starts a read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  async function readPasted() {
    await handle(decodeHistory(pasted));
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    void readFile(e.dataTransfer.files[0]);
  }

  if (phase.kind === 'confirm') {
    const doc = phase.document;
    const latest = doc.client.sessions.map((s) => s.date).sort().at(-1);
    return (
      <section className="card" aria-labelledby="confirm-title" data-testid="import-confirm">
        <h2 id="confirm-title">{t('import.confirmTitle')}</h2>
        <dl className="summary">
          <dt>{t('import.clientNumber')}</dt>
          <dd data-testid="confirm-client-number">{doc.client.clientNumber}</dd>
          {doc.client.name && (
            <>
              <dt>{t('import.name')}</dt>
              <dd>{doc.client.name}</dd>
            </>
          )}
          <dt>{t('import.sessions')}</dt>
          <dd data-testid="confirm-sessions">{doc.client.sessions.length}</dd>
          <dt>{t('import.latestDate')}</dt>
          <dd>{latest ? formatDate(latest, locale) : t('import.none')}</dd>
          <dt>{t('import.version')}</dt>
          <dd data-testid="confirm-version">v{doc.exportVersion}</dd>
          <dt>{t('import.exportedAt')}</dt>
          <dd>{formatDate(doc.exportedAt.slice(0, 10), locale)}</dd>
        </dl>
        <label className="check check-strong">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} data-testid="confirm-check" />
          {t('import.confirmCheck')}
        </label>
        <div className="btn-row">
          <button type="button" className="btn" onClick={() => setPhase({ kind: 'idle' })}>
            {t('import.cancel')}
          </button>
          <button type="button" className="btn btn-primary" disabled={!checked} onClick={() => onImport(doc)} data-testid="confirm-import">
            {t('import.confirm')}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="card" aria-labelledby="import-title">
      <h2 id="import-title">{t('import.title')}</h2>
      <label
        className={dragging ? 'dropzone dropzone-active' : 'dropzone'}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <span>{t('import.drop')}</span>
        <span className="btn btn-primary">{t('import.choose')}</span>
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          data-testid="import-file"
          onChange={(e) => {
            void readFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      {phase.kind === 'reading' && (
        <p role="status" className="notice">
          {t('import.reading')}
        </p>
      )}
      {phase.kind === 'failed' && <ProblemReport problem={phase.problem} />}
      <details className="paste">
        <summary>{t('import.pasteTitle')}</summary>
        <p className="help">{t('import.pasteHelp')}</p>
        <div className="field">
          <label htmlFor="paste">{t('import.pasteLabel')}</label>
          <textarea id="paste" rows={6} value={pasted} onChange={(e) => setPasted(e.target.value)} spellCheck={false} autoComplete="off" data-testid="paste-text" />
        </div>
        <button type="button" className="btn" disabled={!pasted.trim()} onClick={() => void readPasted()} data-testid="paste-read">
          {t('import.readPasted')}
        </button>
      </details>
      <div className="btn-row">
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          {t('import.cancel')}
        </button>
      </div>
    </section>
  );
}
