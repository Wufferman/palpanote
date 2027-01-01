import { useState } from 'react';
import { appendToNotes, closeupsUsed, describeMarkings, needleCount } from '../domain/markingText';
import { BODY_VIEWS, CHECKLIST_ITEMS, type Marking, type Session } from '../domain/types';
import { formatDate, markingTextLabels } from '../i18n';
import type { SessionPatch } from '../state/store';
import { BodyChart } from './BodyChart';
import { ChartPanel, Legend, useFigure } from './ChartPanel';
import { useUi } from './context';
import { quickTextsFor } from '../brand/runtime';
import { ReadOnlyText, TextArea, TriStateField } from './fields';

function parseCount(value: string): number | null {
  if (value.trim() === '') return null;
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 1000) : null;
}

export function needlesMismatch(s: Pick<Session, 'needlesIn' | 'needlesOut'>): boolean {
  return (s.needlesIn !== null || s.needlesOut !== null) && s.needlesIn !== s.needlesOut;
}

interface FormProps {
  session: Session;
  previous: Session | null;
  canUndo: boolean;
  canRedo: boolean;
  onPatch: (patch: SessionPatch) => void;
  onMarkings: (markings: Marking[]) => void;
  onUndo: () => void;
  onRedo: () => void;
  onDiscard: () => void;
}

export function SessionForm({ session, previous, canUndo, canRedo, onPatch, onMarkings, onUndo, onRedo, onDiscard }: FormProps) {
  const { t, brand } = useUi();
  const show = (n: number | null) => (n === null ? '?' : String(n));
  return (
    <div className="workspace-grid">
      <div className="col-chart">
        <ChartPanel markings={session.markings} previous={previous?.markings ?? null} canUndo={canUndo} canRedo={canRedo} onChange={onMarkings} onUndo={onUndo} onRedo={onRedo} />
      </div>
      <form className="col-fields" autoComplete="off" onSubmit={(e) => e.preventDefault()} aria-label={t('tab.today')}>
        <div className="field field-date">
          <label htmlFor="session-date">{t('session.date')}</label>
          <input id="session-date" type="date" required value={session.date} onChange={(e) => e.target.value && onPatch({ date: e.target.value })} />
        </div>
        <TextArea label={t('session.reasonForVisit')} value={session.reasonForVisit} onChange={(v) => onPatch({ reasonForVisit: v })} rows={2} id="f-reason" quick={quickTextsFor(brand, 'reasonForVisit')} />
        <TextArea label={t('session.indication')} value={session.indication} onChange={(v) => onPatch({ indication: v })} rows={2} id="f-indication" quick={quickTextsFor(brand, 'indication')} />
        <TextArea label={t('session.informationGiven')} value={session.informationGiven} onChange={(v) => onPatch({ informationGiven: v })} rows={2} id="f-info" quick={quickTextsFor(brand, 'informationGiven')} />
        <TriStateField label={t('session.consent')} value={session.consent} onChange={(v) => onPatch({ consent: v })} />
        <fieldset className="checklist">
          <legend>{t('session.checklist')}</legend>
          {CHECKLIST_ITEMS.map((item) => (
            <TriStateField key={item} label={t(`check.${item}`)} value={session.checklist[item]} onChange={(v) => onPatch({ checklist: { ...session.checklist, [item]: v } })} />
          ))}
          {session.extraChecks.map((e, i) => (
            <TriStateField key={i} label={e.question} value={e.answer} onChange={(answer) => onPatch({ extraChecks: session.extraChecks.map((x, n) => (n === i ? { ...x, answer } : x)) })} />
          ))}
        </fieldset>
        <TextArea
          label={t('session.treatmentNotes')}
          value={session.treatmentNotes}
          onChange={(v) => onPatch({ treatmentNotes: v })}
          rows={5}
          id="f-notes"
          quick={quickTextsFor(brand, 'treatmentNotes')}
          help={
            <>
              <button
                type="button"
                className="btn btn-small"
                disabled={session.markings.length === 0}
                data-testid="insert-from-markings"
                onClick={() => onPatch({ treatmentNotes: appendToNotes(session.treatmentNotes, describeMarkings(session, markingTextLabels(t))) })}
              >
                {t('session.insertFromMarkings')}
              </button>{' '}
              {t('session.insertHelp')}
            </>
          }
        />
        <TextArea label={t('session.clientResponse')} value={session.clientResponse} onChange={(v) => onPatch({ clientResponse: v })} rows={2} id="f-response" quick={quickTextsFor(brand, 'clientResponse')} />
        <TextArea label={t('session.plan')} value={session.plan} onChange={(v) => onPatch({ plan: v })} rows={2} id="f-plan" quick={quickTextsFor(brand, 'plan')} />
        <div className="needles">
          <div className="field">
            <label htmlFor="needles-in">{t('session.needlesIn')}</label>
            <input id="needles-in" type="number" inputMode="numeric" min={0} max={1000} value={session.needlesIn ?? ''} onChange={(e) => onPatch({ needlesIn: parseCount(e.target.value) })} />
          </div>
          <div className="field">
            <label htmlFor="needles-out">{t('session.needlesOut')}</label>
            <input id="needles-out" type="number" inputMode="numeric" min={0} max={1000} value={session.needlesOut ?? ''} onChange={(e) => onPatch({ needlesOut: parseCount(e.target.value) })} />
          </div>
        </div>
        {needleCount(session) > 0 && (
          <p className="help" data-testid="needles-on-chart">
            {t('session.needlesOnChart', { count: needleCount(session) })}{' '}
            {session.needlesIn !== needleCount(session) && (
              <button type="button" className="btn btn-small" onClick={() => onPatch({ needlesIn: needleCount(session) })} data-testid="use-chart-count">
                {t('session.useChartCount')}
              </button>
            )}
          </p>
        )}
        {needlesMismatch(session) && (
          <p className="warning" role="alert" data-testid="needles-warning">
            ⚠ {t('session.needlesMismatch', { in: show(session.needlesIn), out: show(session.needlesOut) })}
          </p>
        )}
        <div className="btn-row">
          <button type="button" className="btn btn-quiet" onClick={onDiscard}>
            {t('today.discard')}
          </button>
        </div>
      </form>
    </div>
  );
}

