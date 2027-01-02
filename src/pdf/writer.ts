import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from 'pdf-lib';
import { DEFAULT_FIGURE, VIEW_BOX, type FigureArt } from '../bodychart/figure';
import { viewerHalfOf } from '../bodychart/regions';
import { TYPE_STYLE, isFilled, symbolPath, symbolScale } from '../bodychart/symbols';
import { closeupsUsed, describeMarkings, describeProgressRow, intensityText } from '../domain/markingText';
import { REGIONS_IN_SEVERAL_VIEWS, progressTable, type ProgressTable } from '../domain/progress';
import { BODY_VIEWS, CHECKLIST_ITEMS, LAYERS, MARKING_TYPES, hasIntensity, type Client, type Marking, type Session, type ViewId } from '../domain/types';
import { LOCALE_TAGS, formatDate, formatShortDate, inlineViewName, markingTextLabels, type Locale, type Translate } from '../i18n';
import { pdfFonts } from './fonts';
import { readTrueType } from './trueType';

export interface PdfBrand {
  appName: string;
  clinicName: string;
  header: string;
  footer: string;
  contact: string[];
  /** #RRGGBB used for headings and rules. */
  primaryColor: string;
  logo?: { bytes: Uint8Array; type: 'png' | 'jpg' } | undefined;
}

export interface WritePdfInput {
  kind: 'record' | 'clientCopy';
  client: Client;
  /** Sessions shown in the readable part, in the order given. */
  sessions: Session[];
  /** Required for 'record', ignored for 'clientCopy'. */
  history?: { lines: string[]; exportId: string; exportVersion: number; sessionCount: number };
  exportedAt: Date;
  t: Translate;
  locale: Locale;
  brand: PdfBrand;
  figure?: Record<ViewId, FigureArt>;
}

const PAGE = { w: 595.28, h: 841.89 } as const;
const MARGIN = 48;
const HEADER_H = 40;
const FOOTER_H = 30;
const TEXT = rgb(0.1, 0.12, 0.15);
const MUTED = rgb(0.33, 0.36, 0.4);
/** History lines: monospace, at least 7 pt as required. */
export const HISTORY_FONT_SIZE = 8;
const HISTORY_LEADING = 10.4;

function hexColor(hex: string, fallback: RGB): RGB {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  return m ? rgb(parseInt(m[1]!, 16) / 255, parseInt(m[2]!, 16) / 255, parseInt(m[3]!, 16) / 255) : fallback;
}

interface Fonts {
  sans: PDFFont;
  bold: PDFFont;
  mono: PDFFont;
}

class Layout {
  page!: PDFPage;
  y = 0;
  readonly pages: PDFPage[] = [];
  private readonly charsets = new Map<PDFFont, Set<number>>();

  constructor(
    readonly doc: PDFDocument,
    readonly fonts: Fonts,
    readonly brand: PdfBrand,
    readonly accent: RGB,
    readonly logo: PDFImage | null,
  ) {}

  get width(): number {
    return PAGE.w - 2 * MARGIN;
  }

  /** Replaces characters the embedded font cannot show. The history carries the exact text. */
  clean(font: PDFFont, text: string): string {
    let set = this.charsets.get(font);
    if (!set) {
      set = new Set(font.getCharacterSet());
      this.charsets.set(font, set);
    }
    const s = set;
    return Array.from(text.normalize('NFC').replace(/\t/g, '    ').replace(/[\r\u00AD]/g, ''), (ch) =>
      ch === '\n' || s.has(ch.codePointAt(0) as number) ? ch : '?',
    ).join('');
  }

