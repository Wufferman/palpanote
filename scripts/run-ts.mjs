// @ts-check
/** Runs a TypeScript script with Vite, which resolves imports the way the app does: node scripts/run-ts.mjs <file.ts> [arguments] */
import { resolve } from 'node:path';
import { createServer } from 'vite';

const [file, ...args] = process.argv.slice(2);
if (!file) throw new Error('Usage: node scripts/run-ts.mjs <file.ts> [arguments]');
process.argv = [process.argv[0] ?? 'node', resolve(file), ...args];
const vite = await createServer({
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  await vite.ssrLoadModule(resolve(file));
} finally {
  await vite.close();
}
