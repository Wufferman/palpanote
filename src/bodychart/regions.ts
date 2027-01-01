import type { Side, ViewId } from '../domain/types';
import { REGIONS, VIEW_BOX, type RegionDef, type RegionShape } from './figure';

const MID = VIEW_BOX.width / 2;

function contains(shape: RegionShape, x: number, y: number): boolean {
  if (shape.kind === 'rect') return x >= shape.x0 && x <= shape.x1 && y >= shape.y0 && y <= shape.y1;
  const dx = (x - shape.cx) / shape.rx;
  const dy = (y - shape.cy) / shape.ry;
  return dx * dx + dy * dy <= 1;
}

/**
 * The client's side for a point on screen. In the front view the client faces
 * the viewer, so the viewer's left is the client's RIGHT. In the back view the
 * viewer looks at the client's back, so the viewer's left is the client's LEFT.
 */
export function clientSideAt(view: ViewId, viewerX: number): 'left' | 'right' {
  const onViewerLeft = viewerX < MID;
  // Only the back view is seen from behind; the close-ups are drawn like the front.
  if (view !== 'back') return onViewerLeft ? 'right' : 'left';
  return onViewerLeft ? 'left' : 'right';
}

/** The viewer-left x where the client's given side is drawn, for labels. */
export function viewerHalfOf(view: ViewId, side: 'left' | 'right'): 'viewerLeft' | 'viewerRight' {
  return clientSideAt(view, 0) === side ? 'viewerLeft' : 'viewerRight';
}

export interface RegionHit {
  regionId: string;
  side: Side;
}

/** Finds the region at normalised coordinates (0-1). Returns null outside the figure. */
export function regionAt(view: ViewId, nx: number, ny: number, regions: RegionDef[] = REGIONS[view]): RegionHit | null {
  const x = nx * VIEW_BOX.width;
  const y = ny * VIEW_BOX.height;
  const mirroredX = x <= MID ? x : 2 * MID - x;
  for (const region of regions) {
    const hit = region.sided ? contains(region.shape, mirroredX, y) : contains(region.shape, x, y);
    if (!hit) continue;
    if (!region.sided) return { regionId: region.id, side: 'center' };
    if (region.midline !== undefined && Math.abs(x - MID) < region.midline) return { regionId: region.id, side: 'center' };
    return { regionId: region.id, side: clientSideAt(view, x) };
  }
  return null;
}

export function allRegionIds(): string[] {
  return [...new Set(Object.values(REGIONS).flatMap((list) => list.map((r) => r.id)))].sort();
}
