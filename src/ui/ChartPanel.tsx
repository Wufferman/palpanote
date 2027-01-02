import { useEffect, useRef, useState, type ReactNode } from 'react';
import { REGIONS, figureWith, type FigureArt, type RegionDef } from '../bodychart/figure';
import { ZONE_GROUPS, ZONE_GROUP_IDS } from '../bodychart/footZones';
import { describeMarking } from '../domain/markingText';
import { BODY_VIEWS, LAYERS, MARKING_TYPES, VIEWS, hasIntensity, layerFor, newId, withType, type LayerId, type Marking, type MarkingType, type ViewId } from '../domain/types';
import { LOCALE_TAGS, hasKey, markingTextLabels } from '../i18n';
import { copiedMarkings } from '../state/store';
import { usePref, type ChartView } from '../state/prefs';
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
  return figureWith(brand.bodyFigure, brand.footZoneChart);
}

export function ChartPanel({ markings, previous, canUndo, canRedo, onChange, onUndo, onRedo }: Props) {
  const { t } = useUi();
  const figure = useFigure();
  const labels = markingTextLabels(t);
  // Remembered on this device (src/state/prefs.ts): fixed values only, never client data.
  const [view, setView] = usePref('view', defaultView());
  const shownViews: readonly ViewId[] = view === 'both' ? BODY_VIEWS : view === 'all' ? VIEWS : [view];
  const [zone, setZone] = useState('');
  // Markings on a part that is not shown are always mentioned, never silently hidden.
  const elsewhere = VIEWS.filter((v) => !shownViews.includes(v) && markings.some((m) => m.view === v));
  const countOn = (v: ViewId) => markings.filter((m) => m.view === v).length;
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
  const [zoneColors, setZoneColors] = usePref('zoneColors', true);
  const [optionsOpen, setOptionsOpen] = usePref('optionsOpen', false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const selected = markings.find((m) => m.id === selectedId) ?? null;
  const intensity = selected?.intensity ?? null;
  /** Another part of the body, with the given marking selected, if any. */
  const openView = (v: ChartView, markingId: string | null = null) => {
    setView(v);
    setSelectedId(markingId);
    setMessage('');
  };
  const update = (id: string, patch: Partial<Marking>) => onChange(markings.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  // On a narrow screen the editor lies over the lower part of the figure.
  // Move the page just enough to keep the marking in sight.
  const editorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const marking = selectedId && document.querySelector(`.chart-panel [data-marking="${CSS.escape(selectedId)}"]`);
    if (!editorRef.current || !marking) return;
    // Near the top of the chart the editor moves along with the page, so measure again after each step.
    for (let i = 0; i < 4; i++) {
      const e = editorRef.current.getBoundingClientRect();
      const m = marking.getBoundingClientRect();
      const beside = m.right < e.left || m.left > e.right;
      if (beside || m.bottom <= e.top - 8) return;
      window.scrollBy(0, m.bottom - e.top + 24);
    }
  }, [selectedId]);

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
      <div className="chart-choices">
        <MarkChoice id="mark" type={type} layer={layerFor(type, layer)} onType={setType} onLayer={setLayer} />
        <div className="choice">
          <label htmlFor="chart-view">{t('session.view')}</label>
          <select id="chart-view" value={view} onChange={(e) => openView(e.target.value as ChartView)} data-testid="view">
            {VIEW_ORDER.map((v) => (
              <option key={v} value={v}>
                {t(`chart.${v}`)}
              </option>
            ))}
          </select>
        </div>
        {view === 'footZones' && <ZoneFinder regions={figure.footZones.regions ?? REGIONS.footZones} value={zone} onChange={setZone} />}
      </div>
      {elsewhere.length > 0 && (
        <div className="elsewhere" data-testid="elsewhere">
          <span className="help">{t('chart.elsewhere')}</span>
          {elsewhere.map((v) => (
            <button key={v} type="button" className="chip" onClick={() => openView(v)} data-testid={`also-${v}`}>
              {t(`chart.${v}`)} ({countOn(v)})
            </button>
          ))}
        </div>
      )}
      <p className="help chart-help">
        {t(view === 'all' ? 'chart.allHelp' : 'chart.help')} {view === 'footZones' && t('zones.note')}
      </p>

      <div className="chart-work">
      <div className="chart-main">
      {view === 'all' ? (
        <Overview markings={markings} previous={showPrevious && previous ? previous : undefined} figure={figure} visible={visible} onOpen={openView} />
      ) : (
      <div className={view === 'both' ? 'chart-pair chart-pair-edit' : 'chart-single'}>
        {shownViews.map((v) => (
          <BodyChart
            key={v}
            view={v}
            compact={view === 'both'}
            figure={figure[v]}
            highlight={v === 'footZones' ? zone : null}
            zoneColors={v === 'footZones' && zoneColors}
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
      )}
        <div className="btn-row chart-undo">
          <button type="button" className="btn" onClick={onUndo} disabled={!canUndo} aria-keyshortcuts="Control+Z Meta+Z" title={`${t('chart.undo')} (Ctrl/⌘+Z)`} data-testid="undo">
            ↶ {t('chart.undo')}
          </button>
          {canRedo && (
            <button type="button" className="btn" onClick={onRedo} aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y" title={`${t('chart.redo')} (Ctrl/⌘+Shift+Z)`} data-testid="redo">
              ↷ {t('chart.redo')}
            </button>
          )}
        </div>
      </div>
      <div className="chart-side">
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}

      {selected && (
        <div ref={editorRef} className="marking-editor" role="region" aria-label={t('marking.edit')} data-testid="marking-editor">
          <div className="editor-head">
            <p className="editor-title">{describeMarking(selected, labels)}</p>
            <button type="button" className="btn btn-primary" onClick={() => setSelectedId(null)} data-testid="marking-done">
              {t('marking.done')}
            </button>
          </div>
          <div className="chart-choices">
            <MarkChoice
              id="edit"
              type={selected.type}
              layer={selected.layer}
              onType={(mt) => onChange(markings.map((m) => (m.id === selected.id ? withType(m, mt) : m)))}
              onLayer={(l) => update(selected.id, { layer: l })}
            />
          </div>
          {intensity !== null && (
            <>
            <IntensityField id="intensity" label={t('marking.intensity')} value={intensity} onChange={(v) => update(selected.id, { intensity: v })} />
            {selected.intensityAfter !== null && (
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
            {intensity !== null && selected.intensityAfter === null && (
              <button type="button" className="btn btn-small" onClick={() => update(selected.id, { intensityAfter: intensity })} data-testid="add-after">
                {t('marking.addAfter')}
              </button>
            )}
            <button
              type="button"
              className="btn btn-small btn-danger"
              onClick={() => {
                onChange(markings.filter((m) => m.id !== selected.id));
                setSelectedId(null);
              }}
            >
              {t('marking.delete')}
            </button>
          </div>
        </div>
      )}

      {view === 'footZones' && (
        <>
          <label className="check">
            <input type="checkbox" checked={zoneColors} onChange={(e) => setZoneColors(e.target.checked)} data-testid="zone-colors-toggle" />
            {t('zones.colors')}
          </label>
          {zoneColors && (
            <ul className="zone-groups" aria-label={t('zones.colors')} data-testid="zone-groups">
              {ZONE_GROUP_IDS.map((g) => (
                <li key={g}>
                  <svg width={18} height={18} aria-hidden="true">
                    <rect width={18} height={18} fill={ZONE_GROUPS[g].color} />
                  </svg>
                  {t(`zoneGroup.${g}`)}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {view === 'footZones' && figure.footZones.letters && <ZoneKey letters={figure.footZones.letters} value={zone} onChange={setZone} />}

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

const VIEW_ORDER: readonly ChartView[] = ['both', 'all', ...VIEWS];

/** Front and back together, as on paper, unless the screen is too narrow to hit the right spot. */
function defaultView(): ChartView {
  return window.matchMedia('(width >= 600px)').matches ? 'both' : 'front';
}

interface OverviewProps {
  markings: Marking[];
  previous: Marking[] | undefined;
  figure: Record<ViewId, FigureArt>;
  visible: Record<LayerId, boolean>;
  onOpen: (view: ViewId, markingId?: string | null) => void;
}

/** Every chart at once, small, with the number of markings on each. Only for looking: a tap opens that chart. */
function Overview({ markings, previous, figure, visible, onOpen }: OverviewProps) {
  const { t } = useUi();
  return (
    <div className="chart-all" data-testid="overview">
      {VIEWS.map((v) => {
        const count = markings.filter((m) => m.view === v).length;
        return (
          <div key={v} className={count > 0 ? 'overview-card overview-marked' : 'overview-card'}>
            <button type="button" className="chip" onClick={() => onOpen(v)} data-testid={`open-${v}`}>
              {t(`chart.${v}`)} ({count})
            </button>
            <BodyChart view={v} figure={figure[v]} markings={markings} previous={previous} visibleLayers={visible} readOnly compact largeSymbols onSelect={(id) => onOpen(v, id)} />
          </div>
        );
      })}
    </div>
  );
}

/** Points out a zone on the foot chart by name. It only shows where the zone is; it marks nothing. */
/** The name of a zone on its own, as in a list. */
function useZoneName(): (id: string) => string {
  const { t } = useUi();
  return (id) => {
    const key = `region.${id}`;
    const text = hasKey(key) ? t(key) : id;
    return text.charAt(0).toLocaleUpperCase() + text.slice(1);
  };
}

/** What the letters on the chart stand for. A tap points the zone out, and marks nothing. */
function ZoneKey({ letters, value, onChange }: { letters: NonNullable<FigureArt['letters']>; value: string; onChange: (id: string) => void }) {
  const { t } = useUi();
  const name = useZoneName();
  return (
    <ul className="zone-key" aria-label={t('zones.key')} data-testid="zone-key">
      {letters
        .filter((l, i) => letters.findIndex((other) => other.id === l.id) === i)
        .map((l) => (
          <li key={l.id}>
            <button type="button" className="chip" aria-pressed={value === l.id} onClick={() => onChange(value === l.id ? '' : l.id)}>
              <strong>{l.letter}</strong> {name(l.id)}
            </button>
          </li>
        ))}
    </ul>
  );
}

function ZoneFinder({ regions, value, onChange }: { regions: RegionDef[]; value: string; onChange: (id: string) => void }) {
  const { t, locale } = useUi();
  const name = useZoneName();
  const ids = [...new Set(regions.map((r) => r.id))].filter((id) => id.startsWith('zone'));
  const sorted = ids.sort((a, b) => name(a).localeCompare(name(b), LOCALE_TAGS[locale]));
  return (
    <div className="choice">
      <label htmlFor="find-zone">{t('zones.find')}</label>
      <select id="find-zone" value={value} onChange={(e) => onChange(e.target.value)} data-testid="find-zone">
        <option value="">{t('zones.none')}</option>
        {sorted.map((id) => (
          <option key={id} value={id}>
            {name(id)}
          </option>
        ))}
      </select>
    </div>
  );
}

interface MarkChoiceProps {
  id: string;
  type: MarkingType;
  layer: LayerId;
  onType: (type: MarkingType) => void;
  onLayer: (layer: LayerId) => void;
}

/** What is marked and who noticed it: for the next marking, or for the one being edited. */
function MarkChoice({ id, type, layer, onType, onLayer }: MarkChoiceProps) {
  const { t } = useUi();
  return (
    <>
      <div className="choice">
        <label htmlFor={`${id}-type`}>{t(id === 'edit' ? 'marking.type' : 'chart.type')}</label>
        <div className="choice-symbol">
          <SymbolIcon type={type} layer={layer} />
          <select id={`${id}-type`} value={type} onChange={(e) => onType(e.target.value as MarkingType)} data-testid={`${id}-type`}>
            {MARKING_TYPES.map((mt) => (
              <option key={mt} value={mt}>
                {t(`typeLabel.${mt}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="choice">
        <label htmlFor={`${id}-layer`}>{t('chart.layer')}</label>
        <select id={`${id}-layer`} value={layer} disabled={!hasIntensity(type)} onChange={(e) => onLayer(e.target.value as LayerId)} data-testid={`${id}-layer`}>
          {LAYERS.map((l) => (
            <option key={l} value={l}>
              {t(`who.${l}`)}
            </option>
          ))}
        </select>
      </div>
    </>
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