  newPage(): void {
    this.page = this.doc.addPage([PAGE.w, PAGE.h]);
    this.pages.push(this.page);
    const top = PAGE.h - MARGIN + 16;
    let x = MARGIN;
    if (this.logo) {
      const h = 22;
      const w = Math.min(90, (this.logo.width / this.logo.height) * h);
      this.page.drawImage(this.logo, { x, y: top - h + 6, width: w, height: h });
      x += w + 8;
    }
    const header = this.clean(this.fonts.bold, this.brand.header || this.brand.clinicName || this.brand.appName);
    this.page.drawText(this.fit(this.fonts.bold, header, 9, 260), { x, y: top - 6, size: 9, font: this.fonts.bold, color: this.accent });
    const right = [this.brand.clinicName, ...this.brand.contact].filter(Boolean).slice(0, 3);
    right.forEach((line, i) => {
      const text = this.fit(this.fonts.sans, this.clean(this.fonts.sans, line), 7.5, 220);
      const w = this.fonts.sans.widthOfTextAtSize(text, 7.5);
      this.page.drawText(text, { x: PAGE.w - MARGIN - w, y: top - 6 - i * 9, size: 7.5, font: this.fonts.sans, color: MUTED });
    });
    this.page.drawLine({
      start: { x: MARGIN, y: PAGE.h - MARGIN - HEADER_H + 14 },
      end: { x: PAGE.w - MARGIN, y: PAGE.h - MARGIN - HEADER_H + 14 },
      thickness: 0.6,
      color: this.accent,
    });
    this.y = PAGE.h - MARGIN - HEADER_H;
  }

  fit(font: PDFFont, text: string, size: number, max: number): string {
    if (font.widthOfTextAtSize(text, size) <= max) return text;
    let s = text;
    while (s.length > 1 && font.widthOfTextAtSize(`${s}…`, size) > max) s = s.slice(0, -1);
    return `${s}…`;
  }

  ensure(height: number): void {
    if (this.y - height < MARGIN + FOOTER_H) this.newPage();
  }

  /** Greedy word wrap in linear time: widths are summed per character, never re-measured per line. */
  wrap(font: PDFFont, text: string, size: number, maxWidth: number): string[] {
    const cache = new Map<string, number>();
    const w = (ch: string) => {
      let v = cache.get(ch);
      if (v === undefined) {
        v = font.widthOfTextAtSize(ch, size);
        cache.set(ch, v);
      }
      return v;
    };
    const space = w(' ');
    const out: string[] = [];
    for (const paragraph of this.clean(font, text).split('\n')) {
      let line = '';
      let lineWidth = 0;
      for (const word of paragraph.split(/ +/)) {
        const chars = Array.from(word);
        const wordWidth = chars.reduce((sum, ch) => sum + w(ch), 0);
        if (line && lineWidth + space + wordWidth <= maxWidth) {
          line += ` ${word}`;
          lineWidth += space + wordWidth;
          continue;
        }
        if (line) out.push(line);
        if (wordWidth <= maxWidth) {
          line = word;
          lineWidth = wordWidth;
          continue;
        }
        // A word longer than the line: break it between characters.
        line = '';
        lineWidth = 0;
        for (const ch of chars) {
          if (line && lineWidth + w(ch) > maxWidth) {
            out.push(line);
            line = '';
            lineWidth = 0;
          }
          line += ch;
          lineWidth += w(ch);
        }
      }
      out.push(line);
    }
    return out;
  }

  paragraph(text: string, opts: { font?: PDFFont; size?: number; color?: RGB; indent?: number; after?: number } = {}): void {
    const font = opts.font ?? this.fonts.sans;
    const size = opts.size ?? 10;
    const leading = size * 1.35;
    const indent = opts.indent ?? 0;
    for (const line of this.wrap(font, text, size, this.width - indent)) {
      this.ensure(leading);
      this.y -= leading;
      if (line) this.page.drawText(line, { x: MARGIN + indent, y: this.y + 3, size, font, color: opts.color ?? TEXT });
    }
    this.y -= opts.after ?? 4;
  }

  heading(text: string, size = 13): void {
    this.ensure(size * 2.4 + 30);
    this.y -= 8;
    this.paragraph(text, { font: this.fonts.bold, size, color: this.accent, after: 4 });
  }

  field(label: string, value: string): void {
    this.ensure(30);
    this.paragraph(label, { font: this.fonts.bold, size: 9, color: MUTED, after: 0 });
    this.paragraph(value, { size: 10, after: 6 });
  }

  footer(pageLabel: (page: number, pages: number) => string): void {
    const total = this.pages.length;
    this.pages.forEach((page, i) => {
      const y = MARGIN - 6;
      page.drawLine({ start: { x: MARGIN, y: y + 14 }, end: { x: PAGE.w - MARGIN, y: y + 14 }, thickness: 0.4, color: MUTED });
      const label = pageLabel(i + 1, total);
      const w = this.fonts.sans.widthOfTextAtSize(label, 8);
      page.drawText(label, { x: PAGE.w - MARGIN - w, y, size: 8, font: this.fonts.sans, color: MUTED });
      const footer = this.fit(this.fonts.sans, this.clean(this.fonts.sans, this.brand.footer), 8, this.width - w - 20);
      if (footer) page.drawText(footer, { x: MARGIN, y, size: 8, font: this.fonts.sans, color: MUTED });
    });
  }
}

