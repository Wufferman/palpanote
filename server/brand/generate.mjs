// @ts-check
/**
 * Generates the brand-dependent files from a validated brand directory:
 * brand/brand.js, manifest.webmanifest, index.html (title, theme colour,
 * optional CSP meta tag) and sw.js (precache list and cache version).
 * Runs at container start (in memory) and in the build (written to dist/).
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { formatErrors, loadBrandDir } from './validate.mjs';

/** Files that are generated per brand and therefore never taken from dist as-is. */
export const GENERATED = ['index.html', 'sw.js', 'manifest.webmanifest', 'brand/brand.js', 'brand/icon-192.png', 'brand/icon-512.png'];

export class BrandError extends Error {}

/** @param {string} text */
const sha = (text) => createHash('sha256').update(text).digest('hex');

/** Escapes text for HTML element content and attribute values. */
export function escapeHtml(/** @type {string} */ text) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Serialises a value for a JS file so that no string can break out of it. */
export function jsLiteral(/** @type {unknown} */ value) {
  return JSON.stringify(JSON.stringify(value)).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

/**
 * @param {string} brandDir
 * @param {string} defaultBrandDir fallback for icons
 * @param {string} id
 */
export function loadRuntimeBrand(brandDir, defaultBrandDir, id = 'brand') {
  const loaded = loadBrandDir(brandDir);
  if (loaded.errors.length) throw new BrandError(`Invalid brand configuration in ${brandDir}:\n${formatErrors(loaded.errors)}`);
  const fallback = brandDir === defaultBrandDir ? loaded : loadBrandDir(defaultBrandDir);
  const icon192 = loaded.files.icon192 ?? fallback.files.icon192;
  const icon512 = loaded.files.icon512 ?? fallback.files.icon512;
  if (!icon192 || !icon512) throw new BrandError('Default icons are missing');
  const c = loaded.config;
  const logo = loaded.files.logo;
  const ext = logo ? /** @type {string} */ (logo.name.split('.').pop()).replace('jpeg', 'jpg') : '';
  /** @type {import('../../src/brand/types').RuntimeBrand} */
  const brand = {
    id,
    appName: c.appName,
    shortName: c.shortName || c.appName.slice(0, 15),
    clinicName: c.clinicName,
    contact: c.contact,
    colors: c.colors,
    logo: logo ? `brand/logo.${ext}` : '',
    logoPdf: logo && (ext === 'png' || ext === 'jpg') ? { type: /** @type {'png' | 'jpg'} */ (ext), base64: logo.bytes.toString('base64') } : null,
    defaultLanguage: c.defaultLanguage,
    pdf: { header: c.pdf.header || c.clinicName || c.appName, footer: c.pdf.footer || [c.clinicName, c.contact.address].filter(Boolean).join(' · ') || c.appName },
    privacyPolicyUrl: c.privacyPolicyUrl,
    support: c.support,
    bodyFigure: loaded.files.body,
    footZoneChart: c.footZoneChart,
    quickTexts: c.quickTexts,
    checklistQuestions: c.checklistQuestions,
    hash: '',
  };
  const hashInput = JSON.stringify(brand) + icon192.toString('base64') + icon512.toString('base64') + (logo ? logo.bytes.toString('base64') : '');
  brand.hash = sha(hashInput).slice(0, 16);
  return { brand, warnings: loaded.warnings, files: { icon192, icon512, logo: logo ? { path: brand.logo, bytes: logo.bytes } : null } };
}

/** @param {import('../../src/brand/types').BrandBundle} bundle */
export function renderBrandScript(bundle) {
  return `// Generated from brand.json. Do not edit.\n'use strict';\nwindow.PALPANOTE_BRAND = Object.freeze(JSON.parse(${jsLiteral(bundle)}));\n`;
}

/** @param {import('../../src/brand/types').RuntimeBrand} brand */
export function renderManifest(brand) {
  return `${JSON.stringify(
    {
      name: brand.appName,
      short_name: brand.shortName,
      lang: brand.defaultLanguage,
      start_url: './',
      scope: './',
      display: 'standalone',
      orientation: 'any',
      background_color: brand.colors.background,
      theme_color: brand.colors.primary,
      icons: [
        { src: 'brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: 'brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ],
    },
    null,
    2,
  )}\n`;
}

/**
 * @param {string} template the built index.html
 * @param {import('../../src/brand/types').RuntimeBrand} brand
 * @param {string | null} cspMeta CSP for a meta tag (GitHub Pages only)
 */
export function renderIndexHtml(template, brand, cspMeta) {
  let html = template
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(brand.appName)}</title>`)
    .replace(/<meta name="theme-color" content="[^"]*" \/>/, `<meta name="theme-color" content="${escapeHtml(brand.colors.primary)}" />`)
    .replace(/<html lang="[a-z]+">/, `<html lang="${brand.defaultLanguage}">`);
  html = html.replace('<!--CSP-META-->', cspMeta ? `<meta http-equiv="Content-Security-Policy" content="${escapeHtml(cspMeta)}" />` : '');
  return html;
}

/** Lists every file in dist except the generated ones, as relative URLs. */
export function listStaticFiles(/** @type {string} */ distDir) {
  /** @type {string[]} */
  const out = [];
  const walk = (/** @type {string} */ dir) => {
    for (const name of readdirSync(dir).sort()) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(relative(distDir, p).split(sep).join('/'));
    }
  };
  walk(distDir);
  return out.filter((f) => !GENERATED.includes(f) && !f.startsWith('brand/'));
}

/**
 * @param {string} template sw template source
 * @param {string[]} precache relative URLs
 * @param {string} version
 */
export function renderServiceWorker(template, precache, version) {
  return template.replace('__CACHE_VERSION__', JSON.stringify(version)).replace('__PRECACHE__', JSON.stringify(precache));
}

/**
 * Builds every generated file for one deployment.
 * @param {{ distDir: string, brandDir: string, defaultBrandDir: string, swTemplate: string, cspMeta?: string | null, demoBrandDirs?: string[] }} opts
 * @returns {{ files: Map<string, Buffer>, warnings: string[], brand: import('../../src/brand/types').RuntimeBrand }}
 */
export function generateBrandFiles(opts) {
  const main = loadRuntimeBrand(opts.brandDir, opts.defaultBrandDir, 'brand');
  const warnings = [...main.warnings];
  /** @type {import('../../src/brand/types').BrandBundle} */
  const bundle = { brand: main.brand };
  /** @type {Map<string, Buffer>} */
  const files = new Map();
  if (opts.demoBrandDirs?.length) {
    const demos = opts.demoBrandDirs.map((dir, i) => loadRuntimeBrand(dir, opts.defaultBrandDir, `demo${i + 1}`));
    bundle.demo = true;
    bundle.demoBrands = [main.brand, ...demos.map((d) => d.brand)];
    demos.forEach((d, i) => {
      if (d.files.logo) {
        const path = d.files.logo.path.replace('brand/logo.', `brand/demo${i + 1}-logo.`);
        d.brand.logo = path;
        files.set(path, d.files.logo.bytes);
      }
    });
  }
  const template = readFileSync(join(opts.distDir, 'index.html'), 'utf8');
  files.set('index.html', Buffer.from(renderIndexHtml(template, main.brand, opts.cspMeta ?? null)));
  files.set('manifest.webmanifest', Buffer.from(renderManifest(main.brand)));
  files.set('brand/brand.js', Buffer.from(renderBrandScript(bundle)));
  files.set('brand/icon-192.png', main.files.icon192);
  files.set('brand/icon-512.png', main.files.icon512);
  if (main.files.logo) files.set(main.files.logo.path, main.files.logo.bytes);

  const statics = listStaticFiles(opts.distDir);
  const precache = [...statics, ...files.keys()].filter((f) => f !== 'sw.js').sort();
  const versionInput = precache
    .map((f) => {
      const body = files.get(f) ?? readFileSync(join(opts.distDir, f));
      return `${f}:${createHash('sha256').update(body).digest('hex')}`;
    })
    .join('\n');
  // The brand hash is part of the cache name so a brand change always installs a new worker.
  const version = `${main.brand.hash}-${sha(versionInput).slice(0, 12)}`;
  files.set('sw.js', Buffer.from(renderServiceWorker(opts.swTemplate, precache, version)));
  return { files, warnings, brand: main.brand };
}
