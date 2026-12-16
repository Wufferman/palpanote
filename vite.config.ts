import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { loadRuntimeBrand, renderBrandScript, renderManifest } from './server/brand/generate.mjs';

/** Serves the generated brand files during `npm run dev`. */
function devBrand(): Plugin {
  return {
    name: 'palpanote-dev-brand',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0];
        const { brand, files } = loadRuntimeBrand('brand', 'brand');
        const routes: Record<string, [string, string | Buffer]> = {
          '/brand/brand.js': ['text/javascript', renderBrandScript({ brand })],
          '/manifest.webmanifest': ['application/manifest+json', renderManifest(brand)],
          '/brand/icon-192.png': ['image/png', files.icon192],
          '/brand/icon-512.png': ['image/png', files.icon512],
        };
        const hit = url ? routes[url] : undefined;
        if (!hit) return next();
        res.setHeader('Content-Type', hit[0]);
        res.end(hit[1]);
      });
    },
  };
}

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig(({ mode }) => ({
  // Relative base: the same build works at the domain root (Docker) and under
  // a repository subpath (GitHub Pages).
  base: './',
  plugins: [react(), devBrand()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    outDir: mode === 'demo' ? 'dist-demo' : 'dist',
    // Never inline assets as data: URLs; the CSP only allows 'self'.
    assetsInlineLimit: 0,
    sourcemap: false,
    target: ['chrome120', 'edge120', 'safari17'],
    modulePreload: { polyfill: false },
    // pdf.js and pdf-lib are large but load lazily, only when a PDF is made or read.
    chunkSizeWarningLimit: 2000,
  },
  server: { port: 5173 },
}));
