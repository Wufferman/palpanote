import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createClient, importPdf, tapFigure, step } from './helpers';

/** Automated WCAG 2.2 A/AA checks. They find many, not all, problems; see docs/MANUAL_TESTS.md. */
async function expectAccessible(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(summary, label).toEqual([]);
}

test.describe('accessibility', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'axe results do not depend on the engine; run once');

  for (const locale of ['da', 'en', 'sv', 'nb', 'de'] as const) {
    test(`main screens have no WCAG A/AA violations (${locale})`, async ({ page }) => {
      await page.goto('/');
      await page.getByTestId('lang').selectOption(locale);
      await expectAccessible(page, 'start');
      await page.getByTestId('start-test').click();
      await expectAccessible(page, 'booking system test');
      await page.reload();

      await createClient(page, 'A11Y-1', 'Test Person');
      await expectAccessible(page, 'body chart');
      await step(page, 'before');
      await expectAccessible(page, 'before');
      await step(page, 'chart');
      await tapFigure(page, 'front', 70, 92);
      await expectAccessible(page, 'session with marking editor');
      await page.getByTestId('marking-done').click();
      await page.locator('details.chart-options > summary').click();
      await page.getByTestId('legend').locator('summary').click();
      await expectAccessible(page, 'session with options');
      await page.getByTestId('view').selectOption('footZones');
      await page.getByTestId('find-zone').selectOption('zoneKidneys');
      await expectAccessible(page, 'foot zones');
      await page.getByTestId('view').selectOption('all');
      await expectAccessible(page, 'overview of all charts');
      await step(page, 'after');
      await expectAccessible(page, 'after');
      await page.getByTestId('tab-client').click();
      await expectAccessible(page, 'client details');
      await page.getByTestId('export-open').click();
      await expectAccessible(page, 'export dialog');
    });
  }

  test('import confirmation and the demo have no WCAG A/AA violations', async ({ page }) => {
    await page.goto('/');
    await importPdf(page, readFileSync('dist-demo/sample.pdf'));
    await expectAccessible(page, 'import confirmation');

    await page.goto('http://localhost:4174/palpanote/');
    await expectAccessible(page, 'demo');
    await page.getByTestId('tab-history').click();
    await page.getByTestId('history-item').first().click();
    await expectAccessible(page, 'demo history session');
  });
});
