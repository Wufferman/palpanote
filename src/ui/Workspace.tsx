import { useState, type Dispatch } from 'react';
import { todayIso, type Session } from '../domain/types';
import { needleCount } from '../domain/markingText';
import { formatDate, lowerInText } from '../i18n';
import { isEditable, type Action, type AppState } from '../state/store';
import { checklistQuestionsOf } from '../brand/runtime';
import { useUi } from './context';
import { LastTime } from './LastTime';
import type { VisitStep } from './VisitSteps';
import { SessionForm, SessionView } from './SessionForm';
import { TextArea } from './fields';
import { ProgressView } from './ProgressView';

type Tab = 'today' | 'history' | 'progress' | 'client';

export function Workspace({ state, dispatch, onFinish }: { state: AppState; dispatch: Dispatch<Action>; onFinish: () => void }) {
  const { t, locale, brand } = useUi();
  const [tab, setTab] = useState<Tab>('today');
  // Kept here, so that a look at the history returns to the same step.
  const [step, setStep] = useState<VisitStep>('before');
  const [openSessionId, setOpenSessionId] = useState<string | null>(null);
  // Kept in memory only, like all client data.
  const [query, setQuery] = useState('');
  const client = state.client!;
  const current = client.sessions.find((s) => isEditable(state, s.id)) ?? null;
  const earlier = client.sessions.filter((s) => !isEditable(state, s.id));
  const previous = earlier.at(-1) ?? null;
  const opened = earlier.find((s) => s.id === openSessionId) ?? null;
  const openedIndex = opened ? earlier.indexOf(opened) : -1;
  const older = openedIndex > 0 ? earlier[openedIndex - 1]! : null;
  const newer = openedIndex >= 0 && openedIndex < earlier.length - 1 ? earlier[openedIndex + 1]! : null;
  const matches = [...earlier].reverse().filter((s) => matchesQuery(s, query, formatDate(s.date, locale)));

  const openPrevious = () => {
    if (!previous) return;
    setOpenSessionId(previous.id);
    setTab('history');
  };

  const tabs: Array<[Tab, string]> = [
    ['today', t('tab.today')],
    ['history', `${t('tab.history')} (${earlier.length})`],
    ['progress', t('tab.progress')],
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
        {tab === 'today' && previous && !current && <LastTime session={previous} onOpen={openPrevious} />}
        {tab === 'today' &&
          (current ? (
            <SessionForm
              session={current}
              previous={previous}
              step={step}
              onStep={setStep}
              onOpenPrevious={openPrevious}
              onFinish={onFinish}
              canUndo={state.undo.length > 0}
              canRedo={state.redo.length > 0}
              onPatch={(patch) => dispatch({ type: 'updateSession', sessionId: current.id, patch })}
              onMarkings={(markings) => dispatch({ type: 'setMarkings', sessionId: current.id, markings })}
              onUndo={() => dispatch({ type: 'undo', sessionId: current.id })}
              onRedo={() => dispatch({ type: 'redo', sessionId: current.id })}
              onDiscard={() => {
                if (!window.confirm(t('today.discardConfirm'))) return;
                dispatch({ type: 'discardSession', sessionId: current.id });
                setStep('before');
              }}
            />
          ) : (
            <div className="card empty">
              <p>{t('today.none')}</p>
              <button type="button" className="btn btn-primary btn-large" onClick={() => dispatch({ type: 'startSession', date: todayIso(), questions: checklistQuestionsOf(brand) })} data-testid="start-session">
                {t('today.start')}
              </button>
            </div>
          ))}

        {tab === 'history' &&
          (opened ? (
            <div>
              <div className="btn-row history-nav">
                <button type="button" className="btn" onClick={() => setOpenSessionId(null)} data-testid="history-back">
                  ← {t('history.back')}
                </button>
                <span className="history-nav-steps">
                  <button type="button" className="btn" disabled={!older} onClick={() => older && setOpenSessionId(older.id)} data-testid="history-older">
                    ‹ {t('history.older')}
                  </button>
                  <span className="history-position" data-testid="history-position">
                    {t('history.position', { n: openedIndex + 1, total: earlier.length })}
                  </span>
                  <button type="button" className="btn" disabled={!newer} onClick={() => newer && setOpenSessionId(newer.id)} data-testid="history-newer">
                    {t('history.newer')} ›
                  </button>
                </span>
              </div>
              <SessionView session={opened} newAddendumIds={state.newAddendumIds} onAddAddendum={(text) => dispatch({ type: 'addAddendum', sessionId: opened.id, text, now: new Date().toISOString() })} />
            </div>
          ) : (
            <section className="card" aria-labelledby="history-title">
              <h2 id="history-title">{t('history.title')}</h2>
              {earlier.length === 0 && <p>{t('history.empty')}</p>}
              {earlier.length > 1 && (
                <div className="field history-search">
                  <label htmlFor="history-search">{t('history.search')}</label>
                  <input id="history-search" type="search" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} aria-describedby="history-search-count" data-testid="history-search" />
                  <p id="history-search-count" className="help" role="status">
                    {query.trim() ? t('history.searchCount', { count: matches.length, total: earlier.length }) : ''}
                  </p>
                </div>
              )}
              <ul className="session-list">
                {matches.map((s) => (
                  <li key={s.id}>
                    <button type="button" className="session-item" onClick={() => setOpenSessionId(s.id)} data-testid="history-item">
                      <span className="session-date">{formatDate(s.date, locale)}</span>
                      <span className="session-reason">{s.reasonForVisit || t('session.empty')}</span>
                      <span className="session-meta">
                        {t('history.markingCount', { count: s.markings.filter((m) => m.type !== 'needle').length })}
                        {needleCount(s) > 0 && ` · ${t('history.needleCount', { count: needleCount(s) })}`}
                        {s.addenda.length ? ` · ${s.addenda.length} ${lowerInText(t('session.addenda'), locale)}` : ''}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}

        {tab === 'progress' && <ProgressView client={client} />}

        {tab === 'client' && (
          <section className="card" aria-labelledby="client-title">
            <h2 id="client-title">{t('client.details')}</h2>
            <p>
              {t('client.number')}: <strong>{client.clientNumber}</strong>
            </p>
            <div className="field">
              <label htmlFor="client-name">{t('client.name')}</label>
              <input id="client-name" type="text" autoComplete="off" maxLength={200} value={client.name} onChange={(e) => dispatch({ type: 'updateClient', patch: { name: e.target.value } })} />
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

/** Case- and accent-insensitive search over a session's text, its marking notes, addenda and date. */
export function matchesQuery(session: Session, query: string, displayDate: string): boolean {
  const fold = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase();
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = fold(
    [
      session.date,
      displayDate,
      session.reasonForVisit,
      session.indication,
      session.informationGiven,
      session.treatmentNotes,
      session.clientResponse,
      session.plan,
      ...session.markings.map((m) => m.note),
      ...session.addenda.map((a) => a.text),
    ].join('\n'),
  );
  return words.every((w) => haystack.includes(w));
}
