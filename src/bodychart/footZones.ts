/**
 * Foot zones, for reflexologists (zone therapists): the soles and both sides of
 * the feet, divided into zones. Charts differ between schools, so a clinic can
 * choose one (`footZoneChart` in brand.json). The names only say which part of
 * the foot was marked, as on the therapist's own chart; they say nothing about
 * the organ itself. Sources and choices: docs/DECISIONS.md, D39.
 *
 * 200 x 440 view box. As the client sees their own feet: the LEFT foot is on the
 * LEFT. Shapes are given for the viewer's left half and mirrored.
 *   top:    the soles as footprints, big toes towards the middle;
 *   middle: the inner sides, toes towards the middle;
 *   bottom: the outer sides, toes outwards.
 * The shapes of the inner and outer sides below are written with the toes the other way, and
 * turned within their half by `turnSides`.
 * Zones found on one foot only (liver, heart, ...) have `only`.
 *
 * Zone ids start with "zone" and mean the same in every chart. The lines between
 * the zones are worked out from the same shapes that decide what a tap means, so
 * they can never disagree.
 */
import type { FigureArt, RegionDef, RegionShape } from './figure';
import { FOOT, INNER_NAIL, INNER_SIDE, OUTER_SIDE, SMALL_TOES_FROM_SIDE, move, pathOf, polygonOf, type Outline, type P } from './footShape';
import { mirrorShape, shapeContains } from './shapes';

const MID = 100;
const f = (n: number) => String(Math.round(n * 10) / 10);
const rect = (x0: number, y0: number, x1: number, y1: number): RegionShape => ({ kind: 'rect', x0, y0, x1, y1 });
const oval = (cx: number, cy: number, rx: number, ry: number): RegionShape => ({ kind: 'ellipse', cx, cy, rx, ry });
const poly = (...points: P[]): RegionShape => ({ kind: 'polygon', points });
const zone = (id: string, shape: RegionShape, only?: 'left' | 'right'): RegionDef => ({ id, sided: true, shape, ...(only ? { only } : {}) });

/** The pads of the four small toes. */
const SMALL_TOES = poly([6, 22], [71, 22], [71, 50], [56, 50], [56, 56], [41, 56], [41, 62], [27, 62], [27, 69], [6, 69]);

// Zones are tested in order; the first match wins. A rectangle may reach outside the foot.

/** A common international chart. */
const STANDARD: RegionDef[] = [
  // Sole: toes
  zone('zoneNeck', rect(71, 62, 99, 73)),
  zone('zoneHead', rect(71, 20, 99, 62)),
  zone('zoneSinuses', SMALL_TOES),
  zone('zoneEyes', rect(41, 50, 71, 76)),
  zone('zoneEars', poly([6, 62], [41, 62], [41, 80], [6, 87])),
  // Sole: ball
  zone('zoneThyroid', rect(71, 73, 99, 90)),
  zone('zoneHeart', oval(61, 99, 9, 10), 'left'),
  zone('zoneShoulder', rect(6, 80, 25, 112)),
  zone('zoneLungs', rect(25, 76, 71, 112)),
  zone('zoneChest', rect(71, 90, 99, 112)),
  zone('zoneSolarPlexus', oval(53, 117, 8, 6)),
  zone('zoneDiaphragm', rect(6, 112, 99, 121)),
  // Sole: arch
  zone('zoneGallbladder', oval(36, 139, 6, 6), 'right'),
  zone('zoneAdrenals', oval(62, 139, 5, 4.5)),
  zone('zoneKidneys', oval(56, 152, 7, 9)),
  zone('zoneLiver', rect(6, 121, 54, 148), 'right'),
  zone('zoneSpleen', rect(6, 121, 36, 148), 'left'),
  zone('zoneStomach', rect(36, 121, 99, 134)),
  zone('zonePancreas', rect(36, 134, 99, 148)),
  zone('zoneTransverseColon', rect(6, 148, 92, 170)),
  zone('zoneIleocaecalValve', oval(38, 200, 6, 6), 'right'),
  zone('zoneAscendingColon', rect(6, 170, 38, 208), 'right'),
  zone('zoneDescendingColon', rect(6, 170, 38, 208), 'left'),
  zone('zoneBladder', oval(72, 200, 8, 8)),
  zone('zoneSmallIntestine', rect(38, 170, 90, 208)),
  // Sole: heel
  zone('zoneSigmoidColon', rect(10, 208, 90, 217), 'left'),
  zone('zoneSciaticNerve', rect(10, 224, 90, 232)),
  zone('zonePelvis', rect(10, 208, 90, 252)),
  // Inner side
  zone('zoneUterusProstate', oval(84, 311, 7, 6)),
  zone('zoneGroin', poly([48, 288], [62, 278], [70, 287], [56, 300])),
  zone('zoneCervicalSpine', rect(0, 310, 19, 340)),
  zone('zoneThoracicSpine', rect(19, 320, 44, 340)),
  zone('zoneLumbarSpine', rect(44, 320, 68, 340)),
  zone('zoneSacrum', rect(68, 320, 99, 340)),
  zone('innerSideOfFoot', rect(1, 266, 99, 342)),
  // Outer side
  zone('zoneOvariesTestes', oval(16, 401, 7, 6)),
  zone('zoneGroin', poly([52, 378], [38, 368], [30, 377], [44, 390])),
  zone('zoneShoulder', poly([62, 410], [80, 410], [80, 400], [99, 400], [99, 430], [62, 430])),
  zone('zoneArm', rect(46, 410, 62, 430)),
  zone('zoneKnee', rect(31, 410, 46, 430)),
  zone('zoneHip', rect(16, 410, 31, 430)),
  zone('outerSideOfFoot', rect(1, 356, 99, 432)),
];