interface ViewProps {
  session: Session;
  newAddendumIds: string[];
  onAddAddendum: (text: string) => void;
}

/** An imported session: read-only, with dated addenda for corrections. */
export function SessionView({ session, newAddendumIds, onAddAddendum }: ViewProps) {
  const { t, locale } = useUi();
  const figure = useFigure();
  const [draft, setDraft] = useState('');
  const visible = { client: true, therapist: true };
  const text = describeMarkings(session, markingTextLabels(t));
  const tri = (v: Session['consent']) => t(`tri.${v}`);
  return (
    <article className="workspace-grid" aria-label={`${t('pdf.session')} ${formatDate(session.date, locale)}`}>
      <div className="col-chart">
        <div className="chart-pair">
          {[...BODY_VIEWS, ...closeupsUsed(session)].map((view) => (
            <BodyChart key={view} view={view} figure={figure[view]} markings={session.markings} visibleLayers={visible} readOnly compact />
          ))}
        </div>
        <Legend />
      </div>
      <div className="col-fields">
        <p className="badge">{t('session.readOnly')}</p>
        <h3>{formatDate(session.date, locale)}</h3>
        <ReadOnlyText label={t('session.reasonForVisit')} value={session.reasonForVisit} />
        <ReadOnlyText label={t('session.indication')} value={session.indication} />
        <ReadOnlyText label={t('session.informationGiven')} value={session.informationGiven} />
        <ReadOnlyText label={t('session.consent')} value={tri(session.consent)} />
        <ReadOnlyText label={t('session.checklist')} value={[...CHECKLIST_ITEMS.map((i) => `${t(`check.${i}`)}: ${tri(session.checklist[i])}`), ...session.extraChecks.map((e) => `${e.question}: ${tri(e.answer)}`)].join('\n')} />
        <ReadOnlyText label={t('session.markings')} value={text || t('session.noMarkings')} />
        <ReadOnlyText label={t('session.treatmentNotes')} value={session.treatmentNotes} />
        <ReadOnlyText label={t('session.clientResponse')} value={session.clientResponse} />
        <ReadOnlyText label={t('session.plan')} value={session.plan} />
        {(session.needlesIn !== null || session.needlesOut !== null) && (
          <ReadOnlyText label={`${t('session.needlesIn')} / ${t('session.needlesOut')}`} value={`${session.needlesIn ?? '?'} / ${session.needlesOut ?? '?'}`} />
        )}
        <section className="addenda" aria-label={t('session.addenda')}>
          <h4>{t('session.addenda')}</h4>
          {session.addenda.map((a) => (
            <div key={a.id} className="addendum" data-testid="addendum">
              <div className="ro-label">
                {formatDate(a.createdAt.slice(0, 10), locale)} {a.createdAt.slice(11, 16)} UTC
                {newAddendumIds.includes(a.id) && <span className="badge badge-new">{t('session.addendumNew')}</span>}
              </div>
              <div className="ro-value">{a.text}</div>
            </div>
          ))}
          <p className="help">{t('session.addendumHelp')}</p>
          <div className="field">
            <label htmlFor={`addendum-${session.id}`}>{t('session.addAddendum')}</label>
            <textarea id={`addendum-${session.id}`} rows={2} maxLength={20000} value={draft} onChange={(e) => setDraft(e.target.value)} autoComplete="off" />
          </div>
          <button
            type="button"
            className="btn"
            disabled={!draft.trim()}
            onClick={() => {
              onAddAddendum(draft);
              setDraft('');
            }}
          >
            {t('session.addendumSave')}
          </button>
        </section>
      </div>
    </article>
  );
}
