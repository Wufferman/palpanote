import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { step, tapFigure } from './helpers';

async function openChart(page: Page) {
  await page.goto('/');
  await page.getByTestId('lang').selectOption('en');
  await page.getByTestId('start-new').click();
  await page.getByTestId('new-number').fill('CH-1');
  await page.getByTestId('new-create').click();
  await step(page, 'chart');
}

test('front and back show together from the start, and each choice shows what is selected', async ({ page }) => {
  await openChart(page);
  await expect(page.getByTestId('chart-front')).toBeVisible();
  await expect(page.getByTestId('chart-back')).toBeVisible();
  await expect(page.getByLabel('What to mark')).toHaveValue('tension');
  await expect(page.getByLabel('Who noticed it')).toHaveValue('therapist');
  await expect(page.getByLabel('Part of the body')).toHaveValue('both');

  // The choice stays for the next markings, until it is changed.
  await page.getByLabel('What to mark').selectOption('Pain');
  await page.getByLabel('Who noticed it').selectOption('Client');
  await tapFigure(page, 'front', 70, 92);
  await tapFigure(page, 'back', 100, 200);
  const markings = page.locator('[data-testid="marking"][data-type="pain"][data-layer="client"]');
  await expect(markings).toHaveCount(2);

  // Editing one marking changes that one only, not what the next tap gives.
  const editor = page.getByTestId('marking-editor');
  await editor.getByTestId('edit-type').selectOption('scar');
  await editor.getByTestId('edit-layer').selectOption('therapist');
  await expect(page.locator('[data-testid="marking"][data-type="scar"][data-layer="therapist"]')).toHaveCount(1);
  await expect(markings).toHaveCount(1);
  await expect(page.getByTestId('mark-type')).toHaveValue('pain');
});

for (const [name, width, height] of [
  ['tablet', 820, 1180],
  ['phone', 375, 740],
] as const)
  test(`on a ${name}, the editor is in sight after a tap and does not cover the marking`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openChart(page);
    await expect(page.getByTestId('view')).toHaveValue(name === 'phone' ? 'front' : 'both');
    const editor = page.getByTestId('marking-editor');
    const spot = (x: number, y: number) =>
      page.getByTestId('chart-front').evaluate((el, [fx, fy]) => {
        const q = new DOMPoint(fx, fy).matrixTransform((el as SVGSVGElement).getScreenCTM()!);
        return { x: q.x, y: q.y };
      }, [x, y] as const);
    // A shoulder and a lower leg, tapped high and low in the window.
    for (const height01 of [0.9, 0.6, 0.35])
      for (const [x, y] of [[70, 92], [85, 380]] as const) {
        await page.evaluate((by) => window.scrollBy(0, by), (await spot(x, y)).y - height * height01);
        const at = await spot(x, y);
        await page.mouse.click(at.x, at.y);
        await expect(editor).toBeVisible();
        const marking = page.getByTestId('chart-front').locator('[aria-pressed="true"]');
        await expect(marking).toBeInViewport({ ratio: 0.99 });
        const m = (await marking.boundingBox())!;
        const e = (await editor.boundingBox())!;
        expect(m.y + m.height).toBeLessThanOrEqual(e.y);
        expect(height - e.y, 'most of the editor is in sight').toBeGreaterThan(Math.min(e.height, height / 2) * 0.8);
        // The page moves only when it has to.
        if (at.y + 30 < e.y) expect(Math.abs((await spot(x, y)).y - at.y)).toBeLessThan(2);
        // Deleting brings back the empty chart for the next spot.
        await editor.getByRole('button', { name: 'Delete marking' }).click();
        await expect(editor).toHaveCount(0);
      }
    await tapFigure(page, 'front', 100, 130);
    await expect(editor).toBeVisible();
    if (test.info().project.name === 'chromium') {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(axe.violations).toEqual([]);
    }
  });

test('zoom out and reset appear only once zoomed in', async ({ page }) => {
  await openChart(page);
  await page.getByTestId('view').selectOption('front');
  await expect(page.getByRole('button', { name: 'Zoom out' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('button', { name: 'Reset zoom' }).click();
  await expect(page.getByTestId('chart-front')).toHaveAttribute('viewBox', '0 0 200 440');
  await expect(page.getByRole('button', { name: 'Zoom out' })).toHaveCount(0);
});