function drawSymbol(page: PDFPage, m: Pick<Marking, 'type' | 'layer'>, x: number, y: number, r: number): void {
  const color = hexColor(TYPE_STYLE[m.type].color, TEXT);
  page.drawSvgPath(symbolPath(m.type, r), {
    x,
    y,
    color: isFilled(m.layer) ? color : rgb(1, 1, 1),
    borderColor: color,
    borderWidth: 1.3,
  });
}

function drawFigure(
  layout: Layout,
  view: ViewId,
  art: FigureArt,
  markings: Marking[],
  x: number,
  top: number,
  width: number,
  t: Translate,
): void {
  const { page, fonts } = layout;
  const scale = width / VIEW_BOX.width;
  const height = VIEW_BOX.height * scale;
  const title = layout.clean(fonts.bold, t(`chart.${view}`));
  page.drawText(title, { x: x + width / 2 - fonts.bold.widthOfTextAtSize(title, 9) / 2, y: top + 4, size: 9, font: fonts.bold, color: TEXT });
  for (const d of art.outline) {
    page.drawSvgPath(d, { x, y: top - 6, scale, color: rgb(0.95, 0.96, 0.97), borderColor: rgb(0.25, 0.28, 0.33), borderWidth: 0.9 / scale });
  }
  for (const d of art.details) {
    page.drawSvgPath(d, { x, y: top - 6, scale, borderColor: rgb(0.6, 0.63, 0.68), borderWidth: 0.6 / scale });
  }
  for (const c of art.captions ?? []) {
    const text = layout.clean(fonts.sans, t(`caption.${c.id}`));
    page.drawText(text, { x: x + c.x * scale - fonts.sans.widthOfTextAtSize(text, 6.5) / 2, y: top - 6 - c.y * scale, size: 6.5, font: fonts.sans, color: MUTED });
  }
  for (const m of markings.filter((mk) => mk.view === view)) {
    const mx = x + m.x * width;
    const my = top - 6 - m.y * height;
    drawSymbol(page, m, mx, my, 4.2 * symbolScale(m.intensity));
    if (m.intensity !== null) page.drawText(layout.clean(fonts.bold, intensityText(m.intensity, m.intensityAfter)), { x: mx + 5.5, y: my - 9, size: 6.5, font: fonts.bold, color: TEXT });
  }
  const labelY = top - 6 - height - 12;
  const right = layout.clean(fonts.sans, t('chart.clientRight'));
  const left = layout.clean(fonts.sans, t('chart.clientLeft'));
  const leftHalf = viewerHalfOf(view, 'right') === 'viewerLeft' ? right : left;
  const rightHalf = leftHalf === right ? left : right;
  page.drawText(leftHalf, { x, y: labelY, size: 7, font: fonts.sans, color: MUTED });
  page.drawText(rightHalf, { x: x + width - fonts.sans.widthOfTextAtSize(rightHalf, 7), y: labelY, size: 7, font: fonts.sans, color: MUTED });
}

