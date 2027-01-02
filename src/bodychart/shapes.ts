import type { RegionShape } from './figure';

export function shapeContains(shape: RegionShape, x: number, y: number): boolean {
  if (shape.kind === 'rect') return x >= shape.x0 && x <= shape.x1 && y >= shape.y0 && y <= shape.y1;
  if (shape.kind === 'ellipse') return ((x - shape.cx) / shape.rx) ** 2 + ((y - shape.cy) / shape.ry) ** 2 <= 1;
  // Polygon: count the edges to the right of the point.
  let inside = false;
  shape.points.forEach(([x1, y1], i) => {
    const [x2, y2] = shape.points[(i + 1) % shape.points.length]!;
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside;
  });
  return inside;
}

/** The same shape on the other half of the view. */
export function mirrorShape(s: RegionShape, width: number): RegionShape {
  if (s.kind === 'rect') return { ...s, x0: width - s.x1, x1: width - s.x0 };
  if (s.kind === 'ellipse') return { ...s, cx: width - s.cx };
  return { ...s, points: s.points.map(([x, y]) => [width - x, y] as const) };
}
