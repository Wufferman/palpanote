import { useState, type Dispatch } from 'react';
import { todayIso } from '../domain/types';
import { formatDate } from '../i18n';
import { isEditable, type Action, type AppState } from '../state/store';
import { useUi } from './context';
import { SessionForm, SessionView } from './SessionForm';
import { TextArea } from './fields';

type Tab = 'today' | 'history' | 'client';

export function Workspace({ state, dispatch }: { state: AppState; dispatch: Dispatch<Action> }) {
  const { t, locale } = useUi();
  const [tab, setTab] = useState<Tab>('today');
  const [openSessionId, setOpenSessionId] = useState<string | null>(null);
  const client = state.client!;
  const current = client.sessions.find((s) => isEditable(state, s.id)) ?? null;
  const earlier = client.sessions.filter((s) => !isEditable(state, s.id));
  const previous = earlier.at(-1) ?? null;
  const opened = earlier.find((s) => s.id === openSessionId) ?? null;

  const tabs: Array<[Tab, string]> = [
    ['today', t('tab.today')],
    ['history', `${t('tab.history')} (${earlier.length})`],
    ['client', t('tab.client')],
  ];

  return (
    <div className="workspace">
      <section className="precautions" aria-label={t('client.precautions')} data-testid="precautions">
        <strong>⚠ {t('client.precautions')}:</strong> <span>{client.precautions.trim() || t('client.noPrecautions')}</span>
      </section>

      <div className="tabs" role="tablist" aria-label={t('client.details')}>
        {tabs.map(([id, label]) => (
          <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`} className={tab === id ? 'tab tab-on' : 'tab'} onClick={() => setTab(id)} data-testid={`tab-${id}`}>
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="tabpanel">
        {tab === 'today' &&
          (current ? (
            <SessionForm
              session={current}
              previous={previous}
              canUndo={state.undo.length > 0}
              canRedo={state.redo.length > 0}
              onPatch={(patch) => dispatch({ type: 'updateSession', sessionId: current.id, patch })}
              onMarkings={(markings) => dispatch({ type: 'setMarkings', sessionId: current.id, markings })}
              onUndo={() => dispatch({ type: 'undo', sessionId: current.id })}
              onRedo={() => dispatch({ type: 'redo', sessionId: current.id })}
              onDiscard={() => {
                if (window.confirm(t('today.discardConfirm'))) dispatch({ type: 'discardSession', sessionId: current.id });
              }}
            />
          ) : (
            <div className="card empty">
              <p>{t('today.none')}</p>
              <button type="button" className="btn btn-primary btn-large" onClick={() => dispatch({ type: 'startSession', date: todayIso() })} data-testid="start-session">
                {t('today.start')}
              </button>
            </div>
          ))}

        {tab === 'history' &&
          (opened ? (
            <div>
              <button type="button" className="btn" onClick={() => setOpenSessionId(null)}>
                ← {t('history.back')}
              </button>
              <SessionView session={opened} newAddendumIds={state.newAddendumIds} onAddAddendum={(text) => dispatch({ type: 'addAddendum', sessionId: opened.id, text, now: new Date().toISOString() })} />
            </div>
          ) : (
            <section className="card" aria-labelledby="history-title">
              <h2 id="history-title">{t('history.title')}</h2>
              {earlier.length === 0 && <p>{t('history.empty')}</p>}
              <ul className="session-list">
                {[...earlier].reverse().map((s) => (
                  <li key={s.id}>
                    <button type="button" className="session-item" onClick={() => setOpenSessionId(s.id)} data-testid="history-item">
                      <span className="session-date">{formatDate(s.date, locale)}</span>
                      <span className="session-reason">{s.reasonForVisit || t('session.empty')}</span>
                      <span className="session-meta">
                        {s.markings.length} · {t('session.markings').toLowerCase()}
                        {s.addenda.length ? ` · ${s.addenda.length} ${t('session.addenda').toLowerCase()}` : ''}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}

        {tab === 'client' && (
          <section className="card" aria-labelledby="client-title">
            <h2 id="client-title">{t('client.details')}</h2>
            <p>
              {t('client.number')}: <strong>{client.clientNumber}</strong>
            </p>
            <div className="field">
              <label htmlFor="client-name">{t('client.name')}</label>
              <input id="client-name" type="text" maxLength={200} value={client.name} onChange={(e) => dispatch({ type: 'updateClient', patch: { name: e.target.value } })} />
              <p className="help">{t('privacy.noCpr')}</p>
            </div>
            <TextArea label={t('client.precautions')} value={client.precautions} onChange={(v) => dispatch({ type: 'updateClient', patch: { precautions: v } })} id="client-precautions" />
            <TextArea label={t('client.background')} value={client.backgroundNotes} onChange={(v) => dispatch({ type: 'updateClient', patch: { backgroundNotes: v } })} rows={4} id="client-background" />
          </section>
        )}
      </div>
    </div>
  );
}
