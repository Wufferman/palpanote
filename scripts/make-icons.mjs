// Renders brand icons (192 and 512 px PNG) from the body outline.
// Usage: node scripts/make-icons.mjs <outDir> <background #hex> <foreground #hex>
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';

const [outDir, bg = '#1F4E6B', fg = '#FFFFFF'] = process.argv.slice(2);
const outline = execFileSync('node', [new URL('./generate-figure.mjs', import.meta.url).pathname]).toString().trim();
const head = 'M76,34 C76,17 87,6 100,6 C113,6 124,17 124,34 C124,51 113,63 100,63 C87,63 76,51 76,34 Z';
const svg = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${bg}"/>
  <g transform="translate(256 256) scale(0.72) translate(-100 -220)" fill="${fg}" fill-opacity="0.18" stroke="${fg}" stroke-width="9" stroke-linejoin="round">
    <path d="${outline}"/><path d="${head}"/>
  </g>
  <circle cx="296" cy="168" r="22" fill="${fg}"/>
</svg>`;
const browser = await chromium.launch();
for (const size of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0">${svg(size)}</body>`);
  await page.locator('svg').screenshot({ path: `${outDir}/icon-${size}.png`, omitBackground: false });
  await page.close();
}
await browser.close();
console.log(`icons written to ${outDir}`);
