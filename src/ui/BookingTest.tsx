import { useEffect, useState } from 'react';
import { bookingTestClient, isBookingTest } from '../domain/bookingTest';
import { useUi } from './context';
import { browserExportContext } from './exportContext';
import { PdfDropzone } from './PdfDropzone';
import { canSharePdf, savePdf, sharePdf } from './save';

type Made = { kind: 'no' } | { kind: 'working' } | { kind: 'failed' } | { kind: 'yes'; bytes: Uint8Array; filename: string };
type Result = 'reading' | 'pass' | 'other' | 'fail';

interface Props {
  onBack: () => void;
  /** A PDF dropped on the window while this screen is open. */
  file: File | null;
}

/** Checks that the clinic's booking system returns PDFs Palpanote can read. Only a fictional client is used, and nothing is opened. */
export function BookingTest({ onBack, file }: Props) {
  const { t, locale, brand } = useUi();
  const [made, setMade] = useState<Made>({ kind: 'no' });
  const [result, setResult] = useState<Result | null>(null);
  const [canShare] = useState(canSharePdf);

  async function create() {
    setMade({ kind: 'working' });
    try {
      const ctx = await browserExportContext(brand, t, locale);
      const { bytes, filename } = await ctx.mod.exportRecord(bookingTestClient(t('test.clientName')), 1, ctx);
      setMade({ kind: 'yes', bytes, filename });
    } catch {
      setMade({ kind: 'failed' });
    }
  }

  async function check(pdf: File) {
    setResult('reading');
    try {
      const { readPdfHistory } = await import('../pdf/browser');
      const r = await readPdfHistory(new Uint8Array(await pdf.arrayBuffer()));
      setResult(r.ok ? (isBookingTest(r.document) ? 'pass' : 'other') : 'fail');
    } catch {
      setResult('fail');
    }
  }

  useEffect(() => {
    // Reading reports back through state once the file has been read.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (file) void check(file);
  }, [file]);

  return (
    <section className="card" aria-labelledby="test-title" data-testid="booking-test">
      <h2 id="test-title">{t('test.title')}</h2>
      <p>{t('test.intro')}</p>
      <ol className="steps">
        <li>
          <p>{t('test.step1')}</p>
          {made.kind === 'yes' ? (
            <div className="btn-row">
              {canShare && (
                <button type="button" className="btn btn-primary" onClick={() => void sharePdf(made.bytes, made.filename)} data-testid="test-share">
                  {t('export.share')}
                </button>
              )}
              <button type="button" className={canShare ? 'btn' : 'btn btn-primary'} onClick={() => void savePdf(made.bytes, made.filename)} data-testid="test-save">
                {t('export.save')}
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-primary" disabled={made.kind === 'working'} onClick={() => void create()} data-testid="test-create">
              {t(made.kind === 'working' ? 'export.generating' : 'test.create')}
            </button>
          )}
          {made.kind === 'failed' && (
            <p className="error-box" role="alert">
              {t('export.error')}
            </p>
          )}
        </li>
        <li>
          <p>{t('test.step2')}</p>
        </li>
        <li>
          <p>{t('test.step3')}</p>
          <PdfDropzone onFile={(f) => void check(f)} testId="test-file" />
        </li>
      </ol>
      <div role="status" data-testid="test-result" data-result={result ?? ''}>
        {result === 'reading' && <p className="notice">{t('import.reading')}</p>}
        {result === 'pass' && (
          <>
            <p className="ok">✓ {t('test.pass')}</p>
            <p>{t('test.passNote')}</p>
          </>
        )}
        {result === 'other' && <p className="warning">{t('test.other')}</p>}
        {result === 'fail' && (
          <div className="error-box">
            <p>
              <strong>{t('test.fail')}</strong>
            </p>
            <p>{t('test.failNote')}</p>
          </div>
        )}
      </div>
      <div className="btn-row">
        <button type="button" className="btn btn-quiet" onClick={onBack}>
          {t('test.back')}
        </button>
      </div>
    </section>
  );
}
