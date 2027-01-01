/**
 * Close-up charts: head, hands and feet. Drawn in the same 200 x 440 view box
 * as the body, so zoom, placing and the PDF work the same way.
 *
 * Every close-up is drawn as the front view is: the client's RIGHT side is on
 * the viewer's LEFT. The two halves of each chart show:
 *   head:  the face from the front (top), the head seen from above, forehead
 *          towards the viewer (bottom);
 *   hands: the backs of the hands, thumbs towards the middle (top), and the
 *          palms, thumbs outwards (bottom), as the client holds them up;
 *   feet:  the tops of the feet (top) and the soles (bottom), big toes towards
 *          the middle, as seen from the foot end of the couch.
 *
 * Region shapes are given for the viewer's left half (x <= 100) and mirrored,
 * as in figure.ts. The drawing was made for this project.
 */
import type { FigureArt, RegionDef, RegionShape } from './figure';

type P = readonly [number, number];
const MID = 100;
const f = (n: number) => String(Math.round(n * 100) / 100);
const mirrorX = (x: number) => 2 * MID - x;

function ellipse(cx: number, cy: number, rx: number, ry: number): string {
  return `M${f(cx - rx)},${f(cy)} A${f(rx)},${f(ry)} 0 1,0 ${f(cx + rx)},${f(cy)} A${f(rx)},${f(ry)} 0 1,0 ${f(cx - rx)},${f(cy)} Z`;
}

/** A rounded bar from base a to tip b (a finger or toe). */
function capsule(a: P, b: P, r: number): string {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dy);
  const [nx, ny] = [(-dy / len) * r, (dx / len) * r];
  return `M${f(a[0] + nx)},${f(a[1] + ny)} L${f(b[0] + nx)},${f(b[1] + ny)} A${f(r)},${f(r)} 0 0,0 ${f(b[0] - nx)},${f(b[1] - ny)} L${f(a[0] - nx)},${f(a[1] - ny)} Z`;
}

function roundedRect(x0: number, y0: number, x1: number, y1: number, r: number): string {
  return `M${f(x0 + r)},${f(y0)} L${f(x1 - r)},${f(y0)} Q${f(x1)},${f(y0)} ${f(x1)},${f(y0 + r)} L${f(x1)},${f(y1 - r)} Q${f(x1)},${f(y1)} ${f(x1 - r)},${f(y1)} L${f(x0 + r)},${f(y1)} Q${f(x0)},${f(y1)} ${f(x0)},${f(y1 - r)} L${f(x0)},${f(y0 + r)} Q${f(x0)},${f(y0)} ${f(x0 + r)},${f(y0)} Z`;
}

/** Applies a path builder to the viewer's left half and to its mirror image. */
function bothSides(build: (x: (n: number) => number) => string[]): string[] {
  return [...build((n) => n), ...build(mirrorX)];
}

const rect = (x0: number, y0: number, x1: number, y1: number): RegionShape => ({ kind: 'rect', x0, y0, x1, y1 });
const oval = (cx: number, cy: number, rx: number, ry: number): RegionShape => ({ kind: 'ellipse', cx, cy, rx, ry });

// ---- Head ----

const HEAD: FigureArt = {
  outline: [
    ellipse(40, 112, 9, 18),
    ellipse(160, 112, 9, 18),
    ellipse(100, 106, 58, 76),
    // From above: ears, then the skull, with the nose towards the viewer.
    ellipse(39, 338, 7, 14),
    ellipse(161, 338, 7, 14),
    'M92,404 L100,424 L108,404 Z',
    ellipse(100, 332, 62, 78),
  ],
  details: [
    ...bothSides((x) => [
      ellipse(x(78), 100, 10, 5),
      `M${f(x(64))},86 Q${f(x(78))},80 ${f(x(92))},86`,
    ]),
    'M100,102 L93,132 L107,132',
    'M86,152 Q100,160 114,152',
    // Sutures seen from above: sagittal, coronal and lambdoid.
    'M100,262 L100,376',
    'M42,362 Q100,384 158,362',
    'M56,286 Q100,266 144,286',
  ],
  captions: [
    { id: 'face', x: 100, y: 18 },
    { id: 'fromAbove', x: 100, y: 240 },
  ],
};

const HEAD_REGIONS: RegionDef[] = [
  { id: 'ear', sided: true, shape: oval(40, 112, 13, 21) },
  { id: 'eye', sided: true, shape: oval(78, 100, 15, 10) },
  { id: 'temple', sided: true, shape: rect(43, 76, 62, 112) },
  { id: 'forehead', sided: false, shape: oval(100, 60, 52, 32) },
  { id: 'nose', sided: false, shape: rect(91, 104, 109, 136) },
  { id: 'jawJoint', sided: true, shape: oval(53, 126, 9, 11) },
  { id: 'mouth', sided: false, shape: rect(84, 140, 116, 162) },
  { id: 'chin', sided: false, shape: rect(84, 162, 116, 184) },
  { id: 'cheek', sided: true, shape: rect(46, 106, 92, 150) },
  { id: 'jaw', sided: true, shape: rect(50, 150, 100, 180) },
  { id: 'face', sided: false, shape: oval(100, 106, 58, 76) },
  { id: 'frontalBone', sided: false, shape: oval(100, 390, 54, 22) },
  { id: 'occiput', sided: false, shape: oval(100, 268, 46, 20) },
  { id: 'temporalBone', sided: true, shape: rect(30, 314, 54, 364) },
  { id: 'parietal', sided: true, midline: 4, shape: rect(36, 282, 100, 368) },
  { id: 'skull', sided: false, shape: oval(100, 332, 62, 78) },
];

