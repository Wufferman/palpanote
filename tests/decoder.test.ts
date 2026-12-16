import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { sampleClient } from '../src/demo/sampleData';
import { buildHistoryDocument, encodeHistory } from '../src/history/codec';

const DECODER = join(__dirname, '..', 'tools', 'decode-history.mjs');
const run = (input: string) => spawnSync(process.execPath, [DECODER], { input, encoding: 'utf8' });

describe('standalone decoder (tools/decode-history.mjs)', () => {
  it('decodes what the app writes, from messy text, to the same document', async () => {
    const doc = buildHistoryDocument(sampleClient(8), 3, 'Palpanote test');
    const lines = await encodeHistory(doc);
    const messy = ['Historik til appen', ...[...lines].reverse().map((l, i) => `${l.slice(0, 20)}\n ${l.slice(20)}\tSide ${i}`)].join('\r\n');
    const r = run(messy);
    expect(r.status, r.stderr).toBe(0);
    expect(JSON.parse(r.stdout)).toEqual(doc);
  });

  it('reports missing, damaged and mixed lines like the app does', async () => {
    const lines = await encodeHistory(buildHistoryDocument(sampleClient(3), 1, 'Palpanote test'));
    const missing = run(lines.filter((_, i) => i !== 2).join('\n'));
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain('missing lines: 2');

    const altered = [...lines];
    altered[1] = altered[1]!.replace(/:(.)([^:]{63}):/, (_m, c: string, rest: string) => `:${c === 'A' ? 'B' : 'A'}${rest}:`);
    const damaged = run(altered.join('\n'));
    expect(damaged.status).toBe(1);
    expect(damaged.stderr).toMatch(/missing lines: 1 .*1 damaged/);

    const other = await encodeHistory(buildHistoryDocument(sampleClient(3), 2, 'Palpanote test'));
    const mixed = run([...lines.slice(0, 2), ...other.slice(2)].join('\n'));
    expect(mixed.status).toBe(1);
    expect(mixed.stderr).toContain('more than one export');
  });
});
