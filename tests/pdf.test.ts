import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { bookingTestClient, isBookingTest } from '../src/domain/bookingTest';
import { figureWith } from '../src/bodychart/figure';
import { LOCALES, LOCALE_IDS } from '../src/i18n';
import { demoClient, sampleClient } from '../src/demo/sampleData';
import { newSession, withShortIds } from '../src/domain/types';
import { decodeHistory, encodeHistory } from '../src/history/codec';
import { canonicalJson } from '../src/pdf/canonical';
import { exportClientCopy, exportRecord } from '../src/pdf/exportPipeline';
import { recordFilename, sanitiseForFilename } from '../src/pdf/filename';
import { extractPdfText } from '../src/pdf/reader';
import { nodePdfjs } from './pdfjsNode';
import { testContext } from './helpers';

const work = mkdtempSync(join(tmpdir(), 'palpanote-pdf-'));
afterAll(() => rmSync(work, { recursive: true, force: true }));

async function importText(bytes: Uint8Array) {
  return decodeHistory(await extractPdfText(bytes, await nodePdfjs()));
}

/**
 * Independent PDF tools that rewrite the whole file, as a booking system
 * might when it stores or converts an upload. This simulates such systems; it
 * does not prove that any specific booking system works.
 */
const RESAVERS: Record<string, (input: string, output: string) => void> = {
  qpdf: (i, o) => execFileSync('qpdf', ['--object-streams=generate', '--linearize', i, o]),
  mutool: (i, o) => execFileSync('mutool', ['clean', '-gggg', '-z', i, o]),
  ghostscript: (i, o) => execFileSync('gs', ['-q', '-dBATCH', '-dNOPAUSE', '-dSAFER', '-sDEVICE=pdfwrite', '-dPDFSETTINGS=/printer', `-sOutputFile=${o}`, i]),
  pikepdf: (i, o) => execFileSync('python3', ['-I', '-c', 'import pikepdf,sys; p=pikepdf.open(sys.argv[1]); p.save(sys.argv[2], compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)', i, o]),
  pypdf: (i, o) => execFileSync('python3', ['-I', '-c', 'import pypdf,sys; r=pypdf.PdfReader(sys.argv[1]); w=pypdf.PdfWriter(clone_from=r); w.compress_identical_objects(); w.write(sys.argv[2])', i, o]),
};

