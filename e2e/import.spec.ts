import { expect, test } from '@playwright/test';
import { createClient, exportPdf, importPdf, tapFigure, useDownloadSaving, step } from './helpers';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test.beforeEach(async ({ page }) => {
  await useDownloadSaving(page);
  await page.goto('/');
});

async function exportedHistoryText(page: import('@playwright/test').Page, clientNumber: string) {
  await createClient(page, clientNumber);
  await tapFigure(page, 'front', 70, 92);
  await step(page, 'after');
  await page.locator('#f-notes').fill('x'.repeat(3000));
  const { bytes } = await exportPdf(page);
  const dir = mkdtempSync(join(tmpdir(), 'pn-'));
  writeFileSync(join(dir, 'r.pdf'), bytes);
  const text = execFileSync('pdftotext', [join(dir, 'r.pdf'), '-']).toString();
  const lines = text.split('\n').filter((l) => l.startsWith('PNH1:'));
  return { bytes, lines, dir };
}

test('paste fallback reports missing lines and imports nothing', async ({ page }) => {
  const { lines } = await exportedHistoryText(page, 'P-1');
  expect(lines.length).toBeGreaterThan(3);
  await page.getByTestId('close-open').click();
  await page.getByTestId('close-confirm').click();
  await page.getByTestId('start-import').click();
  await page.getByText('Indsæt tekst i stedet').click();
  await page.getByTestId('paste-text').fill(lines.filter((_, i) => i !== 2).join('\n'));
  await page.getByTestId('paste-read').click();
  const error = page.getByTestId('import-error');
  await expect(error).toHaveAttribute('data-code', 'incomplete');
  await expect(error).toContainText('Manglende linjer: 2');
  await expect(error).toContainText('Intet er importeret');
  await expect(page.getByTestId('client-id')).toHaveCount(0);

  // The complete text works.
  await page.getByTestId('paste-text').fill(`Page 1\n${[...lines].reverse().join('\n\n')}\n`);
  await page.getByTestId('paste-read').click();
  await expect(page.getByTestId('confirm-client-number')).toHaveText('P-1');
});

test('lines from two exports are rejected', async ({ page }) => {
  const a = await exportedHistoryText(page, 'M-1');
  await page.getByTestId('close-open').click();
  await page.getByTestId('close-confirm').click();
  const b = await exportedHistoryText(page, 'M-2');
  await page.getByTestId('close-open').click();
  await page.getByTestId('close-confirm').click();
  await page.getByTestId('start-import').click();
  await page.getByText('Indsæt tekst i stedet').click();
  await page.getByTestId('paste-text').fill([...a.lines.slice(0, 2), ...b.lines.slice(2)].join('\n'));
  await page.getByTestId('paste-read').click();
  await expect(page.getByTestId('import-error')).toHaveAttribute('data-code', 'mixedExports');
});

test('a client copy has no history and cannot be imported', async ({ page }) => {
  await createClient(page, 'CC-1');
  await step(page, 'before');
  await page.locator('#f-reason').fill('Klientkopi test');
  await page.getByTestId('copy-open').click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('copy-create').click()]);
  expect(download.suggestedFilename()).toMatch(/^CC-1_\d{4}-\d{2}-\d{2}_client_copy\.pdf$/);
  const bytes = readFileSync((await download.path())!);
  await page.getByRole('button', { name: 'Luk', exact: true }).click();
  await page.getByTestId('close-open').click();
  await page.getByTestId('close-confirm').click();
  await page.getByTestId('start-import').click();
  await page.getByTestId('import-file').setInputFiles({ name: 'copy.pdf', mimeType: 'application/pdf', buffer: bytes });
  await expect(page.getByTestId('import-error')).toHaveAttribute('data-code', 'noHistory');
});

test('a file that is not a PDF is reported', async ({ page }) => {
  await page.getByTestId('start-import').click();
  await page.getByTestId('import-file').setInputFiles({ name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a pdf at all') });
  await expect(page.getByTestId('import-error')).toHaveAttribute('data-code', /notPdf|noHistory/);
});

test('imported text is rendered as plain text, never as HTML', async ({ page }) => {
  await createClient(page, 'X-1');
  await step(page, 'before');
  await page.locator('#f-reason').fill('<img src=x onerror="document.title=\'pwned\'"><b>bold</b>');
  const { bytes } = await exportPdf(page);
  await page.getByTestId('close-open').click();
  await page.getByTestId('close-confirm').click();
  await importPdf(page, bytes);
  await page.getByTestId('confirm-check').check();
  await page.getByTestId('confirm-import').click();
  await page.getByTestId('tab-history').click();
  await page.getByTestId('history-item').first().click();
  await expect(page.getByText('<img src=x onerror="document.title=\'pwned\'"><b>bold</b>')).toBeVisible();
  expect(await page.locator('main img, main b').count()).toBe(0);
  expect(await page.title()).not.toBe('pwned');
});
