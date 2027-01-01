// @ts-check
/**
 * Runs after `vite build`. Writes the brand files, the service worker and the
 * CSP meta tag into the build output, using the same generator as the
 * container start script.
 *
 *   node scripts/postbuild.mjs          -> dist/ with the default brand
 *   node scripts/postbuild.mjs --demo   -> dist-demo/ with demo brands and a sample PDF
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateBrandFiles } from '../server/brand/generate.mjs';
import { META_CSP } from '../server/headers.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const demo = process.argv.includes('--demo');
const distDir = join(root, demo ? 'dist-demo' : 'dist');

if (demo) {
  execFileSync(process.execPath, ['scripts/run-ts.mjs', 'scripts/make-sample-pdf.ts', join(distDir, 'sample.pdf'), 'da'], { cwd: root, stdio: 'inherit' });
}

const { files, warnings, brand } = generateBrandFiles({
  distDir,
  brandDir: join(root, 'brand'),
  defaultBrandDir: join(root, 'brand'),
  swTemplate: readFileSync(join(root, 'server', 'sw-template.js'), 'utf8'),
  cspMeta: META_CSP,
  demoBrandDirs: demo ? [join(root, 'brand-examples', 'nordlys'), join(root, 'brand-examples', 'havbris')] : [],
});
for (const w of warnings) console.warn(`Warning: ${w}`);
for (const [path, body] of files) {
  mkdirSync(dirname(join(distDir, path)), { recursive: true });
  writeFileSync(join(distDir, path), body);
}
console.log(`postbuild: ${files.size} generated files written to ${distDir} (brand ${brand.hash})`);