describe('record PDF', () => {
  it('embeds a history that reads back exactly, and verifies itself', async () => {
    const client = sampleClient(5);
    const result = await exportRecord(client, 3, await testContext('da', new Date('2026-03-04T10:00:00Z')));
    expect(result.filename).toBe('K-1042_2026-03-04_v3.pdf');
    const r = await importText(result.bytes);
    expect(r.ok).toBe(true);
    if (r.ok) expect(canonicalJson(r.document.client)).toBe(canonicalJson(withShortIds(client)));
  });

  it('survives 20 consecutive PDF export/import rounds, adding an æøå session each round', async () => {
    let client = sampleClient(1);
    for (let round = 1; round <= 20; round++) {
      const session = {
        ...newSession(`2026-02-${String(round).padStart(2, '0')}`),
        reasonForVisit: `Runde ${round}: ømhed i lænden, træt, går på glat føre. ÆØÅ æøå`,
        treatmentNotes: `Blid behandling. Klienten fortæller om søvn og åndedræt. «${round}»`,
      };
      const before = { ...client, sessions: [...client.sessions, session] };
      const { bytes } = await exportRecord(before, round, await testContext('da'));
      const r = await importText(bytes);
      if (!r.ok) throw new Error(`round ${round} failed: ${r.problem.code}`);
      expect(canonicalJson(r.document.client)).toBe(canonicalJson(withShortIds(before)));
      expect(r.document.exportVersion).toBe(round);
      client = r.document.client;
    }
    expect(client.sessions).toHaveLength(21);
    expect(client.sessions[20]!.reasonForVisit).toContain('Runde 20: ømhed');
  }, 180_000);

  it('never puts the client name in the metadata or file name', async () => {
    const client = sampleClient(1);
    const { bytes, filename } = await exportRecord(client, 1, await testContext());
    expect(filename).not.toMatch(/Åse|Ase|Ærø|Aero/i);
    const path = join(work, 'meta.pdf');
    writeFileSync(path, bytes);
    const info = execFileSync('pdfinfo', [path]).toString();
    expect(info).not.toMatch(/Åse|Ærø|Østergård/);
    const raw = Buffer.from(bytes).toString('latin1');
    expect(raw).not.toContain('Ase');
  });

  it('contains the readable history text in the visible text layer with æ, ø and å', async () => {
    const { bytes } = await exportRecord(sampleClient(2), 1, await testContext('da'));
    const text = await extractPdfText(bytes, await nodePdfjs());
    expect(text).toContain('Historik til appen - må ikke redigeres');
    expect(text).toContain('IKKE krypteret');
    expect(text).toContain('Åse Ærø-Østergård');
    expect(text).toMatch(/PNH1:[A-Z2-7]{10}:0000:/);
  });

  it('can also be read with poppler pdftotext (an independent extractor)', async () => {
    const client = sampleClient(4);
    const { bytes } = await exportRecord(client, 1, await testContext('en'));
    const path = join(work, 'poppler.pdf');
    writeFileSync(path, bytes);
    for (const args of [[], ['-layout'], ['-raw']]) {
      const text = execFileSync('pdftotext', [...args, path, '-']).toString();
      const r = await decodeHistory(text);
      expect(r.ok, `pdftotext ${args.join(' ')}`).toBe(true);
    }
  });

  for (const [tool, resave] of Object.entries(RESAVERS)) {
    it(`imports after re-saving with ${tool}`, async () => {
      const client = sampleClient(6, 11);
      const { bytes } = await exportRecord(client, 2, await testContext('da'));
      const input = join(work, `${tool}-in.pdf`);
      const output = join(work, `${tool}-out.pdf`);
      writeFileSync(input, bytes);
      resave(input, output);
      const resaved = new Uint8Array(readFileSync(output));
      expect(Buffer.compare(Buffer.from(resaved), Buffer.from(bytes))).not.toBe(0);
      const r = await importText(resaved);
      expect(r.ok, JSON.stringify(!r.ok && r.problem)).toBe(true);
      if (r.ok) expect(canonicalJson(r.document.client)).toBe(canonicalJson(withShortIds(client)));
    });
  }

  it('imports after chaining two different tools', async () => {
    const client = sampleClient(3, 5);
    const { bytes } = await exportRecord(client, 1, await testContext());
    const a = join(work, 'chain-a.pdf');
    const b = join(work, 'chain-b.pdf');
    const c = join(work, 'chain-c.pdf');
    writeFileSync(a, bytes);
    RESAVERS.ghostscript!(a, b);
    RESAVERS.qpdf!(b, c);
    const r = await importText(new Uint8Array(readFileSync(c)));
    expect(r.ok).toBe(true);
  });
});

