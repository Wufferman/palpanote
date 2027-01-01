import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { createClient, tapFigure } from './helpers';

const DEMO = 'http://localhost:4174/palpanote/';

test('the progress tab shows recorded intensities per place across sessions', async ({ page }) => {
  await page.goto(DEMO);
  await page.getByTestId('lang').selectOption('en');
  await page.getByTestId('tab-progress').click();
  const table = page.getByTestId('progress-table');
  await expect(table).toBeVisible();
  // One column per session (5 in the demo) plus the label column.
  await expect(table.locator('thead th')).toHaveCount(6);
  const rows = page.getByTestId('progress-row');
  expect(await rows.count()).toBeGreaterThan(0);
  for (const row of await rows.all()) {
    const cells = await row.locator('td').allTextContents();
    expect(cells).toHaveLength(5);
    for (const c of cells) expect(c).toMatch(/^(–|(\d|10)(→(\d|10))?)$/);
  }
  await expect(page.getByTestId('progress')).toContainText('it does not mean 0');
  if (test.info().project.name === 'chromium') {
    const results = await new AxeBuilder({ page }).include('[data-testid="progress"]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations).toEqual([]);
  }
});

test('today’s markings appear in the progress tab at once, and a new client starts empty', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('lang').selectOption('en');
  await createClient(page, 'PG-1');
  await page.getByTestId('tab-progress').click();
  await expect(page.getByTestId('progress-empty')).toBeVisible();
  await page.getByTestId('tab-today').click();
  await page.getByTestId('view').selectOption('front');
  await tapFigure(page, 'front', 70, 92);
  await page.keyboard.press('Escape');
  await page.getByTestId('tab-progress').click();
  await expect(page.getByTestId('progress-row')).toHaveCount(1);
  await expect(page.getByTestId('progress-row')).toContainText('Right shoulder (front)');
});
