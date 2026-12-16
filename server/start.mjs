#!/usr/bin/env node
// @ts-check
/**
 * Container start script: validates /brand, generates the brand files in
 * memory and serves the app. On an invalid brand it exits with a clear error
 * instead of starting half-branded.
 *
 * Environment:
 *   PORT          default 8080
 *   BRAND_DIR     default /brand (falls back to the built-in neutral brand if
 *                 the folder has no brand.json)
 *   DIST_DIR      default <app>/dist
 *   LOG_REQUESTS  set to 1 to log method, path and status (off by default)
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BrandError, generateBrandFiles } from './brand/generate.mjs';
import { createAppServer } from './server.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const distDir = process.env.DIST_DIR ?? join(root, 'dist');
const defaultBrandDir = join(root, 'brand');
const requested = process.env.BRAND_DIR ?? '/brand';
const brandDir = existsSync(join(requested, 'brand.json')) ? requested : defaultBrandDir;
const port = Number(process.env.PORT ?? 8080);

function loadDist(/** @type {string} */ dir) {
  /** @type {Map<string, Buffer>} */
  const files = new Map();
  const walk = (/** @type {string} */ d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else files.set(relative(dir, p).split(sep).join('/'), readFileSync(p));
    }
  };
  walk(dir);
  return files;
}

let generated;
try {
  generated = generateBrandFiles({ distDir, brandDir, defaultBrandDir, swTemplate: readFileSync(join(here, 'sw-template.js'), 'utf8') });
} catch (e) {
  if (e instanceof BrandError) {
    process.stderr.write(`\nPalpanote cannot start: ${e.message}\n\nFix brand.json (see docs/WHITE_LABEL.md and brand.schema.json) and start again.\n\n`);
    process.exit(1);
  }
  throw e;
}
for (const w of generated.warnings) process.stderr.write(`Warning: ${w}\n`);

const files = loadDist(distDir);
for (const key of [...files.keys()]) if (key.startsWith('brand/')) files.delete(key);
for (const [path, body] of generated.files) files.set(path, body);

const server = createAppServer(files, { log: process.env.LOG_REQUESTS === '1' });
server.listen(port, () => {
  process.stdout.write(`Palpanote (${generated.brand.appName}, brand ${generated.brand.hash}) listening on port ${port}\n`);
});
const stop = () => server.close(() => process.exit(0));
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