function drawChartBlock(layout: Layout, session: Session, t: Translate, figure: Record<ViewId, FigureArt>): void {
  const figureWidth = 128;
  const height = VIEW_BOX.height * (figureWidth / VIEW_BOX.width) + 34;
  layout.heading(t('pdf.chart'), 11);
  layout.ensure(height);
  const top = layout.y - 12;
  BODY_VIEWS.forEach((view, i) => drawFigure(layout, view, figure[view], session.markings, MARGIN + i * (figureWidth + 26), top, figureWidth, t));

  const { page, fonts } = layout;
  const lx = MARGIN + 2 * (figureWidth + 26) + 10;
  let ly = top - 4;
  page.drawText(layout.clean(fonts.bold, t('chart.legend')), { x: lx, y: ly, size: 9, font: fonts.bold, color: TEXT });
  ly -= 18;
  for (const type of MARKING_TYPES) {
    if (hasIntensity(type)) drawSymbol(page, { type, layer: 'client' }, lx + 5, ly + 3, 4.2);
    drawSymbol(page, { type, layer: 'therapist' }, lx + 18, ly + 3, 4.2);
    page.drawText(layout.clean(fonts.sans, t(`typeLabel.${type}`)), { x: lx + 30, y: ly, size: 8.5, font: fonts.sans, color: TEXT });
    ly -= 16;
  }
  ly -= 4;
  for (const key of ['legend.filled', 'legend.outline', 'legend.needle'] as const) {
    for (const line of layout.wrap(fonts.sans, t(key), 7.5, PAGE.w - MARGIN - lx)) {
      page.drawText(line, { x: lx, y: ly, size: 7.5, font: fonts.sans, color: MUTED });
      ly -= 10;
    }
  }
  ly -= 4;
  for (const line of layout.wrap(fonts.sans, t('legend.intensity'), 7.5, PAGE.w - MARGIN - lx)) {
    page.drawText(line, { x: lx, y: ly, size: 7.5, font: fonts.sans, color: MUTED });
    ly -= 10;
  }
  if (session.markings.some((m) => m.intensityAfter !== null)) {
    for (const line of layout.wrap(fonts.sans, t('legend.after'), 7.5, PAGE.w - MARGIN - lx)) {
      page.drawText(line, { x: lx, y: ly, size: 7.5, font: fonts.sans, color: MUTED });
      ly -= 10;
    }
  }
  layout.y = top - height;
  // Close-ups: only those with markings, three to a row.
  const closeups = closeupsUsed(session);
  for (let first = 0; first < closeups.length; first += 3) {
    layout.ensure(height + 12);
    const closeTop = layout.y - 12;
    closeups.slice(first, first + 3).forEach((view, i) => drawFigure(layout, view, figure[view], session.markings, MARGIN + i * (figureWidth + 26), closeTop, figureWidth, t));
    layout.y = closeTop - height;
  }
  const text = describeMarkings(session, markingTextLabels(t));
  layout.paragraph(text || t('session.noMarkings'), { size: 9.5, after: 6 });
}

/**
 * Draws one session. The record has every field. The client copy has only
 * what is relevant to the client: why they came, what they were told, the
 * body chart, what was done, how they responded and the plan. Indication,
 * consent, the safety checklist, needle counts and addenda are the
 * therapist's record-keeping and stay out of it.
 */
function sessionBody(layout: Layout, session: Session, input: WritePdfInput, figure: Record<ViewId, FigureArt>): void {
  const { t, locale } = input;
  const forClient = input.kind === 'clientCopy';
  const tri = (v: Session['consent']) => t(`tri.${v}`);
  const textFields = forClient
    ? ([
        ['session.reasonForVisit', session.reasonForVisit],
        ['session.informationGiven', session.informationGiven],
      ] as const)
    : ([
        ['session.reasonForVisit', session.reasonForVisit],
        ['session.indication', session.indication],
        ['session.informationGiven', session.informationGiven],
      ] as const);
  for (const [key, value] of textFields) if (value.trim()) layout.field(t(key), value);
  if (!forClient) {
    if (session.consent !== 'notAsked') layout.field(t('session.consent'), tri(session.consent));
    const checklist = [
      ...CHECKLIST_ITEMS.map((item) => `${t(`check.${item}`)}: ${tri(session.checklist[item])}`),
      ...session.extraChecks.map((e) => `${e.question}: ${tri(e.answer)}`),
    ].join('   ·   ');
    layout.field(t('session.checklist'), checklist);
  }
  drawChartBlock(layout, session, t, figure);
  const later = [
    ['session.treatmentNotes', session.treatmentNotes],
    ['session.clientResponse', session.clientResponse],
    ['session.plan', session.plan],
  ] as const;
  for (const [key, value] of later) if (value.trim()) layout.field(t(key), value);
  if (forClient) return;
  if (session.needlesIn !== null || session.needlesOut !== null) {
    const show = (n: number | null) => (n === null ? t('pdf.notRecorded') : String(n));
    layout.field(`${t('session.needlesIn')} / ${t('session.needlesOut')}`, `${show(session.needlesIn)} / ${show(session.needlesOut)}`);
    if (session.needlesIn !== session.needlesOut) {
      layout.paragraph(t('session.needlesMismatch', { in: show(session.needlesIn), out: show(session.needlesOut) }), { font: layout.fonts.bold, size: 9.5 });
    }
  }
  if (session.addenda.length) {
    layout.heading(t('session.addenda'), 11);
    for (const a of session.addenda) {
      const stamp = `${formatDate(a.createdAt.slice(0, 10), locale)} ${a.createdAt.slice(11, 16)} UTC`;
      layout.field(stamp, a.text);
    }
  }
}

