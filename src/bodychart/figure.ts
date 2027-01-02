/**
 * Body chart figure and region definitions. This file is data only: replace it
 * (or a brand's body.json) to change the drawing without touching any logic.
 *
 * Coordinates use a 200 x 440 view box. The figure faces the viewer in the
 * front view and faces away in the back view. Region shapes are given for the
 * viewer's LEFT half (x <= 100) and mirrored for the right half; the client's
 * side is derived from the view (see regions.ts).
 *
 * The outline was drawn for this project (scripts/generate-figure.mjs).
 */
import type { ViewId } from '../domain/types';
import { CLOSEUP_FIGURE, CLOSEUP_REGIONS } from './closeups';
import { FOOT_ZONE_CHARTS, type FootZoneChart } from './footZones';

export const VIEW_BOX = { width: 200, height: 440 } as const;

export interface FigureArt {
  /** Filled and stroked outline paths (SVG path data). */
  outline: string[];
  /** Thin detail lines drawn on top (SVG path data). */
  details: string[];
  /** What a tap on this drawing means, when it is not the view's usual REGIONS (the foot zone charts). */
  regions?: RegionDef[];
  /** Close-ups only: titles of the chart's parts (translated as `caption.<id>`). */
  captions?: Array<{ id: CaptionId; x: number; y: number }>;
  /** Letters on small regions, explained in a key beside the chart: the circles among the foot zones. */
  letters?: Array<{ id: string; letter: string; x: number; y: number }>;
}

export type CaptionId = 'face' | 'fromAbove' | 'backOfHands' | 'palms' | 'topOfFeet' | 'soles' | 'innerSides' | 'outerSides';

const BODY = 'M91,60 C87.8,62.7 92.5,72.2 90,76 C87.5,79.8 80.7,81 76,83 C71.3,85 65.8,85.7 62,88 C58.2,90.3 55.2,92.5 53,97 C50.8,101.5 50.2,106.2 49,115 C47.8,123.8 47,138.3 46,150 C45,161.7 44,174.2 43,185 C42,195.8 41.3,206.8 40,215 C38.7,223.2 36.5,228.8 35,234 C33.5,239.2 31.3,242.2 31,246 C30.7,249.8 31.3,255 33,257 C34.7,259 38.8,259.5 41,258 C43.2,256.5 45,252.3 46,248 C47,243.7 46.2,239.2 47,232 C47.8,224.8 49.7,215.3 51,205 C52.3,194.7 53.7,181.7 55,170 C56.3,158.3 57.7,143.7 59,135 C60.3,126.3 62,115.5 63,118 C64,120.5 64.3,138 65,150 C65.7,162 66.8,179.2 67,190 C67.2,200.8 66.8,205.8 66,215 C65.2,224.2 62.5,233.3 62,245 C61.5,256.7 62.2,271.7 63,285 C63.8,298.3 66.2,312.5 67,325 C67.8,337.5 67.3,347.8 68,360 C68.7,372.2 70.2,389.3 71,398 C71.8,406.7 73.7,408 73,412 C72.3,416 67.7,418.8 67,422 C66.3,425.2 64.7,429.5 69,431 C73.3,432.5 88.7,432.8 93,431 C97.3,429.2 94.8,423.8 95,420 C95.2,416.2 94.2,416.3 94,408 C93.8,399.7 93.8,382.7 94,370 C94.2,357.3 94.5,345.3 95,332 C95.5,318.7 96.3,301 97,290 C97.7,279 98.5,270.3 99,266 C99.5,261.7 99.7,264 100,264 C100.3,264 100.5,261.7 101,266 C101.5,270.3 102.3,279 103,290 C103.7,301 104.5,318.7 105,332 C105.5,345.3 105.8,357.3 106,370 C106.2,382.7 106.2,399.7 106,408 C105.8,416.3 104.8,416.2 105,420 C105.2,423.8 102.7,429.2 107,431 C111.3,432.8 126.7,432.5 131,431 C135.3,429.5 133.7,425.2 133,422 C132.3,418.8 127.7,416 127,412 C126.3,408 128.2,406.7 129,398 C129.8,389.3 131.3,372.2 132,360 C132.7,347.8 132.2,337.5 133,325 C133.8,312.5 136.2,298.3 137,285 C137.8,271.7 138.5,256.7 138,245 C137.5,233.3 134.8,224.2 134,215 C133.2,205.8 132.8,200.8 133,190 C133.2,179.2 134.3,162 135,150 C135.7,138 136,120.5 137,118 C138,115.5 139.7,126.3 141,135 C142.3,143.7 143.7,158.3 145,170 C146.3,181.7 147.7,194.7 149,205 C150.3,215.3 152.2,224.8 153,232 C153.8,239.2 153,243.7 154,248 C155,252.3 156.8,256.5 159,258 C161.2,259.5 165.3,259 167,257 C168.7,255 169.3,249.8 169,246 C168.7,242.2 166.5,239.2 165,234 C163.5,228.8 161.3,223.2 160,215 C158.7,206.8 158,195.8 157,185 C156,174.2 155,161.7 154,150 C153,138.3 152.2,123.8 151,115 C149.8,106.2 149.2,101.5 147,97 C144.8,92.5 141.8,90.3 138,88 C134.2,85.7 128.7,85 124,83 C119.3,81 112.5,79.8 110,76 C107.5,72.2 112.2,62.7 109,60 C105.8,57.3 94.2,57.3 91,60 Z';
const HEAD = 'M76,34 C76,17 87,6 100,6 C113,6 124,17 124,34 C124,51 113,63 100,63 C87,63 76,51 76,34 Z';

