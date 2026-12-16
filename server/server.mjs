// @ts-check
/**
 * A small static file server for the built app. It holds every file in
 * memory (the app is small), so it never touches the filesystem per request
 * and works with a read-only root filesystem. Access logs are off by default.
 */
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { COMMON_HEADERS, PAGE_CSP, SW_CSP } from './headers.mjs';

const TYPES = /** @type {Record<string, string>} */ ({
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8',
  webmanifest: 'application/manifest+json; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  ico: 'image/x-icon',
  pdf: 'application/pdf',
  txt: 'text/plain; charset=utf-8',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  wasm: 'application/wasm',
});

/** Files that must be revalidated on every use. Hashed files under assets/ are immutable. */
function cacheControl(/** @type {string} */ path) {
  if (path.startsWith('assets/')) return 'public, max-age=31536000, immutable';
  return 'no-cache';
}

/**
 * @param {Map<string, Buffer>} files relative path -> content
 * @param {{ log?: boolean, basePath?: string, plain?: boolean }} [opts]
 *   basePath: serve under a path prefix such as /palpanote/ (GitHub Pages emulation)
 *   plain: send no security headers (GitHub Pages emulation for tests)
 */
export function createAppServer(files, opts = {}) {
  /** @type {Map<string, { body: Buffer, etag: string, type: string }>} */
  const table = new Map();
  for (const [path, body] of files) {
    const ext = path.split('.').pop() ?? '';
    table.set(path, { body, etag: `"${createHash('sha256').update(body).digest('base64url').slice(0, 27)}"`, type: TYPES[ext] ?? 'application/octet-stream' });
  }
  const server = createServer((req, res) => {
    const finish = (/** @type {number} */ status) => {
      if (opts.log) process.stdout.write(`${req.method} ${(req.url ?? '').split('?')[0]} ${status}\n`);
    };
    const security = !opts.plain;
    if (security) for (const [k, v] of Object.entries(COMMON_HEADERS)) res.setHeader(k, v);
    const csp = (/** @type {string} */ value) => (security ? { 'Content-Security-Policy': value } : {});
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8', ...csp(PAGE_CSP) });
      res.end('Method not allowed');
      return finish(405);
    }
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
    } catch {
      pathname = '/';
    }
    if (pathname === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...csp(PAGE_CSP) });
      res.end(req.method === 'HEAD' ? undefined : 'ok');
      return finish(200);
    }
    const base = opts.basePath ?? '/';
    const inBase = pathname.startsWith(base);
    const rel = inBase ? pathname.slice(base.length) : null;
    const key = rel === '' ? 'index.html' : (rel ?? '').replace(/^\/+/, '');
    const file = rel === null ? undefined : table.get(key);
    if (!file) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache', ...csp(PAGE_CSP) });
      res.end('Not found');
      return finish(404);
    }
    const headers = {
      'Content-Type': file.type,
      'Cache-Control': cacheControl(key),
      ETag: file.etag,
      ...csp(key === 'sw.js' ? SW_CSP : PAGE_CSP),
    };
    if (req.headers['if-none-match'] === file.etag) {
      res.writeHead(304, headers);
      res.end();
      return finish(304);
    }
    res.writeHead(200, { ...headers, 'Content-Length': String(file.body.length) });
    res.end(req.method === 'HEAD' ? undefined : file.body);
    return finish(200);
  });
  server.keepAliveTimeout = 5000;
  server.headersTimeout = 10000;
  server.requestTimeout = 15000;
  return server;
}