describe('client copy', () => {
  it('contains no history pages and no unselected sessions', async () => {
    const client = sampleClient(4, 21);
    client.sessions[0]!.treatmentNotes = 'UNSELECTED-SESSION-MARKER one';
    client.sessions[2]!.treatmentNotes = 'SELECTED-SESSION-MARKER three';
    const { bytes, filename } = await exportClientCopy(client, [client.sessions[2]!], await testContext('en'));
    expect(filename).toMatch(/^K-1042_\d{4}-\d{2}-\d{2}_client_copy\.pdf$/);
    const text = await extractPdfText(bytes, await nodePdfjs());
    expect(text).toContain('SELECTED-SESSION-MARKER three');
    expect(text).not.toContain('UNSELECTED-SESSION-MARKER');
    expect(text).not.toContain('PNH1');
    expect(text).not.toContain('History for the app');
    expect(text).toContain('Client copy');
    const r = await decodeHistory(text);
    expect(r.ok).toBe(false);
  });

  it('keeps only what is relevant to the client', async () => {
    const client = sampleClient(2, 5);
    client.name = 'Fictional Client';
    const s = client.sessions[1]!;
    Object.assign(s, {
      reasonForVisit: 'REASON-MARKER',
      indication: 'INDICATION-MARKER',
      informationGiven: 'INFO-MARKER',
      treatmentNotes: 'TREATMENT-MARKER',
      clientResponse: 'RESPONSE-MARKER',
      plan: 'PLAN-MARKER',
      consent: 'yes',
      needlesIn: 3,
      needlesOut: 2,
      addenda: [{ id: 'a1', createdAt: '2026-01-02T10:00:00.000Z', text: 'ADDENDUM-MARKER' }],
    });
    const { bytes } = await exportClientCopy(client, [s], await testContext('en'));
    const text = await extractPdfText(bytes, await nodePdfjs());
    for (const kept of ['Client copy', 'Fictional Client', 'REASON-MARKER', 'INFO-MARKER', 'TREATMENT-MARKER', 'RESPONSE-MARKER', 'PLAN-MARKER', 'Body chart']) {
      expect(text).toContain(kept);
    }
    for (const left of ['INDICATION-MARKER', 'ADDENDUM-MARKER', 'K-1042', 'Exported', 'Consent', 'Checklist', 'Needles in', 'imported', 'history']) {
      expect(text).not.toContain(left);
    }
  });
});

describe('PDFs from released versions', () => {
  it('opens a record exported by Palpanote 0.5.0, and exports it again shorter and without loss', async () => {
    const r = await importText(new Uint8Array(readFileSync('tests/fixtures/record-v0.5.0-schema4.pdf')));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.document.exportVersion).toBe(5);
    expect(r.document.client.clientNumber).toBe('K-1042');
    expect(r.document.client.sessions).toHaveLength(5);
    expect(r.document.client.sessions[0]!.id).toMatch(/^[0-9a-f-]{36}$/);
    const again = await exportRecord(r.document.client, 6, await testContext('da'));
    const back = await importText(again.bytes);
    expect(back.ok && canonicalJson(back.document.client)).toBe(canonicalJson(withShortIds(r.document.client)));
    expect((await encodeHistory(again.document)).length).toBeLessThan((await encodeHistory(r.document)).length * 0.9);
  });
});

describe('languages in the PDF', () => {
  it.each(LOCALE_IDS)('%s: exports with its own letters, and reads back the same', async (locale) => {
    const client = sampleClient(2);
    const { bytes } = await exportRecord(client, 1, await testContext(locale));
    const text = (await extractPdfText(bytes, await nodePdfjs())).replace(/\s+/g, ' ');
    for (const key of ['pdf.historyNotEncrypted', 'legend.outline', 'check.bloodThinners'] as const) expect(text).toContain(LOCALES[locale][key]);
    const r = await importText(bytes);
    expect(r.ok && canonicalJson(r.document.client)).toBe(canonicalJson(withShortIds(client)));
  });
});

describe('the demo client', () => {
  it('can be exported, and every recurring place is marked in all five sessions', async () => {
    const client = demoClient();
    const { bytes } = await exportRecord(client, 5, await testContext('da'));
    const r = await importText(bytes);
    expect(r.ok && canonicalJson(r.document.client)).toBe(canonicalJson(withShortIds(client)));
    for (const s of client.sessions) expect(s.markings.filter((m) => m.type !== 'needle')).toHaveLength(4);
  });
});

