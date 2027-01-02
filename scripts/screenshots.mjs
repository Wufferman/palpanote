#!/usr/bin/env node
// @ts-check
/* global document, window, DOMPoint -- used inside page.evaluate callbacks, which run in the browser */
/**
 * Takes the README screenshots from the demo build (fictional data only).
 *   npm run build:demo && node scripts/screenshots.mjs
 * Writes PNG files to docs/screenshots/.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { chromium, webkit } from 'playwright';
import { createAppServer } from '../server/server.mjs';

const OUT = 'docs/screenshots';
mkdirSync(OUT, { recursive: true });

/** @type {Map<string, Buffer>} */
const files = new Map();
const walk = (/** @type {string} */ d) => {
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    if (statSync(p).isDirectory()) walk(p);
    else files.set(relative('dist-demo', p).split(sep).join('/'), readFileSync(p));
  }
};
walk('dist-demo');
const server = createAppServer(files);
await new Promise((r) => server.listen(4199, '127.0.0.1', () => r(undefined)));
const URL_ = 'http://127.0.0.1:4199/';

/** @param {import('playwright').Page} page @param {number} fx @param {number} fy */
async function tap(page, fx, fy) {
  const chart = page.locator('[data-testid^="chart-"]:visible').first();
  await chart.scrollIntoViewIfNeeded();
  const p = await chart.evaluate((el, [x, y]) => {
    const pt = new DOMPoint(x, y).matrixTransform(/** @type {SVGSVGElement} */ (el).getScreenCTM() ?? undefined);
    return { x: pt.x, y: pt.y };
  }, [fx, fy]);
  await page.mouse.click(p.x, p.y);
}

/** Opens the demo in English, starts today's session and marks a few points. */
async function prepare(/** @type {import('playwright').Page} */ page) {
  await page.goto(URL_);
  await page.getByTestId('lang').selectOption('en');
  await page.getByTestId('tab-today').click();
  await page.getByTestId('start-session').click();
  await page.getByTestId('step-chart').click();
  await page.getByTestId('mark-type').selectOption('tension');
  await tap(page, 70, 92);
  await page.getByTestId('mark-type').selectOption('pain');
  await tap(page, 112, 215);
  await page.getByTestId('mark-layer').selectOption('therapist');
  await page.getByTestId('mark-type').selectOption('reducedMobility');
  await tap(page, 100, 60);
  await page.getByTestId('marking-done').click();
  await page.getByTestId('mark-type').selectOption('needle');
  /** @type {Array<[number, number]>} */
  const needles = [[160, 214], [40, 214], [85, 385]];
  for (const [x, y] of needles) {
    await tap(page, x, y);
    await page.getByTestId('marking-done').click();
  }
}

/** Scrolls so the session tabs sit just below the (sticky) demo banner. */
async function showWorkspace(/** @type {import('playwright').Page} */ page) {
  await page.evaluate(() => {
    const banner = document.querySelector('[data-testid="demo-banner"]');
    const tabs = document.querySelector('[role="tablist"]') ?? document.querySelector('[data-testid="tab-today"]');
    if (!tabs) return;
    const offset = (banner?.getBoundingClientRect().height ?? 0) + 8;
    window.scrollTo(0, window.scrollY + tabs.getBoundingClientRect().top - offset);
  });
}

const shots = [
  { name: 'ipad-portrait', browser: webkit, viewport: { width: 820, height: 1180 }, touch: true },
  { name: 'ipad-landscape', browser: webkit, viewport: { width: 1180, height: 820 }, touch: true },
  { name: 'desktop', browser: chromium, viewport: { width: 1440, height: 900 }, touch: false },
];

try {
  for (const s of shots) {
    const browser = await s.browser.launch();
    const page = await browser.newPage({ viewport: s.viewport, deviceScaleFactor: 2, hasTouch: s.touch, locale: 'en-GB', timezoneId: 'Europe/Copenhagen' });
    await prepare(page);
    if (s.name === 'ipad-landscape') {
      await page.locator('details.chart-options > summary').click();
      await page.getByTestId('show-previous').check();
    }
    if (s.name !== 'desktop') await showWorkspace(page);
    await page.screenshot({ path: join(OUT, `${s.name}.png`) });
    if (s.name === 'desktop') {
      await page.getByTestId('view').selectOption('footZones');
      await page.getByTestId('mark-type').selectOption('pain');
      for (const [x, y] of /** @type {Array<[number, number]>} */ ([[172, 128], [65, 210], [145, 150]])) {
        await tap(page, x, y);
        await page.getByTestId('marking-done').click();
      }
      await page.getByTestId('chart-footZones').screenshot({ path: join(OUT, 'foot-zones.png') });
      await page.getByTestId('view').selectOption('all');
      await page.getByTestId('demo-banner').evaluate((el) => (el.style.display = 'none'));
      await page.getByTestId('overview').screenshot({ path: join(OUT, 'overview.png') });
      await page.getByTestId('demo-banner').evaluate((el) => el.style.removeProperty('display'));
      await page.getByTestId('undo').click({ clickCount: 3 });
      await page.getByTestId('tab-progress').click();
      await page.screenshot({ path: join(OUT, 'progress.png') });
      await page.getByTestId('tab-history').click();
      await page.getByTestId('history-item').first().click();
      await page.screenshot({ path: join(OUT, 'history.png') });
      await page.getByTestId('export-open').click();
      await page.screenshot({ path: join(OUT, 'export-dialog.png') });
    }
    await browser.close();
  }
  // First page and a history page of the sample PDF.
  execFileSync('pdftoppm', ['-png', '-r', '80', '-f', '1', '-l', '1', '-singlefile', 'dist-demo/sample.pdf', join(OUT, 'pdf-page-1')]);
  const pages = Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', ['dist-demo/sample.pdf'], { encoding: 'utf8' }))?.[1]);
  execFileSync('pdftoppm', ['-png', '-r', '80', '-f', String(pages), '-l', String(pages), '-singlefile', 'dist-demo/sample.pdf', join(OUT, 'pdf-history-page')]);
} finally {
  server.close();
}
process.stdout.write(`Screenshots written to ${OUT}/\n`);
