import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { VIEW_BOX, type FigureArt, type RegionShape } from '../bodychart/figure';
import { zoneColor } from '../bodychart/footZones';
import { shapesOf, regionAt, viewerHalfOf, type RegionHit } from '../bodychart/regions';
import { TYPE_STYLE, isFilled, symbolPath, symbolScale } from '../bodychart/symbols';
import { describeOnChart, intensityText } from '../domain/markingText';
import type { LayerId, Marking, ViewId } from '../domain/types';
import { markingTextLabels } from '../i18n';
import { useUi } from './context';

export interface BodyChartProps {
  view: ViewId;
  figure: FigureArt;
  markings: Marking[];
  previous?: Marking[] | undefined;
  visibleLayers: Record<LayerId, boolean>;
  readOnly?: boolean;
  /** Short side labels, for two charts side by side. The sides are always the client's. */
  compact?: boolean;
  /** Foot zones: fill the zones with the colour of their group. */
  zoneColors?: boolean;
  /** Larger symbols, so that they stand out on a small chart. */
  largeSymbols?: boolean;
  selectedId?: string | null;
  /** Region to point out on the chart, on every side it is found. */
  highlight?: string | null;
  onPlace?: (x: number, y: number, hit: RegionHit) => void;
  onMove?: (id: string, x: number, y: number, hit: RegionHit) => void;
  onSelect?: (id: string | null) => void;
  onDelete?: (id: string) => void;
  onOutside?: () => void;
}

const W = VIEW_BOX.width;
const H = VIEW_BOX.height;
const MAX_ZOOM = 4;
const TAP_SLOP = 8;
/** How close (in view box units at 100 %) a pencil or mouse must be to pick an existing marking. Fingers get the larger hit circle. */
const PRECISE_HIT = 8;
/** A touch this soon after the pencil is taken for the resting hand, not a tap. */
const PALM_MS = 700;

interface Zoom {
  scale: number;
  cx: number;
  cy: number;
}

type Gesture =
  | { kind: 'none' }
  | { kind: 'tap'; x: number; y: number; moved: boolean }
  | { kind: 'drag'; id: string; x: number; y: number; moved: boolean }
  | { kind: 'pan'; x: number; y: number }
  /** (fx, fy): the point of the figure that stays between the fingers. */
  | { kind: 'pinch'; dist: number; scale: number; fx: number; fy: number };

function clampZoom(z: Zoom): Zoom {
  const scale = Math.min(MAX_ZOOM, Math.max(1, z.scale));
  const hw = W / (2 * scale);
  const hh = H / (2 * scale);
  return { scale, cx: Math.min(W - hw, Math.max(hw, z.cx)), cy: Math.min(H - hh, Math.max(hh, z.cy)) };
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, Math.round(n * 10000) / 10000));

