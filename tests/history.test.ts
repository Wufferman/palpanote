import { describe, expect, it } from 'vitest';
import { sampleClient } from '../src/demo/sampleData';
import { buildHistoryDocument, decodeHistory, encodeHistory } from '../src/history/codec';
import { decodeBase64, encodeBase64 } from '../src/history/base64';
import { crc32Hex } from '../src/history/crc32';
import { gunzip, gzip, SizeLimitError } from '../src/history/gzip';
import { textLineCarrier } from '../src/history/textLines';

async function encoded(sessions = 3) {
  const doc = buildHistoryDocument(sampleClient(sessions), 1, 'Palpanote test');
  return { doc, lines: await encodeHistory(doc) };
}

function failure<T extends { ok: boolean }>(r: T) {
  expect(r.ok).toBe(false);
  return (r as unknown as { problem: { code: string } & Record<string, unknown> }).problem;
}

describe('primitives', () => {
  it('computes the standard CRC32 check value', () => {
    expect(crc32Hex('123456789')).toBe('CBF43926');
  });

  it('round-trips Base64 for every length', () => {
    for (let n = 0; n < 40; n++) {
      const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 37 + n) & 255);
      const text = encodeBase64(bytes);
      expect(text).toBe(Buffer.from(bytes).toString('base64'));
      expect(decodeBase64(text)).toEqual(bytes);
    }
    expect(() => decodeBase64('ab-_')).toThrow();
    expect(() => decodeBase64('a=bc')).toThrow();
  });

  it('enforces the decompression limit', async () => {
    const big = await gzip(new Uint8Array(100_000));
    await expect(gunzip(big, 1000)).rejects.toBeInstanceOf(SizeLimitError);
    expect((await gunzip(big, 100_000)).byteLength).toBe(100_000);
  });
});

