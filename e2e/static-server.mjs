// Serves a built folder for end-to-end tests.
//   node e2e/static-server.mjs <dir> <port> [basePath] [--plain]
// With --plain and a base path it emulates GitHub Pages: a repository
// subpath and no custom security headers.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createAppServer } from '../server/server.mjs';

const [dir, port, basePath = '/'] = process.argv.slice(2);
const files = new Map();
const walk = (d) => {
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    if (statSync(p).isDirectory()) walk(p);
    else files.set(relative(dir, p).split(sep).join('/'), readFileSync(p));
  }
};
walk(dir);
createAppServer(files, { basePath, plain: process.argv.includes('--plain') }).listen(Number(port));
