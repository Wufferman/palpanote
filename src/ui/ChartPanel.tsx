import { useEffect, useState, type ReactNode } from 'react';
import { figureWith, type FigureArt } from '../bodychart/figure';
import { describeMarking } from '../domain/markingText';
import { BODY_VIEWS, CLOSEUP_VIEWS, LAYERS, MARKING_TYPES, hasIntensity, layerFor, newId, withType, type LayerId, type Marking, type MarkingType, type ViewId } from '../domain/types';
import { markingTextLabels } from '../i18n';
import { copiedMarkings } from '../state/store';
import { CHART_VIEWS, usePref, type ChartView } from '../state/prefs';
import { BodyChart, SymbolIcon } from './BodyChart';
import { useUi } from './context';

interface Props {
  markings: Marking[];
  previous: Marking[] | null;
  canUndo: boolean;
  canRedo: boolean;
  onChange: (markings: Marking[]) => void;
  onUndo: () => void;
  onRedo: () => void;
}

export function useFigure(): Record<ViewId, FigureArt> {
  const { brand } = useUi();
  return figureWith(brand.bodyFigure);
}

export function ChartPanel({ markings, previous, canUndo, canRedo, onChange, onUndo, onRedo }: Props) {
  const { t } = useUi();
  const figure = useFigure();
  const labels = markingTextLabels(t);
  // Remembered on this device (src/state/prefs.ts): fixed values only, never client data.
  const [view, setView] = usePref('view', 'front' as ChartView);
  const shownViews: ViewId[] = view === 'both' ? [...BODY_VIEWS] : [view];
  const countOn = (v: ViewId) => markings.filter((m) => m.view === v).length;
  // Close-ups stay out of the way until asked for, but one that is open or has markings is never hidden.
  const [moreViews, setMoreViews] = usePref('moreViews', false);
  const isCloseup = (v: ChartView): v is (typeof CLOSEUP_VIEWS)[number] => (CLOSEUP_VIEWS as readonly string[]).includes(v);
  const offeredViews = CHART_VIEWS.filter((v) => !isCloseup(v) || moreViews || v === view || countOn(v) > 0);
  const [type, setType] = usePref('type', 'tension' as MarkingType);
  const [layer, setLayer] = usePref('layer', 'therapist' as LayerId);
  const [showClient, setShowClient] = usePref('showClient', true);
  const [showTherapist, setShowTherapist] = usePref('showTherapist', true);
  const visible: Record<LayerId, boolean> = { client: showClient, therapist: showTherapist };
  const setVisible = (next: Record<LayerId, boolean>) => {
    if (next.client !== showClient) setShowClient(next.client);
    if (next.therapist !== showTherapist) setShowTherapist(next.therapist);
  };
  const [showPrevious, setShowPrevious] = usePref('showPrevious', false);
  const [optionsOpen, setOptionsOpen] = usePref('optionsOpen', false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const selected = markings.find((m) => m.id === selectedId) ?? null;
  const intensity = selected?.intensity ?? null;
  const update = (id: string, patch: Partial<Marking>) => onChange(markings.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  // Keyboard shortcuts for the chart. Text fields keep their own undo, and an
  // open dialog keeps Escape for itself.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest('input, textarea, select, [contenteditable="true"]') && e.key !== 'Escape') return;
      if (document.querySelector('dialog[open]')) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && !e.altKey && ((key === 'z' && e.shiftKey) || (key === 'y' && !e.shiftKey))) {
        e.preventDefault();
        if (canRedo) onRedo();
      } else if (mod && !e.altKey && key === 'z') {
        e.preventDefault();
        if (canUndo) onUndo();
      } else if (e.key === 'Escape' && selectedId) {
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canUndo, canRedo, onUndo, onRedo, selectedId]);

  return (
    <section className="chart-panel" aria-label={t('session.markings')}>
      <div className="toolbar" role="toolbar" aria-label={t('chart.type')}>
        <div className="segmented" role="radiogroup" aria-label={t('chart.type')}>
          {MARKING_TYPES.map((mt) => (
            <button
              key={mt}
              type="button"
              role="radio"
              aria-checked={type === mt}
              className={type === mt ? 'seg seg-on type-btn' : 'seg type-btn'}
              onClick={() => setType(mt)}
              data-testid={`type-${mt}`}
            >
              <SymbolIcon type={mt} layer={layerFor(mt, layer)} />
              <span>{t(`typeLabel.${mt}`)}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="toolbar toolbar-split">
        <div className="segmented" role="radiogroup" aria-label={t('chart.layer')}>
          {LAYERS.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={layerFor(type, layer) === l}
              className={layerFor(type, layer) === l ? 'seg seg-on' : 'seg'}
              onClick={() => setLayer(l)}
              disabled={!hasIntensity(type) && l !== 'therapist'}
              data-testid={`layer-${l}`}
            >
              {t(`layer.${l}`)}
            </button>
          ))}
        </div>
        <div className="view-choice">
        <div className="segmented" role="radiogroup" aria-label={t('session.view')}>
          {offeredViews.map((v) => {
            const count = v === 'both' ? 0 : countOn(v);
            return (
              <button key={v} type="button" role="radio" aria-checked={view === v} className={view === v ? 'seg seg-on' : 'seg'} onClick={() => setView(v)} data-testid={`view-${v}`}>
                {t(`chart.${v}`)}
                {count > 0 && (
                  <span className="seg-count" data-testid={`view-count-${v}`} aria-label={t('chart.markingsOnView', { count })}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
          <button type="button" className="btn btn-quiet" aria-expanded={moreViews} onClick={() => setMoreViews(!moreViews)} data-testid="more-views">
            {t(moreViews ? 'chart.fewerViews' : 'chart.moreViews')}
          </button>
        </div>
      </div>

      <div className="chart-work">
      <div className="chart-main">
      <div className={view === 'both' ? 'chart-pair chart-pair-edit' : 'chart-single'}>
        {shownViews.map((v) => (
          <BodyChart
            key={v}
            view={v}
            compact={view === 'both'}
            figure={figure[v]}
            markings={markings}
            previous={showPrevious && previous ? previous : undefined}
            visibleLayers={visible}
            selectedId={selectedId}
            onPlace={(x, y, hit) => {
              const m: Marking = { id: newId(), view: v, regionId: hit.regionId, side: hit.side, x, y, layer: layerFor(type, layer), type, intensity: hasIntensity(type) ? 5 : null, intensityAfter: null, note: '' };
              onChange([...markings, m]);
              setSelectedId(m.id);
              setMessage('');
            }}
            onMove={(id, x, y, hit) => update(id, { x, y, regionId: hit.regionId, side: hit.side })}
            onSelect={(id) => setSelectedId(id)}
            onDelete={(id) => {
              onChange(markings.filter((m) => m.id !== id));
              setSelectedId(null);
            }}
            onOutside={() => setMessage(t('chart.outside'))}
          />
        ))}
      </div>
        <div className="btn-row chart-undo">
          <button type="button" className="btn" onClick={onUndo} disabled={!canUndo} aria-keyshortcuts="Control+Z Meta+Z" title={`${t('chart.undo')} (Ctrl/⌘+Z)`} data-testid="undo">
            ↶ {t('chart.undo')}
          </button>
          <button type="button" className="btn" onClick={onRedo} disabled={!canRedo} aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y" title={`${t('chart.redo')} (Ctrl/⌘+Shift+Z)`} data-testid="redo">
            ↷ {t('chart.redo')}
          </button>
        </div>
      </div>
      <div className="chart-side">
      <p className="help">{t('chart.help')}</p>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}

      {selected && (
        <div className="marking-editor" role="region" aria-label={t('marking.edit')} data-testid="marking-editor">
          <p className="editor-title">{describeMarking(selected, labels)}</p>
          <div className="segmented" role="radiogroup" aria-label={t('marking.type')}>
            {MARKING_TYPES.map((mt) => (
              <button key={mt} type="button" role="radio" aria-checked={selected.type === mt} className={selected.type === mt ? 'seg seg-on type-btn' : 'seg type-btn'} onClick={() => onChange(markings.map((m) => (m.id === selected.id ? withType(m, mt) : m)))} aria-label={t(`typeLabel.${mt}`)} title={t(`typeLabel.${mt}`)} data-testid={`edit-type-${mt}`}>
                <SymbolIcon type={mt} layer={layerFor(mt, selected.layer)} />
              </button>
            ))}
          </div>
          {intensity !== null && (
            <>
            <div className="segmented" role="radiogroup" aria-label={t('marking.layer')}>
              {LAYERS.map((l) => (
                <button key={l} type="button" role="radio" aria-checked={selected.layer === l} className={selected.layer === l ? 'seg seg-on' : 'seg'} onClick={() => update(selected.id, { layer: l })}>
                  {t(`layer.${l}`)}
                </button>
              ))}
            </div>
            <IntensityField id="intensity" label={t('marking.intensity')} value={intensity} onChange={(v) => update(selected.id, { intensity: v })} />
            {selected.intensityAfter === null ? (
              <button type="button" className="btn btn-small" onClick={() => update(selected.id, { intensityAfter: intensity })} data-testid="add-after">
                {t('marking.addAfter')}
              </button>
            ) : (
              <IntensityField id="intensity-after" label={t('marking.intensityAfter')} value={selected.intensityAfter} onChange={(v) => update(selected.id, { intensityAfter: v })}>
                <button type="button" className="btn btn-small" onClick={() => update(selected.id, { intensityAfter: null })} data-testid="remove-after">
                  {t('marking.removeAfter')}
                </button>
              </IntensityField>
            )}
            </>
          )}
          <div className="field">
            <label htmlFor="marking-note">{t('marking.note')}</label>
            <input
              id="marking-note"
              type="text"
              autoComplete="off"
              maxLength={1000}
              value={selected.note}
              onChange={(e) => update(selected.id, { note: e.target.value })}
              aria-describedby={intensity === null ? 'marking-note-hint' : undefined}
            />
            {intensity === null && (
              <p id="marking-note-hint" className="help">
                {t('marking.needleNoteHint')}
              </p>
            )}
          </div>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                onChange(markings.filter((m) => m.id !== selected.id));
                setSelectedId(null);
              }}
            >
              {t('marking.delete')}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setSelectedId(null)} data-testid="marking-done">
              {t('marking.done')}
            </button>
          </div>
        </div>
      )}

      <details className="options chart-options" open={optionsOpen} onToggle={(e) => setOptionsOpen(e.currentTarget.open)}>
        <summary>{t('chart.options')}</summary>
        <fieldset className="options-body">
          <legend className="sr-only">{t('chart.show')}</legend>
          {LAYERS.map((l) => (
            <label key={l} className="check">
              <input type="checkbox" checked={visible[l]} onChange={(e) => setVisible({ ...visible, [l]: e.target.checked })} data-testid={`show-${l}`} />
              {t('chart.show')}: {t(`layer.${l}`)}
            </label>
          ))}
          <label className="check">
            <input type="checkbox" checked={showPrevious} disabled={!previous} onChange={(e) => setShowPrevious(e.target.checked)} data-testid="show-previous" />
            {t('chart.previous')}
          </label>
          <button
            type="button"
            className="btn"
            disabled={!previous}
            data-testid="copy-last"
            onClick={() => {
              if (!previous?.length) {
                setMessage(t('chart.nothingToCopy'));
                return;
              }
              onChange([...markings, ...copiedMarkings(previous)]);
              setMessage(t('chart.copied', { count: previous.length }));
            }}
          >
            {t('chart.copyLast')}
          </button>
        </fieldset>
      </details>
      <details className="options" data-testid="legend">
        <summary>{t('legend.explain')}</summary>
        <Legend />
      </details>
      </div>
      </div>
    </section>
  );
}

interface IntensityProps {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  children?: ReactNode;
}

/** An intensity from 0 to 10: a slider with − and + beside it. */
function IntensityField({ id, label, value, onChange, children }: IntensityProps) {
  return (
    <div className="intensity">
      <label htmlFor={id}>
        {label}: <strong data-testid={`${id}-value`}>{value}</strong>/10
      </label>
      <div className="intensity-row">
        <button type="button" className="icon-btn" aria-label={`${label} −1`} onClick={() => onChange(Math.max(0, value - 1))}>
          −
        </button>
        <input id={id} type="range" min={0} max={10} step={1} value={value} onChange={(e) => onChange(Number(e.target.value))} />
        <button type="button" className="icon-btn" aria-label={`${label} +1`} onClick={() => onChange(Math.min(10, value + 1))}>
          +
        </button>
        {children}
      </div>
    </div>
  );
}

export function Legend() {
  const { t } = useUi();
  return (
    <div className="legend" aria-label={t('chart.legend')} role="group">
      {MARKING_TYPES.map((mt) => (
        <span key={mt} className="legend-item">
          {hasIntensity(mt) && <SymbolIcon type={mt} size={18} />}
          <SymbolIcon type={mt} layer="therapist" size={18} />
          {t(`typeLabel.${mt}`)}
        </span>
      ))}
      <span className="legend-item legend-note">{t('legend.filled')}</span>
      <span className="legend-item legend-note">{t('legend.outline')}</span>
      <span className="legend-item legend-note">{t('legend.needle')}</span>
    </div>
  );
}