/** The front and back body views. A brand can replace these two; the close-ups are always the default. */
export type BodyFigure = Record<'front' | 'back', FigureArt>;

export const DEFAULT_FIGURE: Record<ViewId, FigureArt> = {
  ...CLOSEUP_FIGURE,
  front: {
    outline: [BODY, HEAD],
    details: ['M88,262 L100,248 L112,262'],
  },
  back: {
    outline: [BODY, HEAD],
    details: ['M100,84 L100,236', 'M86,248 C92,252 108,252 114,248'],
  },
};

export type RegionShape =
  | { kind: 'rect'; x0: number; y0: number; x1: number; y1: number }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { kind: 'polygon'; points: ReadonlyArray<readonly [number, number]> };

export interface RegionDef {
  id: string;
  /** Sided regions get the client's left or right; others are always 'center'. */
  sided: boolean;
  /** For sided regions that cross the midline: within this distance of x = 100 the side is 'center'. */
  midline?: number;
  /** For sided regions found on one of the client's sides only (e.g. the liver zone of the right foot). */
  only?: 'left' | 'right';
  shape: RegionShape;
}

const rect = (x0: number, y0: number, x1: number, y1: number): RegionShape => ({ kind: 'rect', x0, y0, x1, y1 });

const ARMS_AND_LEGS = (lower: Array<[string, RegionShape]>): RegionDef[] => [
  { id: 'upperArm', sided: true, shape: rect(36, 104, 62, 170) },
  { id: 'elbow', sided: true, shape: rect(34, 170, 60, 190) },
  { id: 'forearm', sided: true, shape: rect(30, 190, 58, 232) },
  { id: 'hand', sided: true, shape: rect(26, 232, 52, 262) },
  ...lower.map(([id, shape]) => ({ id, sided: true, shape })),
];

/** Regions are tested in order; the first match wins. */
export const REGIONS: Record<ViewId, RegionDef[]> = {
  ...CLOSEUP_REGIONS,
  front: [
    { id: 'head', sided: false, shape: { kind: 'ellipse', cx: 100, cy: 34, rx: 26, ry: 30 } },
    { id: 'neck', sided: false, shape: rect(84, 62, 116, 82) },
    { id: 'shoulder', sided: true, shape: rect(46, 80, 92, 104) },
    { id: 'chest', sided: true, midline: 5, shape: rect(62, 104, 100, 160) },
    { id: 'abdomen', sided: true, midline: 8, shape: rect(62, 160, 100, 215) },
    { id: 'hip', sided: true, midline: 4, shape: rect(58, 215, 100, 262) },
    ...ARMS_AND_LEGS([
      ['thigh', rect(60, 262, 100, 322)],
      ['knee', rect(62, 322, 99, 348)],
      ['lowerLeg', rect(64, 348, 99, 402)],
      ['ankle', rect(64, 402, 99, 414)],
      ['foot', rect(60, 414, 99, 436)],
    ]),
  ],
  back: [
    { id: 'backOfHead', sided: false, shape: { kind: 'ellipse', cx: 100, cy: 34, rx: 26, ry: 30 } },
    { id: 'neck', sided: false, shape: rect(84, 62, 116, 82) },
    { id: 'shoulder', sided: true, shape: rect(46, 80, 92, 104) },
    { id: 'upperBack', sided: true, midline: 5, shape: rect(62, 104, 100, 165) },
    { id: 'lowerBack', sided: true, midline: 5, shape: rect(62, 165, 100, 222) },
    { id: 'sacrum', sided: true, midline: 8, shape: rect(90, 222, 100, 252) },
    { id: 'buttock', sided: true, shape: rect(58, 222, 100, 268) },
    ...ARMS_AND_LEGS([
      ['backOfThigh', rect(60, 268, 100, 322)],
      ['backOfKnee', rect(62, 322, 99, 348)],
      ['calf', rect(64, 348, 99, 402)],
      ['ankle', rect(64, 402, 99, 414)],
      ['heel', rect(60, 414, 99, 436)],
    ]),
  ],
};

/** The figure for every view: the brand's body views and choice of foot zone chart, if it has them. The other close-ups are always the default. */
export function figureWith(body?: BodyFigure | null, footZoneChart?: FootZoneChart): Record<ViewId, FigureArt> {
  const footZones = footZoneChart && Object.hasOwn(FOOT_ZONE_CHARTS, footZoneChart) ? FOOT_ZONE_CHARTS[footZoneChart] : DEFAULT_FIGURE.footZones;
  return { ...DEFAULT_FIGURE, ...(body ? { front: body.front, back: body.back } : {}), footZones };
}
