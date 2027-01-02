import { expect, test } from '@playwright/test';
import { closeClient, confirmImport, createClient, exportPdf, figurePoint, importPdf, tapFigure, useDownloadSaving } from './helpers';

test('the overview shows every chart, and a tap opens one', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('lang').selectOption('en');
  await createClient(page, 'OV-1');
  await tapFigure(page, 'front', 70, 92);
  await page.getByTestId('view').selectOption('hands');
  await tapFigure(page, 'hands', 150, 140);
  await page.getByTestId('view').selectOption('all');
  const overview = page.getByTestId('overview');
  await expect(overview.locator('.chart-svg')).toHaveCount(6);
  await expect(overview.getByTestId('marking')).toHaveCount(2);
  await expect(page.getByTestId('open-hands')).toHaveText('Hands (1)');
  await expect(page.getByTestId('open-back')).toHaveText('Back (0)');
  await expect(page.getByTestId('marking-editor')).toHaveCount(0);

  // A tap beside a marking adds nothing here: it opens the chart.
  await tapFigure(page, 'feet', 50, 110);
  await expect(page.getByTestId('view')).toHaveValue('feet');
  await expect(page.getByTestId('marking')).toHaveCount(0);

  // A tap on a marking opens its chart with the marking ready to edit.
  await page.getByTestId('view').selectOption('all');
  await tapFigure(page, 'hands', 150, 140);
  await expect(page.getByTestId('view')).toHaveValue('hands');
  await expect(page.getByTestId('marking-editor')).toContainText('Right back of hand');

  await page.getByTestId('view').selectOption('all');
  await page.getByTestId('open-front').press('Enter');
  await expect(page.getByTestId('view')).toHaveValue('front');
});

test('foot zones: the clinic’s chart, finding a zone, and the way through the PDF', async ({ page }) => {
  await useDownloadSaving(page);
  await page.goto('/');
  await page.getByTestId('lang').selectOption('en');
  await createClient(page, 'FZ-1');
  await page.getByTestId('view').selectOption('footZones');
  // Pointing a zone out marks nothing.
  await page.getByTestId('find-zone').selectOption({ label: 'Kidney' });
  await expect(page.getByTestId('highlight').locator('ellipse')).toHaveCount(2);
  await expect(page.getByTestId('marking')).toHaveCount(0);
  // The circles have letters, with their names in a key that points them out as well.
  const heart = page.getByTestId('zone-key').getByRole('button', { name: 'Heart' });
  await expect(heart).toHaveText('B Heart');
  await heart.click();
  await expect(page.getByTestId('highlight').locator('ellipse')).toHaveCount(1);
  await expect(page.getByTestId('find-zone')).toHaveValue('zoneHeart');
  await heart.click();
  await expect(page.getByTestId('highlight')).toHaveCount(0);
  await expect(page.getByTestId('marking')).toHaveCount(0);
  // Colours can be turned off, and stay off on this device.
  await expect(page.getByTestId('zone-colors')).toHaveCount(1);
  await expect(page.getByTestId('zone-groups')).toContainText('Digestion');
  await page.getByTestId('zone-colors-toggle').uncheck();
  await expect(page.getByTestId('zone-colors')).toHaveCount(0);
  await expect(page.getByTestId('zone-groups')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('palpanote.prefs') ?? '{}').zoneColors)).toBe(false);
  await page.getByTestId('zone-colors-toggle').check();
  // The default brand uses the Danish chart.
  await tapFigure(page, 'footZones', 65, 210);
  await expect(page.getByTestId('marking-editor')).toContainText('Left foot, Olesen’s point zone');
  await page.getByTestId('marking-done').click();
  const gap = await figurePoint(page, 'footZones', 100, 258);
  await page.mouse.click(gap.x, gap.y);
  await expect(page.getByTestId('marking')).toHaveCount(1);

  const { bytes } = await exportPdf(page);
  await closeClient(page);
  await importPdf(page, bytes);
  await confirmImport(page);
  await page.getByTestId('tab-history').click();
  await page.getByTestId('history-item').click();
  await expect(page.getByTestId('chart-footZones').getByTestId('marking')).toHaveCount(1);
});
