import { expect, test } from '@playwright/test';
import { closeClient, createClient, tapFigure, step } from './helpers';

test('preferences are remembered on the device, and nothing about the client is stored', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('lang').selectOption('en');
  await createClient(page, 'PREF-7731', 'Fictional Prefname');
  await page.getByTestId('view-back').click();
  await page.getByTestId('type-needle').click();
  await page.locator('details.chart-options > summary').click();
  await page.getByTestId('show-client').uncheck();
  await tapFigure(page, 'back', 100, 200);
  await page.locator('#marking-note').fill('PREFNOTE-123');
  await closeClient(page);

  await page.reload();
  await expect(page.getByTestId('lang')).toHaveValue('en');
  await expect(page.getByTestId('start-new')).toHaveText('New client');
  await page.getByTestId('start-new').click();
  await page.getByTestId('new-number').fill('PREF-2');
  await page.getByTestId('new-create').click();
  await step(page, 'chart');
  await expect(page.getByTestId('view-back')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('chart-back')).toBeVisible();
  await expect(page.getByTestId('type-needle')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('details.chart-options')).toHaveAttribute('open', '');
  await expect(page.getByTestId('show-client')).not.toBeChecked();

  const stored = await page.evaluate(() => ({ ...localStorage }));
  expect(Object.keys(stored)).toEqual(['palpanote.prefs']);
  const text = stored['palpanote.prefs']!;
  for (const secret of ['PREF-7731', 'PREF-2', 'Fictional Prefname', 'PREFNOTE-123']) expect(text).not.toContain(secret);
  expect(JSON.parse(text)).toEqual({ locale: 'en', view: 'back', type: 'needle', optionsOpen: true, showClient: false });
});

test('keyboard shortcuts: Escape closes the marking editor, Ctrl+Z and Ctrl+Shift+Z undo and redo', async ({ page }) => {
  await page.goto('/');
  await createClient(page, 'KS-1');
  await tapFigure(page, 'front', 100, 200);
  await expect(page.getByTestId('marking-editor')).toBeVisible();
  await page.locator('#marking-note').focus();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('marking-editor')).toHaveCount(0);
  await expect(page.getByTestId('marking')).toHaveCount(1);

  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.getByTestId('marking')).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(page.getByTestId('marking')).toHaveCount(1);

  // In a text field, Ctrl+Z is the field's own undo and leaves the chart alone.
  await step(page, 'after');
  await page.locator('#f-notes').fill('abc');
  await page.locator('#f-notes').press('ControlOrMeta+z');
  await step(page, 'chart');
  await expect(page.getByTestId('marking')).toHaveCount(1);
});

test('front and back side by side: place on either view, counts on the view buttons', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('lang').selectOption('en');
  await createClient(page, 'BOTH-1');
  await page.getByTestId('view-both').click();
  await expect(page.getByTestId('chart-front')).toBeVisible();
  await expect(page.getByTestId('chart-back')).toBeVisible();
  await expect(page.getByTestId('label-viewer-left').first()).toHaveText('← Right');

  await page.getByTestId('type-needle').click();
  await tapFigure(page, 'back', 100, 200);
  await expect(page.getByTestId('marking-editor')).toContainText('needle');
  await tapFigure(page, 'front', 100, 200);
  await expect(page.getByTestId('chart-back').getByTestId('marking')).toHaveCount(1);
  await expect(page.getByTestId('chart-front').getByTestId('marking')).toHaveCount(1);
  await expect(page.getByTestId('view-count-front')).toHaveText('1');
  await expect(page.getByTestId('view-count-back')).toHaveText('1');

  // Single view again: the count still shows markings on the hidden side.
  await page.getByTestId('view-front').click();
  await expect(page.getByTestId('chart-back')).toHaveCount(0);
  await expect(page.getByTestId('view-count-back')).toHaveText('1');
  await page.getByTestId('view-both').click();
  await page.reload();
  await page.getByTestId('start-new').click();
  await page.getByTestId('new-number').fill('BOTH-2');
  await page.getByTestId('new-create').click();
  await step(page, 'chart');
  await expect(page.getByTestId('view-both')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('chart-back')).toBeVisible();
});
