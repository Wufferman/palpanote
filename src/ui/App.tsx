import { useEffect, useMemo, useReducer, useState } from 'react';
import { applyBrandColors, checklistQuestionsOf, loadBrandBundle } from '../brand/runtime';
import type { RuntimeBrand } from '../brand/types';
import { todayIso } from '../domain/types';
import { createTranslator, LOCALE_IDS, LOCALE_NAMES, type Locale } from '../i18n';
import { loadPrefs, savePref, usePref } from '../state/prefs';
import { hasUnexportedChanges, initialState, reducer } from '../state/store';
import { BookingTest } from './BookingTest';
import { ClientCopyDialog } from './ClientCopyDialog';
import { Ui } from './context';
import { Dialog } from './Dialog';
import { ExportDialog } from './ExportDialog';
import { ImportPanel } from './ImportPanel';
import { NewClientForm, StartScreen } from './Start';
import { useIdle } from './useIdle';
import { Workspace } from './Workspace';
import { demoDocument } from './demo';

export const IDLE_MS = 5 * 60 * 1000;
/** How long changes may stay unexported before the app reminds the user. */
export const NUDGE_MS = 15 * 60 * 1000;
const MINUTE = 60 * 1000;

/** Whether a drag carries files (not text or a link). */
function hasFiles(e: DragEvent): boolean {
  return e.dataTransfer?.types.includes('Files') ?? false;
}

type Screen = 'start' | 'new' | 'import' | 'test';
type DialogKind = 'export' | 'copy' | 'close' | null;

