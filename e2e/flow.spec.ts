import { expect, test } from '@playwright/test';
import { closeClient, confirmImport, createClient, exportPdf, figurePoint, importPdf, tapFigure, useDownloadSaving, step } from './helpers';

test.beforeEach(async ({ page }) => {
  await useDownloadSaving(page);
  await page.goto('/');
});

test('full flow: new client, document, export, close, import, addendum, second export', async ({ page }) => {
  await expect(page.getByTestId('privacy-notice')).toContainText('Data gemmes kun i den PDF, du eksporterer');
  await createClient(page, 'K-3001', 'Åse Østergård');
  await expect(page.getByTestId('export-status')).toHaveText('Ikke gemt endnu');

  // Left and right are the client's own: labelled per view.
  await expect(page.getByTestId('label-viewer-left')).toContainText('Klientens højre');
  await expect(page.getByTestId('label-viewer-right')).toContainText('Klientens venstre');

  // Front view, viewer's left shoulder = client's RIGHT shoulder.
  await tapFigure(page, 'front', 70, 92);
  const editor = page.getByTestId('marking-editor');
  await expect(editor).toContainText('Højre skulder: spænding 5/10');
  await editor.getByRole('button', { name: '+1' }).click();
  await editor.getByRole('button', { name: '+1' }).click();
  await expect(editor).toContainText('Højre skulder: spænding 7/10');
  await editor.getByRole('button', { name: 'Færdig' }).click();

  // Back view, viewer's left lower back = client's LEFT side.
  await page.getByTestId('view').selectOption('back');
  await expect(page.getByTestId('label-viewer-left')).toContainText('Klientens venstre');
  await page.getByTestId('mark-type').selectOption('pain');
  await page.getByTestId('mark-layer').selectOption('client');
  await tapFigure(page, 'back', 75, 190);
  await expect(editor).toContainText('Venstre lænd: smerte 5/10');

  // Drag it across the spine: it becomes the client's right side.
  const from = await figurePoint(page, 'back', 75, 190);
  const to = await figurePoint(page, 'back', 125, 190);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, from.y, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByTestId('marking').and(page.locator('[data-type="pain"]'))).toHaveAttribute('aria-label', /Højre lænd: smerte 5\/10/);

  // Undo and redo the move.
  await page.getByTestId('undo').click();
  await expect(page.locator('[data-type="pain"]')).toHaveAttribute('aria-label', /Venstre lænd/);
  await page.getByTestId('redo').click();
  await expect(page.locator('[data-type="pain"]')).toHaveAttribute('aria-label', /Højre lænd/);

  // Record fields and generated text that only appends.
  await step(page, 'before');
  await page.locator('#f-reason').fill('Ondt i lænden efter flytning. Æble, øl og å.');
  await step(page, 'after');
  await page.locator('#f-notes').fill('Egne noter først.');
  await page.getByTestId('insert-from-markings').click();
  const notes = await page.locator('#f-notes').inputValue();
  expect(notes.startsWith('Egne noter først.')).toBe(true);
  expect(notes).toContain('Højre skulder: spænding 7/10');
  expect(notes).toContain('Højre lænd: smerte 5/10');

  // Needle mismatch: warning, and export needs confirmation.
  await page.locator('#needles-in').fill('6');
  await page.locator('#needles-out').fill('5');
  await expect(page.getByTestId('needles-warning')).toBeVisible();
  await page.getByTestId('export-open').click();
  await expect(page.getByTestId('export-create')).toBeDisabled();
  await page.getByTestId('needles-confirm').check();
  await expect(page.getByTestId('export-create')).toBeEnabled();
  await page.getByRole('button', { name: 'Annullér' }).click();

  const first = await exportPdf(page);
  expect(first.filename).toMatch(/^K-3001_\d{4}-\d{2}-\d{2}_v1\.pdf$/);
  expect(first.download.suggestedFilename()).toBe(first.filename);
  expect(first.filename).not.toContain('Åse');
  await expect(page.getByTestId('export-status')).toHaveText('Alt er gemt');

  await closeClient(page);
  await expect(page.getByTestId('client-id')).toHaveCount(0);

  // Import the exported PDF again.
  await importPdf(page, first.bytes);
  await expect(page.getByTestId('confirm-client-number')).toHaveText('K-3001');
  await expect(page.getByTestId('confirm-sessions')).toHaveText('1');
  await expect(page.getByTestId('confirm-version')).toHaveText('v1');
  await expect(page.getByTestId('confirm-import')).toBeDisabled();
  await confirmImport(page);
  await expect(page.getByTestId('export-status')).toHaveText('Alt er gemt');

  // The imported session is read-only; corrections are dated addenda.
  await page.getByTestId('tab-history').click();
  await page.getByTestId('history-item').first().click();
  await expect(page.getByText('Importeret behandling (skrivebeskyttet)')).toBeVisible();
  await expect(page.getByText('Ondt i lænden efter flytning. Æble, øl og å.')).toBeVisible();
  await page.getByLabel('Tilføj tilføjelse').fill('Rettelse: smerten var i højre side. Ærø.');
  await page.getByRole('button', { name: 'Tilføj', exact: true }).click();
  await expect(page.getByTestId('addendum')).toContainText('Rettelse: smerten var i højre side. Ærø.');
  await expect(page.getByTestId('export-status')).toHaveText('Ikke gemt endnu');

  // Today's session, with markings copied from the last session.
  await page.getByTestId('tab-today').click();
  await page.getByTestId('start-session').click();
  await step(page, 'chart');
  await page.getByText('Visningsvalg').click();
  await page.getByTestId('copy-last').click();
  await expect(page.getByTestId('marking')).toHaveCount(1); // front view shows the shoulder
  await page.getByTestId('view').selectOption('back');
  await expect(page.getByTestId('marking')).toHaveCount(1);
  await step(page, 'before');
  await page.locator('#f-reason').fill('Opfølgning');

  const second = await exportPdf(page);
  expect(second.filename).toMatch(/_v2\.pdf$/);
  await closeClient(page);

  await importPdf(page, second.bytes);
  await expect(page.getByTestId('confirm-sessions')).toHaveText('2');
  await expect(page.getByTestId('confirm-version')).toHaveText('v2');
  await confirmImport(page);
  await page.getByTestId('tab-history').click();
  await expect(page.getByTestId('history-item')).toHaveCount(2);
  await page.getByTestId('history-item').last().click();
  await expect(page.getByTestId('addendum')).toContainText('Rettelse: smerten var i højre side. Ærø.');
});

