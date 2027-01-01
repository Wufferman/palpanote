import { useState } from 'react';
import { useUi } from './context';

export function StartScreen({ onNew, onImport, onTest }: { onNew: () => void; onImport: () => void; onTest: () => void }) {
  const { t } = useUi();
  return (
    <section className="card start" aria-labelledby="start-title">
      <h2 id="start-title" className="sr-only">
        {t('start.title')}
      </h2>
      <h3 id="how-title">{t('start.howTitle')}</h3>
      <ol className="how" aria-labelledby="how-title" data-testid="how-it-works">
        <li>{t('start.how1')}</li>
        <li>{t('start.how2')}</li>
        <li>{t('start.how3')}</li>
      </ol>
      <div className="start-actions">
        <button type="button" className="btn btn-primary btn-large" onClick={onNew} data-testid="start-new">
          {t('start.newClient')}
        </button>
        <button type="button" className="btn btn-large" onClick={onImport} data-testid="start-import">
          {t('start.openPdf')}
        </button>
      </div>
      <p className="help start-test">
        {t('test.why')}{' '}
        <button type="button" className="btn btn-small" onClick={onTest} data-testid="start-test">
          {t('test.title')}
        </button>
      </p>
    </section>
  );
}

export function NewClientForm({ onCreate, onCancel }: { onCreate: (clientNumber: string, name: string) => void; onCancel: () => void }) {
  const { t } = useUi();
  const [clientNumber, setClientNumber] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState(false);
  return (
    <form
      className="card"
      autoComplete="off"
      aria-labelledby="new-title"
      onSubmit={(e) => {
        e.preventDefault();
        if (!clientNumber.trim()) {
          setError(true);
          return;
        }
        onCreate(clientNumber, name);
      }}
    >
      <h2 id="new-title">{t('new.title')}</h2>
      <p className="notice">{t('privacy.noCpr')}</p>
      <div className="field">
        <label htmlFor="new-number">{t('new.clientNumber')}</label>
        <input
          id="new-number"
          type="text"
          autoComplete="off"
          maxLength={40}
          value={clientNumber}
          onChange={(e) => setClientNumber(e.target.value.replace(/[\r\n\t]/g, ''))}
          aria-invalid={error && !clientNumber.trim()}
          aria-describedby="new-number-help"
          data-testid="new-number"
        />
        <p className="help" id="new-number-help">
          {t('new.clientNumberHelp')}
        </p>
        {error && !clientNumber.trim() && (
          <p className="field-error" role="alert">
            {t('new.required')}
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor="new-name">{t('new.name')}</label>
        <input id="new-name" type="text" autoComplete="off" maxLength={200} value={name} onChange={(e) => setName(e.target.value)} aria-describedby="new-name-help" data-testid="new-name" />
        <p className="help" id="new-name-help">
          {t('new.nameHelp')}
        </p>
      </div>
      <div className="btn-row">
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          {t('import.cancel')}
        </button>
        <button type="submit" className="btn btn-primary" data-testid="new-create">
          {t('new.create')}
        </button>
      </div>
    </form>
  );
}
