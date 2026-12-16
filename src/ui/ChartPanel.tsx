import { useState } from 'react';
import { DEFAULT_FIGURE, type FigureArt } from '../bodychart/figure';
import { describeMarking } from '../domain/markingText';
import { LAYERS, MARKING_TYPES, VIEWS, hasIntensity, layerFor, newId, withType, type LayerId, type Marking, type MarkingType, type ViewId } from '../domain/types';
import { markingTextLabels } from '../i18n';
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
  return brand.bodyFigure ?? DEFAULT_FIGURE;
}

export function ChartPanel({ markings, previous, canUndo, canRedo, onChange, onUndo, onRedo }: Props) {
  const { t } = useUi();
  const figure = useFigure();
  const labels = markingTextLabels(t);
  const [view, setView] = useState<ViewId>('front');
  const [type, setType] = useState<MarkingType>('tension');
  const [layer, setLayer] = useState<LayerId>('therapist');
  const [visible, setVisible] = useState<Record<LayerId, boolean>>({ client: true, therapist: true });
  const [showPrevious, setShowPrevious] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const selected = markings.find((m) => m.id === selectedId) ?? null;
  const intensity = selected?.intensity ?? null;
  const update = (id: string, patch: Partial<Marking>) => onChange(markings.map((m) => (m.id === id ? { ...m, ...patch } : m)));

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
      <div className="toolbar">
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
      </div>
      <div className="toolbar toolbar-split">
        <div className="segmented" role="radiogroup" aria-label={t('session.view')}>
          {VIEWS.map((v) => (
            <button key={v} type="button" role="radio" aria-checked={view === v} className={view === v ? 'seg seg-on' : 'seg'} onClick={() => setView(v)} data-testid={`view-${v}`}>
              {t(v === 'front' ? 'chart.front' : 'chart.back')}
            </button>
          ))}
        </div>
        <div className="btn-row">
          <button type="button" className="btn" onClick={onUndo} disabled={!canUndo} data-testid="undo">
            ↶ {t('chart.undo')}
          </button>
          <button type="button" className="btn" onClick={onRedo} disabled={!canRedo} data-testid="redo">
            ↷ {t('chart.redo')}
          </button>
        </div>
      </div>

      <BodyChart
        view={view}
        figure={figure[view]}
        markings={markings}
        previous={showPrevious && previous ? previous : undefined}
        visibleLayers={visible}
        selectedId={selectedId}
        onPlace={(x, y, hit) => {
          const m: Marking = { id: newId(), view, regionId: hit.regionId, side: hit.side, x, y, layer: layerFor(type, layer), type, intensity: hasIntensity(type) ? 5 : null, note: '' };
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
            <div className="intensity">
              <label htmlFor="intensity">
                {t('marking.intensity')}: <strong data-testid="intensity-value">{intensity}</strong>/10
              </label>
              <div className="intensity-row">
                <button type="button" className="icon-btn" aria-label="−1" onClick={() => update(selected.id, { intensity: Math.max(0, intensity - 1) })}>
                  −
                </button>
                <input id="intensity" type="range" min={0} max={10} step={1} value={intensity} onChange={(e) => update(selected.id, { intensity: Number(e.target.value) })} />
                <button type="button" className="icon-btn" aria-label="+1" onClick={() => update(selected.id, { intensity: Math.min(10, intensity + 1) })}>
                  +
                </button>
              </div>
            </div>
            </>
          )}
          <div className="field">
            <label htmlFor="marking-note">{t('marking.note')}</label>
            <input
              id="marking-note"
              type="text"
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

      <details className="options">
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
              onChange([...markings, ...previous.map((m) => ({ ...m, id: newId() }))]);
              setMessage(t('chart.copied', { count: previous.length }));
            }}
          >
            {t('chart.copyLast')}
          </button>
        </fieldset>
      </details>
      <Legend />
    </section>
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
