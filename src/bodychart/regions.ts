import type { Side, ViewId } from '../domain/types';
import { REGIONS, VIEW_BOX, type RegionDef, type RegionShape } from './figure';
import { FOOT_ZONE_CHARTS } from './footZones';
import { mirrorShape, shapeContains } from './shapes';

const MID = VIEW_BOX.width / 2;

/** Views where the client faces the viewer. In the others left is on the left: seen from behind, or as the client sees their own hands and feet. */
const FACING_VIEWER: readonly ViewId[] = ['front', 'head'];

/**
 * The client's own side for a point on screen. When the client faces the
 * viewer, the viewer's left is the client's RIGHT.
 */
export function clientSideAt(view: ViewId, viewerX: number): 'left' | 'right' {
  const onViewerLeft = viewerX < MID;
  if (FACING_VIEWER.includes(view)) return onViewerLeft ? 'right' : 'left';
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
    const hit = region.sided ? shapeContains(region.shape, mirroredX, y) : shapeContains(region.shape, x, y);
    if (!hit || (region.only && region.only !== clientSideAt(view, x))) continue;
    if (!region.sided) return { regionId: region.id, side: 'center' };
    if (region.midline !== undefined && Math.abs(x - MID) < region.midline) return { regionId: region.id, side: 'center' };
    return { regionId: region.id, side: clientSideAt(view, x) };
  }
  return null;
}

/** Where a region is drawn, on both halves of the view or on the only side it has. */
export function shapesOf(view: ViewId, regionId: string, regions: RegionDef[] = REGIONS[view]): RegionShape[] {
  return regions
    .filter((r) => r.id === regionId)
    .flatMap((r) => {
      if (!r.sided) return [r.shape];
      const onViewerLeft = r.only !== (clientSideAt(view, 0) === 'left' ? 'right' : 'left');
      const onViewerRight = r.only !== clientSideAt(view, 0);
      return [...(onViewerLeft ? [r.shape] : []), ...(onViewerRight ? [mirrorShape(r.shape, VIEW_BOX.width)] : [])];
    });
}

/** Every region list: the views, and the other foot zone charts a clinic can choose. */
export const ALL_REGIONS: ReadonlyArray<readonly [ViewId, RegionDef[]]> = [
  ...(Object.entries(REGIONS) as Array<[ViewId, RegionDef[]]>),
  ...Object.values(FOOT_ZONE_CHARTS).map((c) => ['footZones', c.regions] as const),
];

export function allRegionIds(): string[] {
  return [...new Set(ALL_REGIONS.flatMap(([, list]) => list.map((r) => r.id)))].sort();
}
