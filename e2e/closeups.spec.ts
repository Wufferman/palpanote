import { expect, test } from '@playwright/test';
import { closeClient, confirmImport, createClient, exportPdf, figurePoint, importPdf, useDownloadSaving } from './helpers';

test('needles on a close-up chart survive export and import, and show in the history', async ({ page }) => {
  await useDownloadSaving(page);
  await page.goto('/');
  await page.getByTestId('lang').selectOption('en');
  await createClient(page, 'CU-1');
  await page.getByTestId('mark-type').selectOption('needle');
  await page.getByTestId('view').selectOption('hands');
  const p = await figurePoint(page, 'hands', 150, 140);
  await page.mouse.click(p.x, p.y);
  await page.locator('#marking-note').fill('LI4');
  await expect(page.getByTestId('marking-editor')).toContainText('Right back of hand');
  // Markings on a part that is not shown are mentioned, and one tap away.
  await expect(page.getByTestId('elsewhere')).toHaveCount(0);
  await page.getByTestId('view').selectOption('front');
  await expect(page.getByTestId('also-hands')).toHaveText('Hands (1)');
  await page.getByTestId('also-hands').click();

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