// ---- Hands ----

const FINGERS: Array<{ x: number; top: number }> = [
  { x: 29, top: 66 },
  { x: 42, top: 48 },
  { x: 56, top: 40 },
  { x: 70, top: 48 },
];

/** One hand in the top row (back of the hand, thumb towards the middle), for the viewer's left half. */
function handPaths(x: (n: number) => number, flipWithinHalf: boolean, dy: number): string[] {
  // The palms row is the back row flipped within its half (thumb outwards).
  const hx = (n: number) => x(flipWithinHalf ? 100 - n : n);
  const out: string[] = [];
  for (const finger of FINGERS) out.push(capsule([hx(finger.x), 118 + dy], [hx(finger.x), finger.top + dy], 6.2));
  out.push(capsule([hx(70), 150 + dy], [hx(90), 112 + dy], 7));
  const [a, b] = [hx(20), hx(80)].sort((p, q) => p - q) as [number, number];
  out.push(roundedRect(a, 108 + dy, b, 176 + dy, 12));
  const [c, d] = [hx(30), hx(70)].sort((p, q) => p - q) as [number, number];
  out.push(roundedRect(c, 170 + dy, d, 200 + dy, 6));
  return out;
}

const HANDS: FigureArt = {
  outline: [...bothSides((x) => handPaths(x, false, 0)), ...bothSides((x) => handPaths(x, true, 220))],
  details: [
    // Nails on the backs of the hands, a crease in the palms.
    ...bothSides((x) => FINGERS.map((finger) => ellipse(x(finger.x), finger.top + 2, 3.2, 4.2))),
    ...bothSides((x) => [`M${f(x(74))},372 Q${f(x(48))},352 ${f(x(36))},336`]),
  ],
  captions: [
    { id: 'backOfHands', x: 100, y: 18 },
    { id: 'palms', x: 100, y: 238 },
  ],
};

const HANDS_REGIONS: RegionDef[] = [
  // Backs of the hands (top row): thumb towards the middle.
  { id: 'backOfThumb', sided: true, shape: rect(80, 100, 99, 152) },
  { id: 'backOfFingers', sided: true, shape: rect(18, 32, 80, 110) },
  { id: 'backOfHand', sided: true, shape: rect(18, 110, 82, 172) },
  { id: 'backOfWrist', sided: true, shape: rect(26, 172, 74, 204) },
  // Palms (bottom row): thumb outwards.
  { id: 'palmSideOfThumb', sided: true, shape: rect(1, 320, 20, 372) },
  { id: 'palmSideOfFingers', sided: true, shape: rect(20, 252, 82, 330) },
  { id: 'palm', sided: true, shape: rect(18, 330, 82, 392) },
  { id: 'insideOfWrist', sided: true, shape: rect(26, 392, 74, 424) },
];

// ---- Feet ----

const FOOT = 'M55,196 C40,196 34,181 34,160 C34,130 28,100 30,82 C32,68 44,64 56,66 C70,64 84,68 84,84 C84,108 77,135 77,160 C77,183 70,196 55,196 Z';
const TOES: Array<[number, number, number, number]> = [
  [75, 58, 9.5, 11],
  [61, 52, 6, 7.5],
  [50, 53, 5.5, 7],
  [40, 57, 5, 6.5],
  [32, 64, 4.5, 5.5],
];

function footPaths(x: (n: number) => number, dy: number): string[] {
  const body = FOOT.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, px: string, py: string) => `${f(x(Number(px)))},${f(Number(py) + dy)}`);
  return [...TOES.map(([cx, cy, rx, ry]) => ellipse(x(cx), cy + dy, rx, ry)), body];
}

const FEET: FigureArt = {
  outline: [...bothSides((x) => footPaths(x, 0)), ...bothSides((x) => footPaths(x, 220))],
  details: [
    // Nails on the tops of the feet, creases in the soles.
    ...bothSides((x) => TOES.map(([cx, cy, rx, ry]) => ellipse(x(cx), cy - ry * 0.45, rx * 0.5, ry * 0.35))),
    ...bothSides((x) => [`M${f(x(40))},318 Q${f(x(55))},312 ${f(x(80))},318`, `M${f(x(42))},384 Q${f(x(55))},390 ${f(x(70))},384`]),
  ],
  captions: [
    { id: 'topOfFeet', x: 100, y: 18 },
    { id: 'soles', x: 100, y: 238 },
  ],
};

const FEET_REGIONS: RegionDef[] = [
  // Tops of the feet (top row).
  { id: 'topOfToes', sided: true, shape: rect(24, 40, 88, 70) },
  { id: 'topOfFoot', sided: true, shape: rect(28, 70, 86, 150) },
  { id: 'frontOfAnkle', sided: true, shape: rect(30, 150, 82, 200) },
  // Soles (bottom row).
  { id: 'undersideOfToes', sided: true, shape: rect(24, 260, 88, 290) },
  { id: 'ballOfFoot', sided: true, shape: rect(26, 290, 88, 330) },
  { id: 'arch', sided: true, shape: rect(28, 330, 84, 380) },
  { id: 'heel', sided: true, shape: rect(30, 380, 82, 420) },
];

export const CLOSEUP_FIGURE = { head: HEAD, hands: HANDS, feet: FEET } as const;
export const CLOSEUP_REGIONS = { head: HEAD_REGIONS, hands: HANDS_REGIONS, feet: FEET_REGIONS } as const;
