import { expect, test } from '@playwright/test';
import { closeClient, confirmImport, createClient, exportPdf, figurePoint, importPdf, useDownloadSaving } from './helpers';

test('needles on a close-up chart survive export and import, and show in the history', async ({ page }) => {
  await useDownloadSaving(page);
  await page.goto('/');
  await page.getByTestId('lang').selectOption('en');
  await createClient(page, 'CU-1');
  await page.getByTestId('type-needle').click();
  // Close-ups are behind "More" until they are used.
  await expect(page.getByTestId('view-hands')).toHaveCount(0);
  await page.getByTestId('more-views').click();
  await page.getByTestId('view-hands').click();
  const p = await figurePoint(page, 'hands', 50, 140);
  await page.mouse.click(p.x, p.y);
  await page.locator('#marking-note').fill('LI4');
  await expect(page.getByTestId('marking-editor')).toContainText('Right back of hand');
  await expect(page.getByTestId('view-count-hands')).toHaveText('1');
  await page.getByTestId('more-views').click();
  await page.getByTestId('view-front').click();
  await expect(page.getByTestId('view-feet')).toHaveCount(0);
  await expect(page.getByTestId('view-count-hands')).toHaveText('1'); // markings are never hidden
  await page.getByTestId('view-hands').click();

  // Between the two rows there is nothing to mark.
  const gap = await figurePoint(page, 'hands', 100, 225);
  await page.mouse.click(gap.x, gap.y);
  await expect(page.getByTestId('chart-hands').getByTestId('marking')).toHaveCount(1);

  const { bytes } = await exportPdf(page);
  await closeClient(page);
  await importPdf(page, bytes);
  await confirmImport(page);
  await page.getByTestId('tab-history').click();
  await page.getByTestId('history-item').click();
  await expect(page.getByTestId('chart-hands').getByTestId('marking')).toHaveCount(1);
  await expect(page.getByTestId('chart-feet')).toHaveCount(0);
  await expect(page.getByTestId('chart-front')).toBeVisible();
});
