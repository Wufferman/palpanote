import { expect, test, type Page } from '@playwright/test';
import { createClient, figurePoint } from './helpers';

/** Sends pointer events as a pencil or finger would. Browsers refuse to capture synthetic pointers, so capture is stubbed. */
async function pointer(page: Page, type: 'pointerdown' | 'pointermove' | 'pointerup', kind: 'pen' | 'touch' | 'mouse', id: number, x: number, y: number) {
  await page.evaluate(
    ([type, kind, id, x, y]) => {
      const svg = document.querySelector('[data-testid="chart-front"]')!;
      svg.setPointerCapture = () => {};
      const target = document.elementFromPoint(x, y)?.closest('[data-testid="chart-front"]') ? document.elementFromPoint(x, y)! : svg;
      target.dispatchEvent(new PointerEvent(type, { pointerType: kind, pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0 }));
    },
    [type, kind, id, x, y] as const,
  );
}
async function tap(page: Page, kind: 'pen' | 'touch' | 'mouse', fx: number, fy: number, id = 5) {
  const p = await figurePoint(page, 'front', fx, fy);
  await pointer(page, 'pointerdown', kind, id, p.x, p.y);
  await pointer(page, 'pointerup', kind, id, p.x, p.y);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await createClient(page, 'IN-1');
});

test('with a pencil, markings can be placed close together; a finger picks the nearby marking', async ({ page }) => {
  const markings = page.getByTestId('chart-front').getByTestId('marking');
  await tap(page, 'pen', 90, 130);
  await tap(page, 'pen', 100, 130);
  await expect(markings).toHaveCount(2);
  // On the symbol itself the pencil selects.
  await tap(page, 'pen', 91, 130);
  await expect(markings).toHaveCount(2);
  await expect(markings.first()).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(800); // longer than the resting-hand window
  await tap(page, 'touch', 110, 130);
  await expect(markings).toHaveCount(2);
  await expect(markings.nth(1)).toHaveAttribute('aria-pressed', 'true');
});

test('a hand resting on the screen while using the pencil places nothing', async ({ page }) => {
  const markings = page.getByTestId('chart-front').getByTestId('marking');
  const palm = await figurePoint(page, 'front', 80, 300);
  const tip = await figurePoint(page, 'front', 90, 130);
  // The hand lands first, then the pencil.
  await pointer(page, 'pointerdown', 'touch', 1, palm.x, palm.y);
  await pointer(page, 'pointerdown', 'pen', 2, tip.x, tip.y);
  await pointer(page, 'pointerup', 'pen', 2, tip.x, tip.y);
  await pointer(page, 'pointerup', 'touch', 1, palm.x, palm.y);
  await expect(markings).toHaveCount(1);
  // Or it touches again right after.
  await tap(page, 'pen', 90, 180);
  await tap(page, 'touch', 80, 300, 3);
  await expect(markings).toHaveCount(2);
});

for (const height of [600, 720, 900]) test(`pinching zooms in on the spot between the fingers and places nothing (window height ${height})`, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height });
  const spot = await figurePoint(page, 'front', 70, 92);
  const scrollBefore = await page.evaluate(() => window.scrollY);
  await pointer(page, 'pointerdown', 'touch', 1, spot.x - 20, spot.y);
  await pointer(page, 'pointerdown', 'touch', 2, spot.x + 20, spot.y);
  await pointer(page, 'pointermove', 'touch', 1, spot.x - 50, spot.y);
  await pointer(page, 'pointermove', 'touch', 2, spot.x + 50, spot.y);
  // Measured without figurePoint, which scrolls the page first.
  await expect(page.getByTestId('chart-front')).not.toHaveAttribute('viewBox', '0 0 200 440');
  const after = await page.getByTestId('chart-front').evaluate((el) => {
    const p = new DOMPoint(70, 92).matrixTransform((el as SVGSVGElement).getScreenCTM()!);
    return { x: p.x, y: p.y, scroll: window.scrollY };
  });
  expect(after.scroll).toBe(scrollBefore);
  expect(Math.abs(after.x - spot.x)).toBeLessThan(2);
  expect(Math.abs(after.y - spot.y)).toBeLessThan(2);
  const width = await page.getByTestId('chart-front').evaluate((el) => (el as SVGSVGElement).viewBox.baseVal.width);
  expect(width).toBeCloseTo(80, 0); // 2.5 times larger
  await pointer(page, 'pointerup', 'touch', 1, spot.x - 50, spot.y);
  await pointer(page, 'pointerup', 'touch', 2, spot.x + 50, spot.y);
  await expect(page.getByTestId('chart-front').getByTestId('marking')).toHaveCount(0);
});