/** A detailed chart as used in Denmark, with Olesens punkt, the ureters, the sympathetic trunk and the lymph zones. */
const DANISH: RegionDef[] = [
  // Sole: toes
  zone('zonePituitary', oval(84.5, 43, 5.5, 5.5)),
  zone('zoneMedulla', rect(84, 62, 99, 72)),
  zone('zoneNeck', rect(71, 62, 84, 78)),
  zone('zoneHead', rect(71, 20, 99, 62)),
  zone('zoneSinuses', SMALL_TOES),
  zone('zoneEyes', rect(41, 50, 71, 66)),
  zone('zoneCirculation', rect(41, 66, 71, 78)),
  zone('zoneEars', poly([6, 62], [41, 62], [41, 80], [6, 87])),
  // Sole: ball
  zone('zoneThyroid', rect(76, 72, 99, 87)),
  zone('zoneHeart', oval(72, 98, 9, 9), 'left'),
  zone('zoneShoulder', rect(6, 80, 23, 128)),
  zone('zoneSolarPlexus', oval(50, 114, 7, 6)),
  zone('zoneLungs', rect(23, 76, 99, 113)),
  zone('zoneDiaphragm', rect(23, 113, 99, 119)),
  // Sole: arch
  zone('zoneGallbladder', oval(31, 141, 6, 5.5), 'right'),
  zone('zoneAdrenals', oval(59, 137, 6, 5)),
  zone('zoneKidneys', oval(52, 151, 8, 11)),
  zone('zoneBladder', oval(74, 198, 7, 8)),
  zone('zoneUreter', poly([53, 161], [58, 159], [64, 176], [71, 190], [67, 194], [59, 178])),
  zone('zoneLiver', rect(6, 119, 52, 152), 'right'),
  zone('zoneSpleen', rect(6, 119, 42, 152), 'left'),
  zone('zoneStomach', rect(42, 119, 99, 134)),
  zone('zonePancreas', rect(42, 134, 99, 145)),
  zone('zoneDuodenum', rect(42, 145, 99, 152)),
  zone('zoneTransverseColon', rect(6, 152, 92, 166)),
  zone('zoneIleocaecalValve', oval(32, 203, 6, 5.5), 'right'),
  zone('zoneAscendingColon', rect(6, 166, 37, 211), 'right'),
  zone('zoneDescendingColon', rect(6, 166, 37, 211), 'left'),
  zone('zoneOlesen', oval(65, 208, 5.5, 5), 'left'),
  zone('zoneSigmoidColon', rect(37, 202, 90, 211), 'left'),
  zone('zoneSmallIntestine', rect(37, 166, 90, 211)),
  // Sole: heel
  zone('zoneLowerBack', rect(10, 211, 90, 220)),
  zone('zonePelvis', rect(10, 220, 90, 252)),
  // Inner side
  zone('zoneSciaticNerve', poly([87, 292], [99, 292], [99, 320], [90, 320])),
  zone('zoneUterusProstate', oval(80, 310, 7, 6)),
  zone('zoneLumbarNerve', oval(65, 306, 6, 6)),
  zone('zoneLymph', poly([48, 288], [62, 276], [70, 285], [56, 299])),
  zone('zoneSympatheticTrunk', rect(19, 315, 68, 322)),
  zone('zoneCervicalSpine', rect(0, 310, 19, 340)),
  zone('zoneThoracicSpine', rect(19, 322, 44, 340)),
  zone('zoneLumbarSpine', rect(44, 322, 68, 340)),
  zone('zoneSacrum', rect(68, 320, 99, 340)),
  zone('zoneRibs', rect(20, 290, 50, 315)),
  zone('innerSideOfFoot', rect(1, 266, 99, 342)),
  // Outer side
  zone('zoneSciaticNerve', poly([13, 382], [1, 382], [1, 410], [10, 410])),
  zone('zoneOvariesTestes', oval(20, 400, 7, 6)),
  zone('zoneLymph', poly([52, 378], [38, 366], [30, 375], [44, 389])),
  zone('zoneShoulder', poly([62, 410], [80, 410], [80, 400], [99, 400], [99, 430], [62, 430])),
  zone('zoneArm', rect(46, 410, 62, 430)),
  zone('zoneKnee', rect(31, 410, 46, 430)),
  zone('zoneHip', rect(16, 410, 31, 430)),
  zone('zoneRibs', rect(50, 380, 80, 405)),
  zone('outerSideOfFoot', rect(1, 356, 99, 432)),
];

