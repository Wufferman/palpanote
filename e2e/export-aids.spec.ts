import { expect, test, type JSHandle, type Page } from '@playwright/test';
import { closeClient, confirmImport, createClient, exportPdf, tapFigure, useDownloadSaving } from './helpers';

/** A pretend share sheet that records what it was given. */
async function fakeShare(page: Page, result: 'ok' | 'abort' | 'error'): Promise<void> {
  await page.addInitScript((r) => {
    const w = window as unknown as { __shared: { name: string; type: string; size: number }[] };
    w.__shared = [];
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: (data: ShareData) => Boolean(data.files?.length) });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data: ShareData) => {
        if (r === 'abort') throw new DOMException('cancelled', 'AbortError');
        if (r === 'error') throw new DOMException('no', 'NotAllowedError');
        for (const f of data.files ?? []) w.__shared.push({ name: f.name, type: f.type, size: f.size });
      },
    });
  }, result);
}

async function createExport(page: Page): Promise<void> {
  await createClient(page, 'SH-1');
  await tapFigure(page, 'front', 100, 200);
  await page.getByTestId('export-open').click();
  await page.getByTestId('export-create').click();
  await expect(page.getByTestId('export-verified')).toBeVisible({ timeout: 60_000 });
}

test('share sends the verified PDF to the share sheet and counts as exported', async ({ page }) => {
  await fakeShare(page, 'ok');
  await page.goto('/');
  await createExport(page);
  const filename = await page.getByTestId('export-filename').textContent();
  await page.getByTestId('export-share').click();
  await expect(page.getByTestId('export-dialog')).toContainText('PDF’en er delt.');
  await expect(page.getByTestId('export-reminder')).toBeVisible();
  const shared = await page.evaluate(() => (window as unknown as { __shared: unknown[] }).__shared);
  expect(shared).toEqual([{ name: filename, type: 'application/pdf', size: expect.any(Number) as unknown }]);
  await page.getByTestId('export-close').click();
  await expect(page.getByTestId('export-status')).toHaveText('Alle ændringer er eksporteret');
});

test('a cancelled or failed share leaves the work unexported', async ({ page }) => {
  await fakeShare(page, 'error');
  await page.goto('/');
  await createExport(page);
  await page.getByTestId('export-share').click();
  await expect(page.getByTestId('export-share-failed')).toBeVisible();
  await expect(page.getByTestId('export-save')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('export-status')).toHaveText('Ændringer er ikke eksporteret');
});

test('without a share sheet there is no share button', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { configurable: true, value: undefined }));
  await page.goto('/');
  await createExport(page);
  await expect(page.getByTestId('export-share')).toHaveCount(0);
  await expect(page.getByTestId('export-save')).toHaveClass(/btn-primary/);
});

test('the header shows how long work has been unexported, and reminds after 15 minutes', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await createClient(page, 'NU-1');
  const status = page.getByTestId('export-status');
  await expect(status).toHaveText('Ændringer er ikke eksporteret');
  // Stay active, so the idle screen does not hide the client.
  for (let i = 0; i < 4; i++) {
    await page.clock.fastForward('04:00');
    await page.keyboard.press('Shift');
  }
  await expect(status).toHaveText('Ikke eksporteret · 16 min');
  const nudge = page.getByTestId('export-nudge');
  await expect(nudge).toContainText('ikke eksporteret i 16 minutter');
  await page.getByTestId('nudge-later').click();
  await expect(nudge).toHaveCount(0);

  for (let i = 0; i < 4; i++) {
    await page.clock.fastForward('04:00');
    await page.keyboard.press('Shift');
  }
  await expect(nudge).toBeVisible();
  await page.getByTestId('nudge-export').click();
  await expect(page.getByTestId('export-dialog')).toBeVisible();
  await expect(nudge).toHaveCount(0);
});

async function pdfTransfer(page: Page, bytes: Buffer): Promise<JSHandle<DataTransfer>> {
  return page.evaluateHandle((b64) => {
    const data = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([data], 'record.pdf', { type: 'application/pdf' }));
    return dt;
  }, bytes.toString('base64'));
}

/** Drops on an element outside the import drop zone. Returns whether the browser's own handling was stopped. */
async function dropOn(page: Page, selector: string, dt: JSHandle<DataTransfer>): Promise<boolean> {
  return page.evaluate(
    ([sel, transfer]) => {
      const target = document.querySelector(sel)!;
      target.dispatchEvent(new DragEvent('dragenter', { dataTransfer: transfer, bubbles: true, cancelable: true }));
      const e = new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true });
      target.dispatchEvent(e);
      return e.defaultPrevented;
    },
    [selector, dt] as const,
  );
}

test('a PDF dropped anywhere on the window opens it; with a client open a drop does nothing', async ({ page }) => {
  await useDownloadSaving(page);
  await page.goto('/');
  await createClient(page, 'DROP-1');
  await tapFigure(page, 'front', 100, 200);
  const { bytes } = await exportPdf(page);
  const dt = await pdfTransfer(page, bytes);

  // A client is open: the drop is stopped and nothing changes.
  await tapFigure(page, 'front', 80, 150);
  expect(await dropOn(page, '.app-footer', dt)).toBe(true);
  await expect(page.getByTestId('drop-overlay')).toHaveCount(0);
  await expect(page.getByTestId('client-id')).toContainText('DROP-1');
  await expect(page.getByTestId('export-status')).toHaveText('Ændringer er ikke eksporteret');

  await page.getByTestId('close-open').click();
  await page.getByTestId('close-confirm').click();
  await expect(page.getByTestId('start-new')).toBeVisible();

  // The start screen: the overlay shows while dragging, and the drop opens the PDF.
  await page.evaluate((transfer) => {
    document.querySelector('.app-footer')!.dispatchEvent(new DragEvent('dragenter', { dataTransfer: transfer, bubbles: true }));
  }, dt);
  await expect(page.getByTestId('drop-overlay')).toBeVisible();
  expect(await dropOn(page, '.app-footer', dt)).toBe(true);
  await expect(page.getByTestId('drop-overlay')).toHaveCount(0);
  await expect(page.getByTestId('import-confirm')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('confirm-client-number')).toHaveText('DROP-1');
  await confirmImport(page);
  await expect(page.getByTestId('client-id')).toContainText('DROP-1');
  await closeClient(page);
});

test('after a successful export, closing the client is the default next step', async ({ page }) => {
  await useDownloadSaving(page);
  await page.goto('/');
  await createClient(page, 'CL-1');
  await tapFigure(page, 'front', 100, 200);
  await page.getByTestId('export-open').click();
  await page.getByTestId('export-create').click();
  await expect(page.getByTestId('export-verified')).toBeVisible({ timeout: 60_000 });
  await Promise.all([page.waitForEvent('download'), page.getByTestId('export-save').click()]);
  await page.getByTestId('export-yes-saved').click();
  const closeClient = page.getByTestId('export-close-client');
  await expect(closeClient).toBeFocused();
  await expect(closeClient).toHaveClass(/btn-primary/);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('start-new')).toBeVisible();
  await expect(page.getByTestId('client-id')).toHaveCount(0);
  await expect(page.getByText('CL-1')).toHaveCount(0);
});
