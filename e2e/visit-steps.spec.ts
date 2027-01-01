import { expect, test } from '@playwright/test';
import { closeClient, confirmImport, createClient, exportPdf, importPdf, step, tapFigure, useDownloadSaving } from './helpers';

test.beforeEach(async ({ page }) => {
  await useDownloadSaving(page);
  await page.goto('/');
  await page.getByTestId('lang').selectOption('en');
});

test('a visit from start to finish with the Next buttons; everything entered is in the saved PDF', async ({ page }) => {
  await expect(page.getByTestId('how-it-works').locator('li')).toHaveCount(3);
  await page.getByTestId('start-new').click();
  await page.getByTestId('new-number').fill('VS-1');
  await page.getByTestId('new-create').click();

  await expect(page.getByTestId('step-before')).toHaveAttribute('aria-current', 'step');
  await page.locator('#f-reason').fill('Stiff neck');
  await page.getByRole('group', { name: 'Consent' }).getByRole('radio', { name: 'Yes' }).check();
  await expect(page.getByTestId('step-next')).toContainText('Next: Body chart');
  await page.getByTestId('step-next').click();

  // The keyboard and the view follow to the top of the next step.
  await expect(page.getByTestId('step-chart')).toBeFocused();
  await expect(page.getByTestId('step-chart')).toBeInViewport();
  await page.getByTestId('view').selectOption('front');
  await tapFigure(page, 'front', 70, 92);
  await page.getByTestId('step-next').click();

  await expect(page.getByTestId('visit-markings')).toContainText('Right shoulder: tension 5/10');
  await page.locator('#f-notes').fill('Worked on the neck');
  await page.getByTestId('open-chart').click();
  await expect(page.getByTestId('chart-front').getByTestId('marking')).toHaveCount(1);
  await step(page, 'after');
  await expect(page.locator('#f-notes')).toHaveValue('Worked on the neck');
  await page.getByTestId('visit-finish').click();
  await expect(page.getByTestId('export-dialog')).toBeVisible();
  await expect(page.getByTestId('export-dialog')).toContainText('not encrypted');
  await page.getByRole('button', { name: 'Cancel' }).click();

  const { bytes } = await exportPdf(page);
  await closeClient(page);
  await importPdf(page, bytes);
  await confirmImport(page);
  await page.getByTestId('tab-history').click();
  await page.getByTestId('history-item').click();
  for (const text of ['Stiff neck', 'Worked on the neck', '- Right shoulder: tension 5/10']) await expect(page.locator('.col-fields')).toContainText(text);
});

test('steps can be opened in any order, and the step is kept while looking at the history', async ({ page }) => {
  await createClient(page, 'VS-2');
  await step(page, 'after');
  await page.locator('#f-plan').fill('Call on Monday');
  await page.getByTestId('tab-history').click();
  await page.getByTestId('tab-today').click();
  await expect(page.locator('#f-plan')).toHaveValue('Call on Monday');
  await step(page, 'before');
  await expect(page.locator('#f-reason')).toBeVisible();
});

test('the privacy notice is always visible at the top, and not repeated', async ({ page }) => {
  const notice = page.getByText('Data is saved only in the PDF you export');
  await expect(notice).toHaveCount(1);
  await expect(notice).toBeInViewport();
  await createClient(page, 'VS-3');
  await expect(notice).toHaveCount(1);
});