/** Columns of the progress table in the PDF (the last sessions). */
export const PDF_PROGRESS_SESSIONS = 8;

/** The progress table: recorded intensities per place, one column per session. Restates recorded data only. */
function drawProgress(layout: Layout, table: ProgressTable, t: Translate, locale: Locale): void {
  const { fonts } = layout;
  const labels = markingTextLabels(t);
  const viewName = inlineViewName(t, locale);
  const labelWidth = 200;
  const colWidth = Math.min(44, (layout.width - labelWidth) / table.sessions.length);
  const rowH = 13;
  const cellX = (i: number) => MARGIN + labelWidth + i * colWidth;

  const headerRow = () => {
    layout.ensure(rowH + 4);
    layout.y -= rowH;
    table.sessions.forEach((s, i) => {
      const text = formatShortDate(s.date, locale);
      const w = fonts.bold.widthOfTextAtSize(text, 7);
      layout.page.drawText(text, { x: cellX(i) + (colWidth - w) / 2, y: layout.y + 3, size: 7, font: fonts.bold, color: TEXT });
    });
  };

  // The heading and dates never stand alone at the foot of a page: small tables stay whole.
  layout.ensure(Math.min(75 + (table.rows.length + 2) * (rowH + 1), 200));
  layout.heading(t('pdf.progress'), 11);
  layout.paragraph(table.rows.some((r) => r.after.some((v) => v !== null)) ? `${t('pdf.progressNote')} ${t('legend.after')}.` : t('pdf.progressNote'), { size: 8.5, color: MUTED, after: 2 });
  headerRow();
  for (const layer of LAYERS) {
    const rows = table.rows.filter((r) => r.layer === layer);
    if (rows.length === 0) continue;
    layout.ensure(rowH * 2 + 4);
    layout.y -= rowH + 2;
    layout.page.drawText(layout.clean(fonts.bold, t(`layer.${layer}`)), { x: MARGIN, y: layout.y + 3, size: 8.5, font: fonts.bold, color: MUTED });
    for (const row of rows) {
      if (layout.y - rowH < MARGIN + FOOTER_H) {
        layout.newPage();
        headerRow();
      }
      layout.y -= rowH;
      const label = layout.fit(fonts.sans, layout.clean(fonts.sans, describeProgressRow(row, labels, viewName, (id) => REGIONS_IN_SEVERAL_VIEWS.has(id))), 8.5, labelWidth - 8);
      layout.page.drawText(label, { x: MARGIN, y: layout.y + 3, size: 8.5, font: fonts.sans, color: TEXT });
      row.values.forEach((v, i) => {
        if (v !== null) {
          // Light shade that grows with the recorded intensity.
          const shade = 0.97 - 0.028 * v;
          layout.page.drawRectangle({ x: cellX(i) + 2, y: layout.y, width: colWidth - 4, height: rowH - 1, color: rgb(shade - 0.02, shade, shade + 0.02) });
        }
        const text = v === null ? '–' : layout.clean(fonts.bold, intensityText(v, row.after[i] ?? null));
        const font = v === null ? fonts.sans : fonts.bold;
        const w = font.widthOfTextAtSize(text, 8.5);
        layout.page.drawText(text, { x: cellX(i) + (colWidth - w) / 2, y: layout.y + 3, size: 8.5, font, color: v === null ? MUTED : TEXT });
      });
      layout.page.drawLine({ start: { x: MARGIN, y: layout.y - 1 }, end: { x: MARGIN + labelWidth + table.sessions.length * colWidth, y: layout.y - 1 }, thickness: 0.3, color: rgb(0.8, 0.82, 0.85) });
    }
  }
  layout.y -= 6;
}