export function BodyChart(props: BodyChartProps) {
  const { view, figure, markings, previous, visibleLayers, readOnly = false, selectedId = null } = props;
  const { t } = useUi();
  const labels = markingTextLabels(t);
  const svgRef = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture>({ kind: 'none' });
  const pen = useRef({ id: -1, lastUsed: -Infinity });
  const [zoom, setZoom] = useState<Zoom>({ scale: 1, cx: W / 2, cy: H / 2 });
  const [dragPos, setDragPos] = useState<{ id: string; x: number; y: number } | null>(null);
  const [cursor, setCursor] = useState({ x: 0.5, y: 0.3 });
  const helpId = useId();
  const clipId = useId();

  const vbW = W / zoom.scale;
  const vbH = H / zoom.scale;
  const viewBox = `${zoom.cx - vbW / 2} ${zoom.cy - vbH / 2} ${vbW} ${vbH}`;

  function toNormalised(clientX: number, clientY: number): { x: number; y: number } | null {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return null;
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return { x: p.x / W, y: p.y / H };
  }

  /** The zoom that shows figure point (fx, fy) at the given screen position. */
  function zoomAround(scale: number, fx: number, fy: number, clientX: number, clientY: number): Zoom | null {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    const s = Math.min(MAX_ZOOM, Math.max(1, scale));
    const dx = ((clientX - rect.left) / rect.width - 0.5) * (W / s);
    const dy = ((clientY - rect.top) / rect.height - 0.5) * (H / s);
    return clampZoom({ scale: s, cx: fx - dx, cy: fy - dy });
  }

  // Trackpad pinch and ctrl+wheel zoom. Needs a non-passive listener.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoom((z) => clampZoom({ ...z, scale: z.scale * Math.exp(-e.deltaY / 200) }));
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  /** The visible marking nearest to a point, if it is within `max` view box units. */
  function nearestWithin(p: { x: number; y: number }, max: number): string | undefined {
    let best: { id: string; d: number } | undefined;
    for (const m of markings) {
      if (m.view !== view || !visibleLayers[m.layer]) continue;
      const d = Math.hypot((p.x - m.x) * W, (p.y - m.y) * H);
      if (d <= max && (!best || d < best.d)) best = { id: m.id, d };
    }
    return best?.id;
  }

  function onPointerDown(e: PointerEvent<SVGSVGElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType === 'pen') {
      // The pencil takes over from a hand already resting on the screen.
      pen.current = { id: e.pointerId, lastUsed: e.timeStamp };
      pointers.current.clear();
      setDragPos(null);
    } else if (e.pointerType === 'touch' && (pen.current.id !== -1 || e.timeStamp - pen.current.lastUsed < PALM_MS)) return;
    svgRef.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const mid = toNormalised((a.x + b.x) / 2, (a.y + b.y) / 2);
      gesture.current = { kind: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y), scale: zoom.scale, fx: (mid?.x ?? 0.5) * W, fy: (mid?.y ?? 0.5) * H };
      setDragPos(null);
      return;
    }
    if (pointers.current.size > 2) return;
    const markingEl = (e.target as Element).closest('[data-marking]');
    let id = markingEl?.getAttribute('data-marking');
    // With a pencil or mouse, markings can be placed close to each other.
    const picked = id && !readOnly && e.pointerType !== 'touch' ? markings.find((m) => m.id === id) : undefined;
    const at = picked ? toNormalised(e.clientX, e.clientY) : null;
    if (picked && at && Math.hypot((at.x - picked.x) * W, (at.y - picked.y) * H) > PRECISE_HIT / zoom.scale) id = nearestWithin(at, PRECISE_HIT / zoom.scale);
    if (id && !readOnly) gesture.current = { kind: 'drag', id, x: e.clientX, y: e.clientY, moved: false };
    else if (id && readOnly) {
      gesture.current = { kind: 'none' };
      props.onSelect?.(id);
    } else gesture.current = { kind: 'tap', x: e.clientX, y: e.clientY, moved: false };
  }

  function onPointerMove(e: PointerEvent<SVGSVGElement>) {
    if (!pointers.current.has(e.pointerId)) return;
    const last = pointers.current.get(e.pointerId)!;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (g.kind === 'pinch' && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const next = g.dist > 0 ? zoomAround((g.scale * dist) / g.dist, g.fx, g.fy, (a.x + b.x) / 2, (a.y + b.y) / 2) : null;
      if (next) setZoom(next);
      return;
    }
    if (g.kind === 'drag') {
      if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < TAP_SLOP / 2) return;
      g.moved = true;
      const p = toNormalised(e.clientX, e.clientY);
      if (p) setDragPos({ id: g.id, x: clamp01(p.x), y: clamp01(p.y) });
      return;
    }
    if (g.kind === 'tap' && Math.hypot(e.clientX - g.x, e.clientY - g.y) > TAP_SLOP) {
      gesture.current = zoom.scale > 1 ? { kind: 'pan', x: e.clientX, y: e.clientY } : { ...g, moved: true };
      return;
    }
    if (g.kind === 'pan') {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const ux = vbW / rect.width;
      const uy = vbH / rect.height;
      setZoom((z) => clampZoom({ ...z, cx: z.cx - (e.clientX - last.x) * ux, cy: z.cy - (e.clientY - last.y) * uy }));
    }
  }

  function onPointerUp(e: PointerEvent<SVGSVGElement>) {
    if (e.pointerId === pen.current.id) pen.current = { id: -1, lastUsed: e.timeStamp };
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (g.kind === 'pinch') {
      if (pointers.current.size === 0) gesture.current = { kind: 'none' };
      return;
    }
    gesture.current = { kind: 'none' };
    if (e.type === 'pointercancel') {
      setDragPos(null);
      return;
    }
    if (g.kind === 'drag') {
      setDragPos(null);
      if (!g.moved) {
        props.onSelect?.(g.id);
        return;
      }
      const p = toNormalised(e.clientX, e.clientY);
      const hit = p ? regionAt(view, p.x, p.y, figure.regions) : null;
      if (p && hit) props.onMove?.(g.id, clamp01(p.x), clamp01(p.y), hit);
      else props.onOutside?.();
      return;
    }
    if (g.kind === 'tap' && !g.moved && !readOnly) {
      const p = toNormalised(e.clientX, e.clientY);
      if (!p) return;
      const hit = regionAt(view, p.x, p.y, figure.regions);
      if (hit) props.onPlace?.(clamp01(p.x), clamp01(p.y), hit);
      else props.onOutside?.();
    } else if (g.kind === 'tap' && !g.moved && readOnly) props.onSelect?.(null);
  }

  function onKeyDown(e: KeyboardEvent<SVGSVGElement>) {
    const step = e.shiftKey ? 0.005 : 0.02;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      setCursor((c) => ({ x: clamp01(c.x + move[0]), y: clamp01(c.y + move[1] * (W / H)) }));
    } else if ((e.key === 'Enter' || e.key === ' ') && !readOnly) {
      e.preventDefault();
      const hit = regionAt(view, cursor.x, cursor.y, figure.regions);
      if (hit) props.onPlace?.(cursor.x, cursor.y, hit);
      else props.onOutside?.();
    } else if (e.key === '+' || e.key === '=') setZoom((z) => clampZoom({ ...z, scale: z.scale * 1.25 }));
    else if (e.key === '-') setZoom((z) => clampZoom({ ...z, scale: z.scale / 1.25 }));
  }

  function onMarkingKey(e: KeyboardEvent<SVGGElement>, m: Marking) {
    const step = e.shiftKey ? 0.005 : 0.01;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[e.key];
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      props.onSelect?.(m.id);
    } else if (readOnly) {
      return;
    } else if (move) {
      e.preventDefault();
      e.stopPropagation();
      const x = clamp01(m.x + move[0]);
      const y = clamp01(m.y + move[1] * (W / H));
      const hit = regionAt(view, x, y, figure.regions);
      if (hit) props.onMove?.(m.id, x, y, hit);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      e.stopPropagation();
      props.onDelete?.(m.id);
    }
  }

  const size = (props.largeSymbols ? 1.7 : 1) / zoom.scale;
  const r = 5.5 * size;
  const hitR = 15 / zoom.scale;
  const stroke = 1.7 * size;
  const shown = markings.filter((m) => m.view === view && visibleLayers[m.layer]);
  const ghosts = (previous ?? []).filter((m) => m.view === view && visibleLayers[m.layer]);
  const half = viewerHalfOf(view, 'right');
  const right = props.compact ? 'chart.clientRightShort' : 'chart.clientRight';
  const left = props.compact ? 'chart.clientLeftShort' : 'chart.clientLeft';
  const leftLabel = t(half === 'viewerLeft' ? right : left);
  const rightLabel = t(half === 'viewerLeft' ? left : right);
  const viewName = t(`chart.${view}`);

  return (
    <div className="chart">
      <div className="chart-sides" aria-hidden="true">
        <span data-testid="label-viewer-left">← {leftLabel}</span>
        <span className="chart-view-name">{viewName}</span>
        <span data-testid="label-viewer-right">{rightLabel} →</span>
      </div>
      <svg
        ref={svgRef}
        className="chart-svg"
        viewBox={viewBox}
        role="group"
        aria-label={t('chart.label', { view: viewName })}
        aria-describedby={helpId}
        tabIndex={0}
        data-testid={`chart-${view}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <rect x={0} y={0} width={W} height={H} className="chart-bg" />
        {figure.outline.map((d, i) => (
          <path key={`o${i}`} d={d} className="figure-outline" strokeWidth={1.2 / zoom.scale} />
        ))}
        {(props.highlight || props.zoneColors) && (
          <>
            <clipPath id={clipId}>
              {figure.outline.map((d, i) => (
                <path key={i} d={d} />
              ))}
              {/* An empty corner below the figure: without it Chromium leaves a faint line along the lower edge of the clip. */}
              <path d={`M0,${H - 1} h1 v1 h-1 Z`} />
            </clipPath>
            {props.zoneColors && (
              // The first match decides what a tap means, so it is drawn last.
              <g clipPath={`url(#${clipId})`} className="zone-colors" data-testid="zone-colors">
                {(figure.regions ?? []).toReversed().flatMap((region, i) => {
                  const color = zoneColor(region.id);
                  // A region without a colour still covers what is below it.
                  return shapesOf(view, region.id, [region]).map((s, n) => <Shape key={`${i}-${n}`} shape={s} fill={color ?? 'white'} />);
                })}
              </g>
            )}
            {props.highlight && (
              <g clipPath={`url(#${clipId})`} className="region-highlight" data-testid="highlight">
                {shapesOf(view, props.highlight, figure.regions).map((s, i) => (
                  <Shape key={i} shape={s} />
                ))}
              </g>
            )}
          </>
        )}
        {figure.details.map((d, i) => (
          <path key={`d${i}`} d={d} className="figure-detail" strokeWidth={0.8 / zoom.scale} />
        ))}
        <line x1={W / 2} x2={W / 2} y1={0} y2={H} className="figure-midline" strokeWidth={0.4 / zoom.scale} />
        {figure.captions?.map((c) => (
          <text key={c.id} x={c.x} y={c.y} className="figure-caption" textAnchor="middle" fontSize={7}>
            {t(`caption.${c.id}`)}
          </text>
        ))}
        {!props.compact &&
          figure.letters?.map((l) => (
            <text key={`${l.id}-${l.x}`} x={l.x} y={l.y + 2.3} className="zone-letter" textAnchor="middle" fontSize={6.5} aria-hidden="true">
              {l.letter}
            </text>
          ))}
        {ghosts.map((m) => (
          <g key={`g${m.id}`} transform={`translate(${m.x * W} ${m.y * H})`} className="marking-ghost" aria-hidden="true">
            <path d={symbolPath(m.type, r * symbolScale(m.intensity))} fill={isFilled(m.layer) ? TYPE_STYLE[m.type].color : 'white'} stroke={TYPE_STYLE[m.type].color} strokeWidth={stroke} />
          </g>
        ))}
        {shown.map((m) => {
          const pos = dragPos?.id === m.id ? dragPos : m;
          const color = TYPE_STYLE[m.type].color;
          const selected = selectedId === m.id;
          const text = describeOnChart(m, labels);
          return (
            <g
              key={m.id}
              data-marking={m.id}
              data-testid="marking"
              data-type={m.type}
              data-layer={m.layer}
              transform={`translate(${pos.x * W} ${pos.y * H})`}
              className={selected ? 'marking marking-selected' : 'marking'}
              role="button"
              tabIndex={0}
              aria-label={t('chart.markingLabel', { text, layer: t(`layer.${m.layer}`) })}
              aria-pressed={selected}
              onKeyDown={(e) => onMarkingKey(e, m)}
            >
              <circle r={hitR} className="marking-hit" />
              {selected && <circle r={r * 1.9} className="marking-ring" strokeWidth={stroke} />}
              <path d={symbolPath(m.type, r * symbolScale(m.intensity))} fill={isFilled(m.layer) ? color : 'white'} stroke={color} strokeWidth={stroke} />
              {m.intensity !== null && (
                <text x={r * 1.25} y={r * 2.1} className="marking-intensity" fontSize={8 * size}>
                  {intensityText(m.intensity, m.intensityAfter)}
                </text>
              )}
            </g>
          );
        })}
        {!readOnly && (
          <g className="chart-cursor" transform={`translate(${cursor.x * W} ${cursor.y * H})`} aria-hidden="true">
            <circle r={6 / zoom.scale} strokeWidth={1 / zoom.scale} />
            <path d={`M${-9 / zoom.scale},0 L${9 / zoom.scale},0 M0,${-9 / zoom.scale} L0,${9 / zoom.scale}`} strokeWidth={1 / zoom.scale} />
          </g>
        )}
      </svg>
      <div className="chart-zoom">
        <button type="button" className="icon-btn" onClick={() => setZoom((z) => clampZoom({ ...z, scale: z.scale * 1.4 }))} aria-label={t('chart.zoomIn')} title={t('chart.zoomIn')}>
          +
        </button>
        {zoom.scale > 1 && (
          <>
            <button type="button" className="icon-btn" onClick={() => setZoom((z) => clampZoom({ ...z, scale: z.scale / 1.4 }))} aria-label={t('chart.zoomOut')} title={t('chart.zoomOut')}>
              −
            </button>
            <button type="button" className="icon-btn" onClick={() => setZoom({ scale: 1, cx: W / 2, cy: H / 2 })} aria-label={t('chart.zoomReset')} title={t('chart.zoomReset')}>
              ⤢
            </button>
          </>
        )}
      </div>
      <p id={helpId} className="sr-only">
        {readOnly ? '' : `${t('chart.help')} ${t('chart.keyboardHelp')}`}
      </p>
    </div>
  );
}

function Shape({ shape: s, fill }: { shape: RegionShape; fill?: string | undefined }) {
  if (s.kind === 'rect') return <rect x={s.x0} y={s.y0} width={s.x1 - s.x0} height={s.y1 - s.y0} fill={fill} />;
  if (s.kind === 'ellipse') return <ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill={fill} />;
  return <polygon points={s.points.map((p) => p.join(',')).join(' ')} fill={fill} />;
}

/** A small symbol for legends and buttons. */
export function SymbolIcon({ type, layer = 'client', size = 22 }: { type: Marking['type']; layer?: LayerId; size?: number }) {
  const color = TYPE_STYLE[type].color;
  return (
    <svg width={size} height={size} viewBox="-10 -10 20 20" aria-hidden="true" className="symbol-icon">
      <path d={symbolPath(type, 6.5)} fill={isFilled(layer) ? color : 'white'} stroke={color} strokeWidth={1.8} />
    </svg>
  );
}
