/**
 * A small TrueType reader for pdf-lib, which asks a "fontkit" for what it needs
 * to embed a font: glyph ids, widths and a few metrics. Our fonts are our own
 * subsets (scripts/subset-fonts.sh) and are embedded whole, so shaping,
 * ligatures and subsetting are not needed.
 */
interface Glyph {
  id: number;
  advanceWidth: number;
  codePoints: number[];
}

/** The part of a fontkit font that pdf-lib uses when it embeds a whole font. */
export interface TrueTypeFont {
  postscriptName: string;
  unitsPerEm: number;
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
  ascent: number;
  descent: number;
  xHeight: number;
  capHeight: number;
  italicAngle: number;
  post: { isFixedPitch: number };
  'OS/2': { sFamilyClass: number };
  head: { macStyle: { italic: boolean } };
  cff: undefined;
  characterSet: number[];
  glyphForCodePoint(codePoint: number): Glyph;
  layout(text: string): { glyphs: Glyph[] };
}

export function readTrueType(data: Uint8Array): TrueTypeFont {
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const tables = new Map<string, number>();
  for (let i = 0; i < v.getUint16(4); i++) {
    const record = 12 + i * 16;
    tables.set(String.fromCharCode(...data.subarray(record, record + 4)), v.getUint32(record + 8));
  }
  const table = (tag: string): number => {
    const offset = tables.get(tag);
    if (offset === undefined) throw new Error(`The font has no ${tag} table`);
    return offset;
  };
  const head = table('head');
  const hhea = table('hhea');
  const hmtx = table('hmtx');
  const os2 = table('OS/2');
  const post = table('post');

  const ids = readCharacterMap(v, table('cmap'));
  const widths = v.getUint16(hhea + 34);
  const glyph = (codePoint: number): Glyph => {
    const id = ids.get(codePoint) ?? 0;
    // Glyphs after the last width share it.
    return { id, advanceWidth: v.getUint16(hmtx + Math.min(id, widths - 1) * 4), codePoints: [codePoint] };
  };

  return {
    postscriptName: readPostscriptName(v, table('name')),
    unitsPerEm: v.getUint16(head + 18),
    bbox: { minX: v.getInt16(head + 36), minY: v.getInt16(head + 38), maxX: v.getInt16(head + 40), maxY: v.getInt16(head + 42) },
    ascent: v.getInt16(hhea + 4),
    descent: v.getInt16(hhea + 6),
    xHeight: v.getUint16(os2) >= 2 ? v.getInt16(os2 + 86) : 0,
    capHeight: v.getUint16(os2) >= 2 ? v.getInt16(os2 + 88) : 0,
    italicAngle: v.getInt32(post + 4) / 65536,
    post: { isFixedPitch: v.getUint32(post + 12) },
    'OS/2': { sFamilyClass: v.getInt16(os2 + 30) },
    head: { macStyle: { italic: (v.getUint16(head + 44) & 2) !== 0 } },
    cff: undefined,
    characterSet: [...ids.keys()].sort((a, b) => a - b),
    glyphForCodePoint: glyph,
    layout: (text) => ({ glyphs: Array.from(text, (ch) => glyph(ch.codePointAt(0) as number)) }),
  };
}

/** Code point to glyph id, from a format 4 table (the Basic Multilingual Plane). */
function readCharacterMap(v: DataView, cmap: number): Map<number, number> {
  let sub = -1;
  for (let i = 0; i < v.getUint16(cmap + 2); i++) {
    const record = cmap + 4 + i * 8;
    const platform = v.getUint16(record);
    const offset = cmap + v.getUint32(record + 4);
    if ((platform === 0 || platform === 3) && v.getUint16(offset) === 4) sub = offset;
  }
  if (sub < 0) throw new Error('The font has no Unicode character map');
  const ids = new Map<number, number>();
  const size = v.getUint16(sub + 6); // two bytes per segment
  for (let i = 0; i < size; i += 2) {
    const end = v.getUint16(sub + 14 + i);
    const start = v.getUint16(sub + 16 + size + i);
    const delta = v.getUint16(sub + 16 + 2 * size + i);
    const rangeAt = sub + 16 + 3 * size + i;
    const range = v.getUint16(rangeAt);
    for (let c = start; c <= end && c !== 0xffff; c++) {
      const raw = range === 0 ? c : v.getUint16(rangeAt + range + (c - start) * 2);
      const id = range !== 0 && raw === 0 ? 0 : (raw + delta) & 0xffff;
      if (id !== 0) ids.set(c, id);
    }
  }
  return ids;
}

function readPostscriptName(v: DataView, name: number): string {
  for (let i = 0; i < v.getUint16(name + 2); i++) {
    const record = name + 6 + i * 12;
    if (v.getUint16(record) !== 3 || v.getUint16(record + 6) !== 6) continue; // Windows, UTF-16; PostScript name
    const offset = name + v.getUint16(name + 4) + v.getUint16(record + 10);
    let text = '';
    for (let k = 0; k < v.getUint16(record + 8); k += 2) text += String.fromCharCode(v.getUint16(offset + k));
    return text;
  }
  return 'Font';
}