describe('text-line history carrier', () => {
  it('round-trips a history including æ, ø and å', async () => {
    const { doc, lines } = await encoded();
    expect(lines.every((l) => l.startsWith(`PNH1:${doc.exportId}:`))).toBe(true);
    expect(lines.every((l) => !l.includes('-') || !l.split(':').slice(0, 4).join(':').includes('-'))).toBe(true);
    const r = await decodeHistory(lines.join('\n'));
    expect(r.ok && r.document).toEqual(doc);
    expect(JSON.stringify(doc)).toMatch(/[æøåÆØÅ]/);
  });

  it('survives 20 consecutive export/import rounds without data loss', async () => {
    let doc = buildHistoryDocument(sampleClient(4), 1, 'Palpanote test');
    const original = structuredClone(doc.client);
    for (let round = 1; round <= 20; round++) {
      const r = await decodeHistory((await encodeHistory(doc)).join('\n'));
      if (!r.ok) throw new Error(`round ${round} failed: ${r.problem.code}`);
      expect(r.document.client).toEqual(original);
      doc = buildHistoryDocument(r.document.client, r.document.exportVersion + 1, 'Palpanote test');
    }
    expect(doc.exportVersion).toBe(21);
  });

  it('tolerates whitespace, reordering, page numbers, surrounding text and duplicates', async () => {
    const { doc, lines } = await encoded(6);
    const shuffled = [...lines].reverse();
    const messy = [
      'History for the app - do not edit',
      ...shuffled.map((l, i) => (i % 2 ? `  ${l.slice(0, 30)}\n ${l.slice(30)}  ` : `${l}\tPage ${i}`)),
      lines[3],
      'Page 3 of 3',
    ].join('\r\n');
    const r = await decodeHistory(messy);
    expect(r.ok && r.document).toEqual(doc);
  });

  it('reports missing lines by number and never imports partially', async () => {
    const { lines } = await encoded(6);
    const p = failure(await decodeHistory(lines.filter((_, i) => i !== 2 && i !== 5).join('\n')));
    expect(p.code).toBe('incomplete');
    expect(p.missing).toEqual([2, 5]);
  });

  it('reports altered lines as damaged and missing', async () => {
    const { lines } = await encoded(6);
    const altered = [...lines];
    const target = altered[4] as string;
    const pos = target.length - 20;
    altered[4] = target.slice(0, pos) + (target[pos] === 'A' ? 'B' : 'A') + target.slice(pos + 1);
    const p = failure(await decodeHistory(altered.join('\n')));
    expect(p.code).toBe('incomplete');
    expect(p.missing).toEqual([4]);
    expect(p.damaged).toEqual([{ line: 4, reason: 'checksum' }]);
  });

  it('rejects a damaged hash line', async () => {
    const { lines } = await encoded(2);
    const p = failure(await decodeHistory(lines.slice(1).join('\n')));
    expect(p.code).toBe('incomplete');
    expect(p.missing).toEqual([0]);
  });

  it('rejects lines mixed from different exports', async () => {
    const a = await encoded(3);
    const b = await encoded(3);
    const p = failure(await decodeHistory([...a.lines.slice(0, 3), ...b.lines.slice(3)].join('\n')));
    expect(p.code).toBe('mixedExports');
    expect(p.exportIds).toEqual([a.doc.exportId, b.doc.exportId].sort());
  });

  it('rejects conflicting duplicates of the same line number', async () => {
    const { lines } = await encoded(3);
    // Forge a line with a valid CRC but different data for line 1.
    const parts = (lines[1] as string).split(':');
    parts[4] = (parts[4] as string).split('').reverse().join('');
    const body = parts.slice(0, 5).join(':');
    const forged = `${body}:${crc32Hex(body)}`;
    const p = failure(await decodeHistory([...lines, forged].join('\n')));
    expect(p.code).toBe('conflict');
    expect(p.lines).toEqual([1]);
  });

  it('detects a payload whose hash does not match', async () => {
    const { doc } = await encoded(2);
    const json = new TextEncoder().encode(JSON.stringify(doc));
    const lines = textLineCarrier.write({ exportId: doc.exportId, sha256: '0'.repeat(64), data: await gzip(json) });
    expect(failure(await decodeHistory(lines.join('\n'))).code).toBe('hashMismatch');
  });

  it('reports text without any history', async () => {
    expect(failure(await decodeHistory('Just a treatment record without history.')).code).toBe('noHistory');
  });

  it('rejects data that fails schema validation', async () => {
    const { doc } = await encoded(1);
    const bad = { ...doc, client: { ...doc.client, sessions: [{ ...doc.client.sessions[0], consent: 'maybe' }] } };
    const json = new TextEncoder().encode(JSON.stringify(bad));
    const { sha256Hex } = await import('../src/history/sha256');
    const lines = textLineCarrier.write({ exportId: doc.exportId, sha256: await sha256Hex(json), data: await gzip(json) });
    const p = failure(await decodeHistory(lines.join('\n')));
    expect(p.code).toBe('invalidData');
    expect(JSON.stringify(p.errors)).toContain('consent');
  });

  it('rejects a decompression bomb', async () => {
    const { doc } = await encoded(1);
    const json = new Uint8Array(9 * 1024 * 1024).fill(32);
    const { sha256Hex } = await import('../src/history/sha256');
    const lines = textLineCarrier.write({ exportId: doc.exportId, sha256: await sha256Hex(json), data: await gzip(json) });
    expect(failure(await decodeHistory(lines.join('\n'))).code).toBe('tooLarge');
  });
});

describe('versions before 0.4.0', () => {
  it('are refused with their own message, not as damaged data', async () => {
    const doc = { ...buildHistoryDocument(sampleClient(1), 1, 'Palpanote test'), schemaVersion: 3 } as unknown as Parameters<typeof encodeHistory>[0];
    expect(await decodeHistory((await encodeHistory(doc)).join('\n'))).toEqual({ ok: false, problem: { code: 'olderVersion' } });
  });
});