/**
 * Soft colours for the parts of the body, so that the chart is quicker to read.
 * Only a way to find a zone: the colours say nothing about a finding. Paler than
 * the marking symbols, and no yellow, which points a zone out.
 */
export const ZONE_GROUPS = {
  head: { color: '#e3d3f2', zones: ['zoneHead', 'zonePituitary', 'zoneMedulla', 'zoneNeck', 'zoneSinuses', 'zoneEyes', 'zoneEars'] },
  chest: { color: '#f8ced4', zones: ['zoneHeart', 'zoneCirculation', 'zoneLungs', 'zoneChest', 'zoneRibs', 'zoneDiaphragm'] },
  digestion: {
    color: '#f7d9b8',
    zones: [
      'zoneLiver', 'zoneGallbladder', 'zoneStomach', 'zonePancreas', 'zoneDuodenum', 'zoneSmallIntestine', 'zoneIleocaecalValve',
      'zoneAscendingColon', 'zoneTransverseColon', 'zoneDescendingColon', 'zoneSigmoidColon', 'zoneOlesen',
    ],
  },
  urinary: { color: '#b9dcf5', zones: ['zoneKidneys', 'zoneUreter', 'zoneBladder'] },
  glands: { color: '#f0bfe2', zones: ['zoneThyroid', 'zoneAdrenals', 'zoneUterusProstate', 'zoneOvariesTestes'] },
  joints: {
    color: '#c9e6c3',
    zones: ['zoneShoulder', 'zoneArm', 'zoneKnee', 'zoneHip', 'zonePelvis', 'zoneLowerBack', 'zoneCervicalSpine', 'zoneThoracicSpine', 'zoneLumbarSpine', 'zoneSacrum'],
  },
  nerves: { color: '#b5e3dc', zones: ['zoneSolarPlexus', 'zoneSciaticNerve', 'zoneLumbarNerve', 'zoneSympatheticTrunk', 'zoneLymph', 'zoneGroin', 'zoneSpleen'] },
} as const;
export type ZoneGroup = keyof typeof ZONE_GROUPS;
export const ZONE_GROUP_IDS = Object.keys(ZONE_GROUPS) as ZoneGroup[];

/** The colour of a zone, or none for the plain sides of the foot. */
export function zoneColor(id: string): string | undefined {
  return Object.values(ZONE_GROUPS).find((g) => (g.zones as readonly string[]).includes(id))?.color;
}

// ---- The drawing ----

const INNER_TO_OUTER = 90; // the outer sides are drawn this much lower
const same = (p: P): P => p;
const mirror = ([x, y]: P): P => [2 * MID - x, y];
const down = ([x, y]: P): P => [x, y + INNER_TO_OUTER];
/** Turns a side view within its half of the chart. */
const turn = ([x, y]: P): P => [MID - x, y];
const CLOSED = [FOOT, move(INNER_SIDE, turn), move(OUTER_SIDE, down)];
/** Drawn over the foot, and open where they join it. */
const TOES = SMALL_TOES_FROM_SIDE.map(({ toe }) => move(toe, down));
const BELOW_SOLES = 256;
const top = (s: RegionShape) => (s.kind === 'rect' ? s.y0 : s.kind === 'ellipse' ? s.cy : Math.min(...s.points.map((p) => p[1])));
const turnSides = (regions: RegionDef[]) => regions.map((r) => (top(r.shape) > BELOW_SOLES ? { ...r, shape: mirrorShape(r.shape, MID) } : r));
/** The drawn feet of the viewer's left half, as polygons. */
export const FOOT_AREAS = [...CLOSED, ...TOES].map(polygonOf);

