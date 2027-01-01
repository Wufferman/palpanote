import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { closeClient, confirmImport, createClient, exportPdf, importPdf, tapFigure, useDownloadSaving, step } from './helpers';

const DEMO = 'http://localhost:4174/palpanote/';

test('"Last time" shows the plan, response, notes and addenda of the previous session, and stays folded when folded', async ({ page }) => {
  await useDownloadSaving(page);
  await page.goto('/');
  await page.getByTestId('lang').selectOption('en');
  await createClient(page, 'LT-1');
  await expect(page.getByTestId('last-time')).toHaveCount(0); // nothing came before
  await step(page, 'after');
  await page.locator('#f-plan').fill('Check the left hip next time');
  await page.locator('#f-response').fill('Felt lighter');
  const { bytes } = await exportPdf(page);
  await closeClient(page);
  await importPdf(page, bytes);
  await confirmImport(page);

  const card = page.getByTestId('last-time');
  await expect(card).toContainText('Check the left hip next time'); // before today's session is started
  await expect(card).toContainText('Felt lighter');
  await page.getByTestId('last-time-open').click();
  await page.getByLabel('Add addendum').fill('It was the right hip');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByTestId('tab-today').click();
  await expect(card).toContainText('It was the right hip');
  await page.getByTestId('start-session').click();
  await expect(card).toBeVisible();

  await card.locator('summary').click();
  await expect(card.getByText('Felt lighter')).toBeHidden();
  await page.getByTestId('tab-history').click();
  await page.getByTestId('tab-today').click();
  await expect(card.getByText('Felt lighter')).toBeHidden();
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
  expect(stored).not.toContain('hip');
  expect(stored).not.toContain('lighter');
});

test('an intensity after the treatment shows on the chart and in Progress, and can be removed', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('lang').selectOption('en');
  await createClient(page, 'BA-1');
  await tapFigure(page, 'front', 70, 92);
  await page.getByTestId('add-after').click();
  await page.getByRole('button', { name: 'After treatment −1' }).click();
  await page.getByRole('button', { name: 'After treatment −1' }).click();
  await expect(page.getByTestId('intensity-after-value')).toHaveText('3');
  await expect(page.getByTestId('intensity-value')).toHaveText('5');
  await expect(page.getByTestId('chart-front').getByTestId('marking')).toContainText('5→3');
  await page.getByTestId('tab-progress').click();
  await expect(page.getByTestId('progress-row').locator('td')).toHaveText('5→3');
  await page.getByTestId('tab-today').click();
  await page.getByTestId('chart-front').getByTestId('marking').focus();
  await page.keyboard.press('Enter');
  await page.getByTestId('remove-after').click();
  await expect(page.getByTestId('chart-front').getByTestId('marking')).toHaveText('5');
});

test('the clinic’s own questions join the checklist and stay with the record', async ({ page }) => {
  await useDownloadSaving(page);
  await page.goto(DEMO);
  await page.getByTestId('lang').selectOption('en');
  await page.getByTestId('demo-brand').selectOption({ label: 'Havbris Notes' });
  await page.getByTestId('start-session').click();
  const question = page.getByRole('group', { name: 'Metal allergy' });
  await question.getByRole('radio', { name: 'Yes' }).check();
  const { bytes } = await exportPdf(page);
  await closeClient(page);
  // A clinic without these questions still sees what was asked and answered.
  await page.getByTestId('demo-brand').selectOption({ label: 'Palpanote' });
  await importPdf(page, bytes);
  await confirmImport(page);
  await page.getByTestId('tab-history').click();
  await page.getByTestId('history-item').first().click();
  await expect(page.getByText('Metal allergy: Yes')).toBeVisible();
  await expect(page.getByText('Epilepsy: Not asked')).toBeVisible();
});

test('booking system test: passes with its own PDF, refuses another record, and warns about a damaged one', async ({ page, browserName }) => {
  await useDownloadSaving(page);
  await page.goto('/');
  await page.getByTestId('lang').selectOption('en');
  await page.getByTestId('start-test').click();
  await page.getByTestId('test-create').click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('test-save').click()]);
  expect(download.suggestedFilename()).toMatch(/^TEST_/);
  const bytes = readFileSync((await download.path())!);
  const result = page.getByTestId('test-result');
  const give = (buffer: Buffer) => page.getByTestId('test-file').setInputFiles({ name: 'back.pdf', mimeType: 'application/pdf', buffer });

  await give(bytes);
  await expect(result).toHaveAttribute('data-result', 'pass');
  if (browserName === 'chromium') expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);
  await give(readFileSync('tests/fixtures/record-v0.5.0-schema4.pdf'));
  await expect(result).toHaveAttribute('data-result', 'other');
  await expect(page.getByText('K-1042')).toHaveCount(0);
  await give(Buffer.from('%PDF-1.4 flattened'));
  await expect(result).toHaveAttribute('data-result', 'fail');
});
