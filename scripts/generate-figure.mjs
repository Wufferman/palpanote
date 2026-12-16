// Generates the neutral body outline path used in src/bodychart/figure.ts.
// Points describe the viewer's left half (x <= 100) of a 200 x 440 view box;
// the right half is mirrored. A Catmull-Rom spline smooths the polygon.
const half = [
  [91, 60], [90, 76], [76, 83], [62, 88], [53, 97], [49, 115], [46, 150], [43, 185], [40, 215], [35, 234],
  [31, 246], [33, 257], [41, 258], [46, 248], [47, 232], [51, 205], [55, 170], [59, 135], [63, 118],
  [65, 150], [67, 190], [66, 215], [62, 245], [63, 285], [67, 325], [68, 360], [71, 398], [73, 412],
  [67, 422], [69, 431], [93, 431], [95, 420], [94, 408], [94, 370], [95, 332], [97, 290], [99, 266],
];
const pts = [...half, [100, 264], ...half.slice().reverse().map(([x, y]) => [200 - x, y])];
const r = (n) => Math.round(n * 10) / 10;
let d = `M${pts[0][0]},${pts[0][1]}`;
const n = pts.length;
for (let i = 0; i < n; i++) {
  const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
  const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
  const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
  d += ` C${r(c1[0])},${r(c1[1])} ${r(c2[0])},${r(c2[1])} ${p2[0]},${p2[1]}`;
}
console.log(d + ' Z');