describe('close-up charts in the PDF', () => {
  it('shows only the close-ups that have markings, and keeps them in the history', async () => {
    const client = sampleClient(1);
    const s = client.sessions[0]!;
    const base = { side: 'right' as const, layer: 'therapist' as const, type: 'needle' as const, intensity: null, intensityAfter: null, note: 'LI4' };
    s.markings = [{ ...base, id: 'n1', view: 'hands', regionId: 'backOfHand', x: 0.3, y: 0.3 }];
    const { bytes } = await exportRecord(client, 1, await testContext('en'));
    const text = await extractPdfText(bytes, await nodePdfjs());
    expect(text).toContain('Backs of the hands');
    expect(text).toContain('Right back of hand (LI4)');
    expect(text).not.toContain('Soles');
    expect(text).not.toContain('From above');
    const r = await importText(bytes);
    expect(r.ok && r.document.client.sessions[0]!.markings).toEqual(s.markings.map((m, i) => ({ ...m, id: String(i + 1) })));
  });
});

describe('foot zones in the PDF', () => {
  it('prints the chart next to three other close-ups, and reads it back', async () => {
    const client = sampleClient(1);
    const s = client.sessions[0]!;
    const base = { side: 'left' as const, layer: 'therapist' as const, type: 'pain' as const, intensity: 6, intensityAfter: 2, note: '', x: 0.7, y: 0.45 };
    s.markings = [
      { ...base, id: '1', view: 'head', regionId: 'ear' },
      { ...base, id: '2', view: 'hands', regionId: 'palm' },
      { ...base, id: '3', view: 'feet', regionId: 'heel' },
      { ...base, id: '4', view: 'footZones', regionId: 'zoneOlesen' },
    ];
    const { bytes } = await exportRecord(client, 1, { ...(await testContext('da')), figure: figureWith(null, 'danish') });
    const text = await extractPdfText(bytes, await nodePdfjs());
    for (const shown of ['Håndflader', 'Indersider', 'Ydersider', 'Venstre fod, zone for Olesens punkt: smerte 6/10']) expect(text).toContain(shown);
    const r = await importText(bytes);
    expect(r.ok && r.document.client.sessions[0]!.markings).toEqual(s.markings);
  });
});

describe('before and after, and the clinic’s own questions, in the PDF', () => {
  async function client() {
    const c = demoClient();
    c.sessions.at(-1)!.extraChecks = [{ question: 'Epilepsy', answer: 'no' }, { question: 'Metal allergy (nickel)', answer: 'yes' }];
    return c;
  }

  it('the record shows both, and reads them back', async () => {
    const c = await client();
    const { bytes } = await exportRecord(c, 1, await testContext('en'));
    const text = (await extractPdfText(bytes, await nodePdfjs())).replace(/\s+/g, ' ');
    expect(text).toContain('Right shoulder: pain 2/10 → 1/10');
    expect(text).toContain('7→5');
    expect(text).toContain('before and after the treatment');
    expect(text).toContain('Epilepsy: No');
    expect(text).toContain('Metal allergy (nickel): Yes');
    const r = await importText(bytes);
    expect(r.ok && canonicalJson(r.document.client)).toBe(canonicalJson(withShortIds(c)));
  });

  it('the client copy shows before and after, but no checklist answers', async () => {
    const c = await client();
    const { bytes } = await exportClientCopy(c, c.sessions, await testContext('en'));
    const text = (await extractPdfText(bytes, await nodePdfjs())).replace(/\s+/g, ' ');
    expect(text).toContain('Right shoulder: pain 2/10 → 1/10');
    expect(text).not.toContain('Epilepsy');
    expect(text).not.toContain('Metal allergy');
  });
});

describe('booking system test', () => {
  it('recognises its own record, and no other', async () => {
    const test = await exportRecord(bookingTestClient('Test client (fictional)'), 1, await testContext('en'));
    const r = await importText(test.bytes);
    expect(r.ok && isBookingTest(r.document)).toBe(true);
    expect(test.filename).toMatch(/^TEST_/);
    const other = await exportRecord(demoClient(), 1, await testContext('en'));
    const o = await importText(other.bytes);
    expect(o.ok && isBookingTest(o.document)).toBe(false);
  });
});

