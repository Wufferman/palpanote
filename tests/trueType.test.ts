import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readTrueType } from '../src/pdf/trueType';

const font = (name: string) => new Uint8Array(readFileSync(`src/pdf/fonts/${name}.subset.ttf`));

/**
 * The expected values were written by @pdf-lib/fontkit 1.1.1, an independent
 * reader, before it was replaced. The hash covers the glyph id and width of
 * every character. After changing the fonts (scripts/subset-fonts.sh), get new
 * values from an independent reader too, never from readTrueType itself.
 */
const EXPECTED = [
  ['DejaVuSans', 337, '462f508b3a76c5b5b3fd7b201f010ea996338b4d256ae6cafc5bd3bee7d2ccd0', { minX: -2090, minY: -948, maxX: 3673, maxY: 2524 }, 0],
  ['DejaVuSans-Bold', 337, '75dfce54c5b20963acb7873837a8c334482b65372675b35b475e8b3df07c16c7', { minX: -2190, minY: -850, maxX: 4045, maxY: 2407 }, 0],
  ['DejaVuSansMono', 95, '0db60785daebb62e4210f2f5c1ee0dc7490560ede0f9b8df98aa7f09d34c80f3', { minX: -1144, minY: -767, maxX: 1470, maxY: 2106 }, 1],
] as const;

describe('TrueType reader', () => {
  it.each(EXPECTED)('reads %s as an independent reader does', (name, characters, hash, bbox, isFixedPitch) => {
    const f = readTrueType(font(name));
    expect(f).toMatchObject({ postscriptName: name, unitsPerEm: 2048, ascent: 1901, descent: -483, italicAngle: 0, bbox, post: { isFixedPitch } });
    expect(f.characterSet).toHaveLength(characters);
    const glyphs = f.characterSet.map((c) => `${c}:${f.glyphForCodePoint(c).id}:${f.glyphForCodePoint(c).advanceWidth}`).join();
    expect(createHash('sha256').update(glyphs).digest('hex')).toBe(hash);
  });

  it('gives the missing-character glyph for what the font lacks, and one glyph per character', () => {
    const f = readTrueType(font('DejaVuSans'));
    expect(f.glyphForCodePoint(0x4e2d).id).toBe(0);
    expect(f.layout('fi🙂').glyphs.map((g) => g.codePoints[0])).toEqual([0x66, 0x69, 0x1f642]);
  });

  it('refuses a file that is not a usable font', () => {
    expect(() => readTrueType(new Uint8Array(64))).toThrow('no head table');
  });
});
