import { expect, test } from '@playwright/test';
import { step } from './helpers';

const DEMO = 'http://localhost:4174/palpanote/';

test('the clinic’s quick texts are added on a new line, and only for brands that define them', async ({ page }) => {
  await page.goto(DEMO);
  await page.getByTestId('lang').selectOption('en');

  await page.getByTestId('demo-brand').selectOption({ label: 'Havbris Notes' });
  await page.getByTestId('start-session').click();
  await step(page, 'after');
  const plan = page.locator('#f-plan');
  await plan.fill('Rest tomorrow');
  await page.getByTestId('quick-f-plan').getByRole('button', { name: '+ Follow-up in 2 weeks' }).click();
  await expect(plan).toHaveValue('Rest tomorrow\nFollow-up in 2 weeks');
  await expect(plan).toBeFocused();

  const notes = page.locator('#f-notes');
  await notes.fill('');
  const group = page.getByTestId('quick-f-notes');
  await expect(group).toHaveAttribute('aria-label', 'Quick texts for Treatment notes');
  await group.getByRole('button', { name: '+ Needles retained 20 min' }).click();
  await group.getByRole('button', { name: '+ All needles removed and counted' }).click();
  await expect(notes).toHaveValue('Needles retained 20 min\nAll needles removed and counted');

  // The neutral brand has no quick texts.
  await page.getByTestId('demo-brand').selectOption({ label: 'Palpanote' });
  await expect(page.locator('#f-plan')).toBeVisible();
  await expect(page.locator('.quick-texts')).toHaveCount(0);

  // Nothing about the quick texts or the text written is stored in the browser.
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  expect(stored).not.toContain('Needles retained');
  expect(stored).not.toContain('Rest tomorrow');
});