/** Creates the record or client-copy PDF. Pure function of its input; no I/O. */
export async function writePdf(input: WritePdfInput): Promise<Uint8Array> {
  const { t, locale, client, brand } = input;
  if (input.kind === 'record' && !input.history) throw new Error('A record PDF needs history lines');
  const figure = input.figure ?? DEFAULT_FIGURE;

  const doc = await PDFDocument.create();
  // pdf-lib's type asks for all of fontkit; embedding a whole font uses only what readTrueType returns.
  doc.registerFontkit({ create: readTrueType } as unknown as Parameters<PDFDocument['registerFontkit']>[0]);
  const bytes = pdfFonts();
  const fonts: Fonts = {
    sans: await doc.embedFont(bytes.sans, { subset: false }),
    bold: await doc.embedFont(bytes.bold, { subset: false }),
    mono: await doc.embedFont(bytes.mono, { subset: false }),
  };
  let logo: PDFImage | null = null;
  if (brand.logo) {
    try {
      logo = brand.logo.type === 'png' ? await doc.embedPng(brand.logo.bytes) : await doc.embedJpg(brand.logo.bytes);
    } catch {
      logo = null;
    }
  }
  const accent = hexColor(brand.primaryColor, rgb(0.12, 0.3, 0.45));
  const layout = new Layout(doc, fonts, brand, accent, logo);

  // Readable part.
  layout.newPage();
  const title = t(input.kind === 'record' ? 'pdf.title' : 'pdf.clientCopyTitle');
  layout.paragraph(title, { font: fonts.bold, size: 17, color: accent, after: 6 });
  if (input.kind === 'record') {
    const idLine = [`${t('client.number')}: ${client.clientNumber}`, client.name ? `${t('client.name')}: ${client.name}` : '']
      .filter(Boolean)
      .join('  ·  ');
    layout.paragraph(idLine, { size: 10.5, after: 2 });
    layout.paragraph(`${t('pdf.exportedAt')}: ${formatDate(input.exportedAt.toISOString().slice(0, 10), locale)}`, { size: 9, color: MUTED, after: 8 });
  } else if (client.name.trim()) {
    // The client copy is for the client: their name if the therapist entered
    // one, and none of the clinic's record-keeping (client number, export date).
    layout.paragraph(client.name, { size: 10.5, after: 8 });
  }

  if (input.kind === 'record') {
    layout.field(t('client.precautions'), client.precautions.trim() || t('client.noPrecautions'));
    if (client.backgroundNotes.trim()) layout.field(t('client.background'), client.backgroundNotes);
  }

  input.sessions.forEach((session, i) => {
    if (i > 0) layout.newPage();
    layout.heading(`${t('pdf.session')} ${formatDate(session.date, locale)}`, 14);
    sessionBody(layout, session, input, figure);
  });

  // Progress: for the record across the client's sessions, for the client copy
  // across the chosen ones. Only when there are at least two sessions.
  const progressSessions = input.kind === 'record' ? client.sessions : input.sessions;
  if (progressSessions.length >= 2) {
    const table = progressTable(progressSessions, PDF_PROGRESS_SESSIONS);
    if (table.rows.length > 0) drawProgress(layout, table, t, locale);
  }

  // History part: always starts on a new page and is the last part of the record.
  if (input.kind === 'record' && input.history) {
    const h = input.history;
    layout.newPage();
    layout.paragraph(t('pdf.historyTitle'), { font: fonts.bold, size: 14, color: accent, after: 6 });
    layout.paragraph(t('pdf.historyIntro', { count: h.sessionCount }), { size: 9.5, after: 4 });
    layout.paragraph(t('pdf.historyNotEncrypted'), { font: fonts.bold, size: 9.5, after: 4 });
    layout.paragraph(t('pdf.historyFormat', { exportId: h.exportId, version: h.exportVersion }), { size: 8.5, color: MUTED, after: 10 });
    for (const line of h.lines) {
      layout.ensure(HISTORY_LEADING);
      layout.y -= HISTORY_LEADING;
      layout.page.drawText(line, { x: MARGIN, y: layout.y, size: HISTORY_FONT_SIZE, font: fonts.mono, color: TEXT });
    }
  }

  layout.footer((page, pages) => t('pdf.page', { page, pages }));

  // Metadata: never the client's name.
  const docTitle = `${title} ${client.clientNumber}`;
  doc.setTitle(docTitle, { showInWindowTitleBar: false });
  doc.setAuthor(brand.clinicName || brand.appName);
  doc.setSubject('');
  doc.setKeywords([]);
  doc.setCreator(brand.appName);
  doc.setProducer(brand.appName);
  doc.setLanguage(LOCALE_TAGS[locale]);
  doc.setCreationDate(input.exportedAt);
  doc.setModificationDate(input.exportedAt);
  return doc.save({ useObjectStreams: false });
}