export function App() {
  const bundle = useMemo(() => loadBrandBundle(), []);
  const [brand, setBrand] = useState<RuntimeBrand>(() => {
    const saved = loadPrefs().demoBrand;
    return (saved && bundle.demoBrands?.find((b) => b.id === saved)) || bundle.brand;
  });
  const [locale, setLocale] = usePref('locale', bundle.brand.defaultLanguage as Locale);
  const [state, dispatch] = useReducer(reducer, initialState, (s) => (bundle.demo ? reducer(s, { type: 'import', document: demoDocument() }) : s));
  const [screen, setScreen] = useState<Screen>('start');
  const [dialog, setDialog] = useState<DialogKind>(null);
  const t = useMemo(() => createTranslator(locale), [locale]);
  const dirty = useMemo(() => hasUnexportedChanges(state), [state]);
  const [hidden, reveal] = useIdle(IDLE_MS, state.client !== null);
  const [dropped, setDropped] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);

  // Time since the changes became unexported. Only times are kept, in memory.
  const [dirtySince, setDirtySince] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [snoozedUntil, setSnoozedUntil] = useState(0);
  useEffect(() => {
    if (!dirty) return;
    const start = Date.now();
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(() => {
      setDirtySince((d) => d ?? start);
      tick();
    }, 0);
    const timer = window.setInterval(tick, 30 * 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      setDirtySince(null);
      setSnoozedUntil(0);
    };
  }, [dirty]);
  const unexportedMs = dirty && dirtySince !== null ? Math.max(0, now - dirtySince) : 0;
  const nudge = dirty && unexportedMs >= NUDGE_MS && now >= snoozedUntil && dialog === null && !hidden;

  // A PDF dropped anywhere on the window opens it, when no client is open.
  // With a client open a drop does nothing: the browser must not replace the
  // app with the PDF, which would lose the unexported work.
  const acceptsDrop = state.client === null && !hidden;
  useEffect(() => {
    let depth = 0;
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth += 1;
      if (acceptsDrop) setDragging(true);
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = acceptsDrop ? 'copy' : 'none';
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = 0;
      setDragging(false);
      // The import screen's own drop zone has handled it already.
      if (e.defaultPrevented) return;
      e.preventDefault();
      const file = e.dataTransfer?.files[0];
      if (acceptsDrop && file) {
        setDropped(file);
        setScreen((s) => (s === 'test' ? s : 'import'));
      }
    };
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('dragover', onOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [acceptsDrop]);

  useEffect(() => applyBrandColors(brand), [brand]);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = brand.appName;
  }, [locale, brand]);

  // Warn before leaving the page with unexported changes.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const minutes = Math.floor(unexportedMs / MINUTE);
  const status = !state.client
    ? null
    : dirty
      ? minutes >= 1
        ? t('status.unexportedFor', { min: minutes })
        : t('status.unexported')
      : state.baseline
        ? t('status.exported')
        : t('status.noChanges');

  return (
    <Ui.Provider value={{ t, locale, brand }}>
      {bundle.demo && (
        <div className="demo-banner" role="note" data-testid="demo-banner">
          <strong>{t('demo.banner')}</strong>
          <a className="demo-link" href="sample.pdf" download="K-1042_sample.pdf">
            {t('demo.samplePdf')}
          </a>
          {bundle.demoBrands && bundle.demoBrands.length > 1 && (
            <label className="demo-brand">
              {t('demo.brand')}:{' '}
              <select
                value={brand.id}
                data-testid="demo-brand"
                onChange={(e) => {
                  const next = bundle.demoBrands?.find((b) => b.id === e.target.value);
                  if (next) {
                    setBrand(next);
                    savePref('demoBrand', next.id);
                  }
                }}
              >
                {bundle.demoBrands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.appName}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      <header className="app-header">
        <div className="brand">
          {brand.logo && <img className="brand-logo" src={brand.logo} alt="" />}
          <div>
            <h1 className="brand-name" data-testid="app-name">
              {brand.appName}
            </h1>
            {brand.clinicName && <p className="brand-clinic">{brand.clinicName}</p>}
          </div>
        </div>
        <div className="header-tools">
          {state.client && !hidden && (
            <div className="client-id" data-testid="client-id">
              <span className="client-number">{state.client.clientNumber}</span>
              {state.client.name && <span className="client-name">{state.client.name}</span>}
            </div>
          )}
          {status && (
            <span className={dirty ? 'status status-dirty' : 'status'} role="status" data-testid="export-status">
              {status}
            </span>
          )}
        </div>
        <select className="lang" aria-label={t('lang.label')} value={locale} onChange={(e) => setLocale(e.target.value as Locale)} data-testid="lang">
          {LOCALE_IDS.map((l) => (
            <option key={l} value={l} lang={l}>
              {LOCALE_NAMES[l]}
            </option>
          ))}
        </select>
      </header>

      <p className="privacy-strip" data-testid="privacy-notice">
        🔒 {t('privacy.notice')}. {t('privacy.notEncrypted')}
      </p>

      {dragging && (
        <div className="drop-overlay" aria-hidden="true" data-testid="drop-overlay">
          <p>{t('import.dropWindow')}</p>
        </div>
      )}

      <main className="main" id="main">
        {hidden ? (
          <section className="card idle" role="alertdialog" aria-labelledby="idle-title" data-testid="idle-overlay">
            <h2 id="idle-title">{t('idle.title')}</h2>
            <p>{t('idle.body')}</p>
            <p>{t('privacy.screenLock')}</p>
            <button type="button" className="btn btn-primary btn-large" onClick={reveal} data-testid="idle-show">
              {t('idle.show')}
            </button>
          </section>
        ) : state.client ? (
          <>
            <div className="action-bar">
              <button type="button" className="btn btn-primary btn-large" onClick={() => setDialog('export')} data-testid="export-open">
                {t('export.button')}
              </button>
              <button type="button" className="btn" onClick={() => setDialog('copy')} disabled={state.client.sessions.length === 0} data-testid="copy-open">
                {t('export.clientCopy')}
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => setDialog('close')} data-testid="close-open">
                {t('client.close')}
              </button>
            </div>
            {nudge && (
              <div className="nudge" role="alert" data-testid="export-nudge">
                <p>{t('nudge.text', { min: minutes })}</p>
                <div className="btn-row">
                  <button type="button" className="btn" onClick={() => setSnoozedUntil(now + NUDGE_MS)} data-testid="nudge-later">
                    {t('nudge.later')}
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => setDialog('export')} data-testid="nudge-export">
                    {t('nudge.export')}
                  </button>
                </div>
              </div>
            )}
            <Workspace state={state} dispatch={dispatch} />
          </>
        ) : screen === 'new' ? (
          <NewClientForm
            onCancel={() => setScreen('start')}
            onCreate={(clientNumber, name) => {
              dispatch({ type: 'newClient', clientNumber, name });
              dispatch({ type: 'startSession', date: todayIso(), questions: checklistQuestionsOf(brand) });
            }}
          />
        ) : screen === 'import' ? (
          <ImportPanel
            file={dropped}
            onCancel={() => {
              setDropped(null);
              setScreen('start');
            }}
            onImport={(document) => {
              setDropped(null);
              dispatch({ type: 'import', document });
            }}
          />
        ) : screen === 'test' ? (
          <BookingTest
            file={dropped}
            onBack={() => {
              setDropped(null);
              setScreen('start');
            }}
          />
        ) : (
          <StartScreen onNew={() => setScreen('new')} onImport={() => setScreen('import')} onTest={() => {
              setDropped(null);
              setScreen('test');
            }} />
        )}
      </main>

      <footer className="app-footer">
        <p>
          <strong>{t('privacy.notice')}.</strong> {t('privacy.notEncrypted')}
        </p>
        <p>{t('app.documentationOnly')}</p>
        <p>{t('privacy.screenLock')}</p>
        <p className="footer-links">
          {[brand.clinicName, brand.contact.address, brand.contact.phone, brand.contact.email].filter(Boolean).join(' · ')}
          {brand.privacyPolicyUrl && (
            <>
              {' · '}
              <a href={brand.privacyPolicyUrl} rel="noopener noreferrer" target="_blank">
                {t('footer.privacyPolicy')}
              </a>
            </>
          )}
          {(brand.support.email || brand.support.url) && <> · {t('footer.support')}: {[brand.support.email, brand.support.url].filter(Boolean).join(' · ')}</>}
        </p>
      </footer>

      {state.client && dialog === 'export' && (
        <ExportDialog
          client={state.client}
          nextVersion={state.exportVersion + 1}
          onExported={(document) => dispatch({ type: 'exported', document })}
          onClose={() => setDialog(null)}
          onCloseClient={() => {
            dispatch({ type: 'close' });
            setDialog(null);
            setScreen('start');
          }}
        />
      )}
      {state.client && dialog === 'copy' && <ClientCopyDialog client={state.client} onClose={() => setDialog(null)} />}
      {state.client && dialog === 'close' && (
        <Dialog open title={t('client.closeTitle')} onClose={() => setDialog(null)}>
          <div data-testid="close-dialog">
            {dirty && (
              <p className="warning" role="alert">
                ⚠ {t('client.closeUnexported')}
              </p>
            )}
            <p>{t('client.closeBody')}</p>
            <div className="btn-row">
              <button type="button" className="btn" onClick={() => setDialog(null)}>
                {t('client.cancel')}
              </button>
              <button
                type="button"
                className={dirty ? 'btn btn-danger' : 'btn btn-primary'}
                data-testid="close-confirm"
                onClick={() => {
                  dispatch({ type: 'close' });
                  setDialog(null);
                  setScreen('start');
                }}
              >
                {t(dirty ? 'client.closeAnyway' : 'client.closeConfirm')}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </Ui.Provider>
  );
}
