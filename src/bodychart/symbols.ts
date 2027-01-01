import type { LayerId, MarkingType } from '../domain/types';

/**
 * Marking symbols. Types differ by BOTH shape and colour, so they remain
 * distinguishable without colour vision. Layers differ by fill: the client's
 * experience is filled, the therapist's findings are drawn as an outline.
 */
export const TYPE_STYLE: Record<MarkingType, { color: string; shape: string }> = {
  pain: { color: '#B42318', shape: 'circle' },
  tension: { color: '#9A4A00', shape: 'square' },
  reducedMobility: { color: '#1D4ED8', shape: 'triangle' },
  scar: { color: '#6B21A8', shape: 'diamond' },
  avoid: { color: '#1F2937', shape: 'octagon' },
  needle: { color: '#0F766E', shape: 'plus' },
};

/** SVG path data for a symbol centred on (0, 0) with radius r. */
export function symbolPath(type: MarkingType, r: number): string {
  const f = (n: number) => Math.round(n * 100) / 100;
  switch (type) {
    case 'pain':
      return `M${f(-r)},0 A${f(r)},${f(r)} 0 1,0 ${f(r)},0 A${f(r)},${f(r)} 0 1,0 ${f(-r)},0 Z`;
    case 'tension': {
      const s = r * 0.86;
      return `M${f(-s)},${f(-s)} L${f(s)},${f(-s)} L${f(s)},${f(s)} L${f(-s)},${f(s)} Z`;
    }
    case 'reducedMobility':
      return `M0,${f(-r * 1.1)} L${f(r * 1.05)},${f(r * 0.75)} L${f(-r * 1.05)},${f(r * 0.75)} Z`;
    case 'scar':
      return `M0,${f(-r * 1.15)} L${f(r * 1.15)},0 L0,${f(r * 1.15)} L${f(-r * 1.15)},0 Z`;
    case 'avoid': {
      const pts = Array.from({ length: 8 }, (_, i) => {
        const a = Math.PI / 8 + (i * Math.PI) / 4;
        return `${f(Math.cos(a) * r * 1.05)},${f(Math.sin(a) * r * 1.05)}`;
      });
      return `M${pts.join(' L')} Z`;
    }
    case 'needle': {
      // A plus sign: where a needle was placed. Narrow arms keep the exact spot visible.
      const a = r * 1.15;
      const w = r * 0.32;
      return `M${f(-w)},${f(-a)} L${f(w)},${f(-a)} L${f(w)},${f(-w)} L${f(a)},${f(-w)} L${f(a)},${f(w)} L${f(w)},${f(w)} L${f(w)},${f(a)} L${f(-w)},${f(a)} L${f(-w)},${f(w)} L${f(-a)},${f(w)} L${f(-a)},${f(-w)} L${f(-w)},${f(-w)} Z`;
    }
  }
}

export function isFilled(layer: LayerId): boolean {
  return layer === 'client';
}

/** Symbols grow with the recorded intensity (0: 75 %, 5: 100 %, 10: 125 %). Needles have no intensity and keep their size. */
export function symbolScale(intensity: number | null): number {
  return intensity === null ? 1 : 0.75 + 0.05 * intensity;
}