/** Points around a shape in small steps. Corners are kept when a straight run is shortened. */
function perimeter(s: RegionShape): Array<{ p: P; corner: boolean }> {
  if (s.kind === 'ellipse') {
    return Array.from({ length: 25 }, (_, i) => {
      const a = (i / 24) * 2 * Math.PI;
      return { p: [s.cx + s.rx * Math.cos(a), s.cy + s.ry * Math.sin(a)], corner: true };
    });
  }
  const points: readonly P[] = s.kind === 'polygon' ? s.points : [[s.x0, s.y0], [s.x1, s.y0], [s.x1, s.y1], [s.x0, s.y1]];
  return points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length]!;
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2);
    return Array.from({ length: steps + 1 }, (_, n) => ({
      p: [a[0] + ((b[0] - a[0]) * n) / steps, a[1] + ((b[1] - a[1]) * n) / steps] as P,
      corner: n === 0 || n === steps,
    }));
  });
}

/** The visible edges of the zones on one foot: inside the drawing, and not covered by a zone that comes first. */
function zoneLines(regions: RegionDef[], side: 'left' | 'right'): string[] {
  const zones = regions.filter((r) => !r.only || r.only === side);
  const write = (p: P) => (side === 'left' ? p : mirror(p)).map(f).join(',');
  return zones.flatMap((z, i) => {
    if (!z.id.startsWith('zone')) return [];
    const runs: P[][] = [];
    let run: Array<{ p: P; corner: boolean }> = [];
    const flush = () => {
      if (run.length > 1) runs.push(run.filter((q, n) => q.corner || n === 0 || n === run.length - 1).map((q) => q.p));
      run = [];
    };
    for (const q of perimeter(z.shape)) {
      const onFoot = FOOT_AREAS.some((points) => shapeContains({ kind: 'polygon', points }, ...q.p));
      if (onFoot && !zones.slice(0, i).some((before) => shapeContains(before.shape, ...q.p))) run.push(q);
      else flush();
    }
    flush();
    return runs.length ? [runs.map((r) => `M${r.map(write).join(' L')}`).join(' ')] : [];
  });
}

/** Ankle bones and nails, for the viewer's left half. */
const SIDE_DETAILS: Outline[] = [
  { start: [17, 295], curves: [[[17, 287], [28, 287], [28, 295]]] },
  move(INNER_NAIL, turn),
  { start: [72, 387], curves: [[[72, 379], [83, 379], [83, 387]]] },
  ...SMALL_TOES_FROM_SIDE.map(({ nail }) => move(nail, down)),
];

const bothFeet = <T>(build: (to: (p: P) => P) => T[]): T[] => [...build(same), ...build(mirror)];

/** A letter for each circle, from the toes down: too small to hold a name, so the app lists the names beside the chart. */
function letters(regions: RegionDef[]): NonNullable<FigureArt['letters']> {
  const ids: string[] = [];
  return regions
    .flatMap((r) => (r.shape.kind === 'ellipse' ? [{ ...r, cx: r.shape.cx, cy: r.shape.cy }] : []))
    .sort((a, b) => a.cy - b.cy)
    .flatMap(({ id, only, cx, cy }) => {
      if (!ids.includes(id)) ids.push(id);
      const letter = String.fromCharCode(65 + ids.indexOf(id));
      return [...(only === 'right' ? [] : [{ id, letter, x: cx, y: cy }]), ...(only === 'left' ? [] : [{ id, letter, x: 2 * MID - cx, y: cy }])];
    });
}

const chart = (regions: RegionDef[]): FigureArt & { regions: RegionDef[] } => ({
  regions,
  outline: bothFeet((to) => [...CLOSED.map((o) => pathOf(move(o, to))), ...TOES.map((o) => pathOf(move(o, to), false))]),
  details: [...bothFeet((to) => SIDE_DETAILS.map((o) => pathOf(move(o, to), false))), ...zoneLines(regions, 'right'), ...zoneLines(regions, 'left')],
  letters: letters(regions),
  captions: [
    { id: 'soles', x: 100, y: 14 },
    { id: 'innerSides', x: 100, y: 262 },
    { id: 'outerSides', x: 100, y: 354 },
  ],
});

/** The charts a clinic can choose between. */
export const FOOT_ZONE_CHARTS = { standard: chart(turnSides(STANDARD)), danish: chart(turnSides(DANISH)) };
export type FootZoneChart = keyof typeof FOOT_ZONE_CHARTS;
