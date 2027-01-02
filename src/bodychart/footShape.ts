/**
 * The outline of a foot, shared by the feet chart and the foot zone chart.
 * Given for the client's left foot, drawn on the viewer's left: big toe
 * towards the middle. Drawn for this project.
 */
export type P = readonly [number, number];
/** A start point, then cubic curves: two control points and an end point each. */
export interface Outline {
  start: P;
  curves: ReadonlyArray<readonly [P, P, P]>;
}

/** The sole (or the top) of the foot with its five toes, within x 10-98 and y 24-248. */
export const FOOT: Outline = {
  start: [50, 248],
  curves: [
    [[34, 248], [26, 236], [25, 216]],
    [[24, 190], [13, 165], [11, 130]],
    [[10, 112], [11, 95], [12.5, 84]],
    // Little toe to second toe, each ending in the web to the next one.
    [[9.5, 74], [10, 60], [17, 57.5]],
    [[24, 56], [26.5, 64], [26, 70]],
    [[25.8, 74], [27, 77], [28.5, 78]],
    [[28.5, 72], [25, 63], [25.5, 55]],
    [[26, 45.5], [37, 43.5], [39.5, 52]],
    [[41, 59], [39.5, 66], [42, 72]],
    [[42.5, 64], [39, 54], [40.5, 44]],
    [[42.5, 33.5], [53.5, 33.5], [55, 44]],
    [[56, 53], [53.5, 60], [56.5, 68]],
    [[57.5, 58], [54, 47], [55.5, 36]],
    [[57.5, 25], [70, 25], [71, 37]],
    [[71.5, 48], [68.5, 57], [71, 67]],
    // Big toe, then the ball, the arch and the heel.
    [[73, 60], [70, 50], [71.5, 42]],
    [[73, 21], [97, 20], [97.5, 43]],
    [[98, 56], [92, 62], [92.5, 70]],
    [[93, 77], [97.5, 84], [97, 95]],
    [[96, 116], [81, 134], [77.5, 158]],
    [[75, 180], [79, 200], [77.5, 218]],
    [[75, 237], [66, 248], [50, 248]],
  ],
};

/** The same foot from above: the ankle and the start of the leg in place of the heel. */
export const FOOT_AND_ANKLE: Outline = {
  start: [27, 238],
  curves: [
    [[29, 212], [15, 170], [11, 130]],
    ...FOOT.curves.slice(2, -3),
    [[96, 116], [80, 138], [77, 166]],
    [[75, 190], [75, 212], [75, 238]],
  ],
};

/** The crease under the pad of each toe, big toe first. */
export const TOE_CREASES: readonly Outline[] = [
  { start: [73, 60], curves: [[[79, 66], [88, 66], [94, 61]]] },
  { start: [57, 49], curves: [[[61, 53], [66, 53], [69.5, 49]]] },
  { start: [42, 55], curves: [[[45, 59], [51, 59], [54.5, 55]]] },
  { start: [27.5, 61], curves: [[[30, 65], [36, 65], [39.5, 61]]] },
  { start: [13, 68], curves: [[[15, 71.5], [21, 71.5], [25, 68]]] },
];

/** Toenails seen from above, big toe first: cx, cy, rx, ry. */
export const NAILS: ReadonlyArray<readonly [number, number, number, number]> = [
  [84.5, 38, 7.5, 9],
  [63.5, 36, 4, 5.5],
  [47.5, 43.5, 3.8, 5],
  [32.3, 54, 3.5, 4.5],
  [17.3, 65, 3, 4],
];

const LEG_TO_TOES: Outline['curves'] = [
  [[63, 283], [56, 291], [45, 298.5]],
  [[37, 304], [29, 309], [23, 314.5]],
  // The big toe: joint, nail and tip.
  [[20, 317.3], [16, 318], [13, 317.5]],
  [[8, 316.8], [3, 318.5], [2, 325]],
  [[1.5, 331], [6, 334], [11, 333.5]],
];
const ARCH_TO_LEG: Outline['curves'] = [
  [[49, 329.5], [60, 329], [68, 333]],
  [[76, 337], [89, 338], [95, 331]],
  [[99, 325], [97, 313], [93.5, 304]],
  [[90.5, 295], [91.5, 282], [92, 270]],
];

/** The foot from its inner side, where only the big toe shows. Toes at the left, within y 270-338. */
export const INNER_SIDE: Outline = {
  start: [63, 270],
  curves: [...LEG_TO_TOES, [[15, 333.2], [17, 331.5], [20, 331.5]], [[24, 337], [33, 338], [41, 334]], ...ARCH_TO_LEG],
};
/** The lower edge of the big toe's nail, seen from the inner side. */
export const INNER_NAIL: Outline = { start: [12.5, 317.6], curves: [[[10.5, 320.6], [6.5, 321.2], [3.3, 320.3]]] };

/** The foot from its outer side, without the four small toes that stand in front of it. Same position as INNER_SIDE. */
export const OUTER_SIDE: Outline = {
  start: [63, 270],
  curves: [...LEG_TO_TOES, [[17, 333], [25, 332], [32, 332.5]], [[35, 336.5], [40, 336], [45, 332.8]], ...ARCH_TO_LEG],
};
/** A small toe from the outer side, with its bent joint: open where it joins the foot. */
function sideToe(tip: number, top: number): { toe: Outline; nail: Outline } {
  const base = 334;
  const h = base - top;
  return {
    toe: {
      start: [tip + 12.5, top + 2.2],
      curves: [
        [[tip + 10.5, top - 0.6], [tip + 7, top - 0.6], [tip + 4.5, top + 1.8]],
        [[tip + 2, top + h * 0.3], [tip, top + h * 0.45], [tip, top + h * 0.7]],
        [[tip, base + 0.4], [tip + 4, base + 0.8], [tip + 7.5, base - 1]],
      ],
    },
    nail: { start: [tip + 3.6, top + 2.7], curves: [[[tip + 4, top + h * 0.42], [tip + 2.6, top + h * 0.56], [tip + 0.4, top + h * 0.55]]] },
  };
}
/** Second toe to little toe, each in front of the one before. */
export const SMALL_TOES_FROM_SIDE = [sideToe(7, 319), sideToe(13, 319.6), sideToe(18.8, 320.8), sideToe(24.3, 322.6)];

const f = (n: number) => String(Math.round(n * 10) / 10);
export const pathOf = (o: Outline, close = true): string =>
  `M${o.start.map(f).join(',')} ${o.curves.map((c) => `C${c.map((p) => p.map(f).join(',')).join(' ')}`).join(' ')}${close ? ' Z' : ''}`;

export function move(o: Outline, to: (p: P) => P): Outline {
  return { start: to(o.start), curves: o.curves.map(([a, b, c]) => [to(a), to(b), to(c)] as const) };
}

/** The outline as a polygon, for working out what lies inside it. */
export function polygonOf(o: Outline): P[] {
  const out: P[] = [];
  let a = o.start;
  for (const [b, c, d] of o.curves) {
    for (let i = 1; i <= 10; i++) {
      const t = i / 10;
      const u = 1 - t;
      const at = (k: 0 | 1) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k];
      out.push([at(0), at(1)]);
    }
    a = d;
  }
  return out;
}