describe('progress in the PDF', () => {
  it('keeps the heading, the dates and the first rows on one page, wherever the table starts', async () => {
    const pdfjs = await nodePdfjs();
    const ctx = await testContext('en');
    await Promise.all(
      [0, 1, 2, 3, 4, 5, 6, 7].map(async (lines) => {
        const client = demoClient();
        client.sessions.at(-1)!.treatmentNotes = 'x\n'.repeat(lines);
        const { bytes } = await exportRecord(client, 1, ctx);
        const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
        let found = false;
        for (let n = 1; n <= doc.numPages; n++) {
          const text = (await (await doc.getPage(n)).getTextContent()).items.map((i) => ('str' in i ? i.str : '')).join(' ');
          if (!text.includes('Progress across sessions')) continue;
          found = true;
          expect(text, `${lines} lines`).toContain('Right shoulder (front) · pain');
        }
        expect(found).toBe(true);
      }),
    );
  });

  const marking = (intensity: number) => ({ id: crypto.randomUUID(), view: 'front' as const, regionId: 'shoulder', side: 'right' as const, x: 0.3, y: 0.2, layer: 'client' as const, type: 'tension' as const, intensity, intensityAfter: null as number | null, note: '' });

  it('the record shows the recorded intensities across sessions; the history is unchanged by it', async () => {
    const client = sampleClient(3, 9);
    client.sessions.forEach((s, i) => (s.markings = [marking([7, 5, 3][i]!)]));
    const { bytes } = await exportRecord(client, 1, await testContext('en'));
    const text = await extractPdfText(bytes, await nodePdfjs());
    expect(text).toContain('Progress across sessions');
    expect(text).toMatch(/Right shoulder \(front\) · tension\s+7\s+5\s+3/);
    const r = await importText(bytes);
    expect(r.ok && canonicalJson(r.document.client)).toBe(canonicalJson(withShortIds(client)));
  });

  it('a client copy shows progress only across two or more chosen sessions', async () => {
    const client = sampleClient(3, 9);
    client.sessions.forEach((s, i) => (s.markings = [marking([7, 5, 3][i]!)]));
    const one = await exportClientCopy(client, [client.sessions[2]!], await testContext('en'));
    expect(await extractPdfText(one.bytes, await nodePdfjs())).not.toContain('Progress across sessions');
    const two = await exportClientCopy(client, [client.sessions[0]!, client.sessions[2]!], await testContext('en'));
    const text = await extractPdfText(two.bytes, await nodePdfjs());
    expect(text).toContain('Progress across sessions');
    expect(text).toMatch(/Right shoulder \(front\) · tension\s+7\s+3/);
  });
});

describe('file names', () => {
  it('sanitises client numbers', () => {
    expect(sanitiseForFilename('K-1042')).toBe('K-1042');
    expect(sanitiseForFilename('../../etc/passwd')).toBe('etc_passwd');
    expect(sanitiseForFilename('Ærø 12/ø')).toBe('AEroe_12_oe');
    expect(sanitiseForFilename('<>:"|?*')).toBe('client');
    expect(recordFilename('A B', 'bad', 2)).toBe('A_B_0000-00-00_v2.pdf');
  });
});

describe('layout performance', () => {
  it('exports very long unbroken text quickly', async () => {
    const client = sampleClient(1);
    client.sessions[0]!.treatmentNotes = 'x'.repeat(20000);
    client.backgroundNotes = `${'ord '.repeat(3000)}${'y'.repeat(5000)}`;
    const started = Date.now();
    const { bytes } = await exportRecord(client, 1, await testContext());
    expect(Date.now() - started).toBeLessThan(15000);
    const text = await extractPdfText(bytes, await nodePdfjs());
    expect(text.replace(/\s/g, '')).toContain('x'.repeat(2000));
  });
});