test('language switch translates the interface', async ({ page }) => {
  await page.getByTestId('lang').selectOption('en');
  await expect(page.getByTestId('privacy-notice')).toContainText('Data is saved only in the PDF you export');
  await expect(page.getByTestId('start-new')).toHaveText('New client');
  await createClient(page, 'E-1');
  await expect(page.getByTestId('label-viewer-left')).toContainText("Client's right");
  await page.getByTestId('view').selectOption('back');
  await expect(page.getByTestId('label-viewer-left')).toContainText("Client's left");
});

test('keyboard: place, move and delete a marking', async ({ page }) => {
  await createClient(page, 'KB-1');
  const svg = page.getByTestId('chart-front');
  await svg.focus();
  // The cursor starts at the centre of the chest area; place a marking there.
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('marking')).toHaveCount(1);
  const marking = page.getByTestId('marking');
  await marking.focus();
  const before = await marking.getAttribute('transform');
  await page.keyboard.press('ArrowLeft');
  await expect(marking).not.toHaveAttribute('transform', before!);
  await marking.focus();
  await page.keyboard.press('Delete');
  await expect(page.getByTestId('marking')).toHaveCount(0);
});

test('closing with unexported changes warns first', async ({ page }) => {
  await createClient(page, 'W-1');
  await page.getByTestId('close-open').click();
  await expect(page.getByTestId('close-dialog')).toContainText('der ikke er gemt');
  await page.getByRole('button', { name: 'Annullér' }).click();
  await expect(page.getByTestId('client-id')).toBeVisible();
});

test('a confirmed save through the file picker needs no question', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { showSaveFilePicker: unknown; __saved: number };
    w.__saved = 0;
    w.showSaveFilePicker = async () => ({
      createWritable: async () => ({
        write: async (blob: Blob) => {
          w.__saved = blob.size;
        },
        close: async () => undefined,
      }),
    });
  });
  await page.goto('/');
  await createClient(page, 'FS-1');
  await page.getByTestId('export-open').click();
  await page.getByTestId('export-create').click();
  await page.getByTestId('export-save').click();
  await expect(page.getByTestId('export-reminder')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __saved: number }).__saved)).toBeGreaterThan(10_000);
  await expect(page.getByTestId('export-status')).toHaveText('Alt er gemt');
});

test('needles: placed on the chart, counted, described, exported and imported', async ({ page }) => {
  await createClient(page, 'K-3100');
  await page.getByTestId('mark-type').selectOption('needle');
  // Needles are always the therapist's: the client layer cannot be chosen for them.
  await expect(page.getByTestId('mark-layer')).toBeDisabled();
  await expect(page.getByTestId('mark-layer')).toHaveValue('therapist');

  await tapFigure(page, 'front', 160, 210); // client's left forearm
  await expect(page.getByTestId('marking-editor')).toContainText('Venstre underarm: nål');
  await expect(page.getByTestId('intensity-value')).toHaveCount(0);
  await page.locator('#marking-note').fill('LI4, 20 min');
  await page.getByTestId('marking-done').click();
  await tapFigure(page, 'front', 85, 380); // client's right lower leg
  await page.getByTestId('marking-done').click();

  const needles = page.locator('[data-testid="marking"][data-type="needle"]');
  await expect(needles).toHaveCount(2);
  await expect(needles.first()).toHaveAttribute('data-layer', 'therapist');
  await expect(needles.first().locator('text')).toHaveCount(0); // no intensity number

  await step(page, 'after');
  await expect(page.getByTestId('needles-on-chart')).toContainText('2 nåle markeret på kortet.');
  await page.getByTestId('use-chart-count').click();
  await expect(page.locator('#needles-in')).toHaveValue('2');
  await expect(page.getByTestId('use-chart-count')).toHaveCount(0);
  await page.locator('#needles-out').fill('2');
  await expect(page.getByTestId('needles-warning')).toHaveCount(0);

  await page.getByTestId('insert-from-markings').click();
  await expect(page.locator('#f-notes')).toHaveValue('Nåle (2):\n- Venstre underarm (LI4, 20 min)\n- Højre underben');

  await step(page, 'chart');
  // Changing a needle to another type gives it an intensity again.
  await needles.last().click();
  await page.getByTestId('edit-type').selectOption('pain');
  await expect(page.getByTestId('intensity-value')).toHaveText('5');
  await page.getByTestId('undo').click();
  await expect(needles).toHaveCount(2);

  const { bytes } = await exportPdf(page);
  await closeClient(page);
  await importPdf(page, bytes);
  await confirmImport(page);
  await page.getByTestId('tab-history').click();
  await page.getByTestId('history-item').first().click();
  await expect(page.locator('[data-testid="marking"][data-type="needle"]')).toHaveCount(2);
});
